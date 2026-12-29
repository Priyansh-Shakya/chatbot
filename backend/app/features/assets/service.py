import os
import uuid
import datetime
import tempfile
from fastapi import Depends, HTTPException
from typing_extensions import Annotated
from app.core.dependencies import DbConn
from app.core.boto_obj_client import s3
from app.features.assets.schemas import AssetCreate, AssetReservationResponse, AssetRef, UploadTarget

BUCKET_NAME = os.getenv("B2_BUCKET_NAME", "chatbot-images")
REGION = os.getenv("B2_REGION", "eu-central-003")


class AssetService:
    def __init__(self, db: DbConn):
        self.db = db

    async def create_asset_upload(self, user: dict, data: AssetCreate) -> AssetReservationResponse:
        asset_id = uuid.uuid4()
        expires_at = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=1)
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]

        print(f"[Assets] Reserving asset upload: asset_id={asset_id}, kind={data.kind}, mime_type={data.mime_type}, size={data.size_bytes} bytes")
        await self.db.execute(
            """
            INSERT INTO assets (id, owner_id, kind, status, storage_key, mime_type, size_bytes)
            VALUES ($1, $2, $3::asset_kind, 'pending', $4, $5, $6)
            """,
            asset_id,
            user_id,
            data.kind.value,
            str(asset_id),
            data.mime_type,
            data.size_bytes,
        )

        upload_url = f"http://localhost:8000/api/v1/assets/upload/{asset_id}"
        print(f"[Assets] Assigned backend proxy upload URL for asset_id={asset_id}: {upload_url}")

        return AssetReservationResponse(
            asset_id=asset_id,
            upload=UploadTarget(
                url=upload_url,
                method="PUT",
                headers={},
                expires_at=expires_at,
            )
        )

    async def save_uploaded_file(self, asset_id: uuid.UUID, body: bytes) -> bool:
        print(f"[Assets] Receiving uploaded file bytes for asset_id={asset_id} (size: {len(body)} bytes), uploading directly to S3 bucket={BUCKET_NAME}")
        try:
            s3.put_object(
                Bucket=BUCKET_NAME,
                Key=str(asset_id),
                Body=body,
            )
            print(f"[Assets] Successfully uploaded asset_id={asset_id} to S3/B2 storage")
            return True
        except Exception as e:
            print(f"[Assets] Error uploading file to S3/B2 for asset_id={asset_id}: {e}")
            raise HTTPException(status_code=500, detail=f"S3 upload failed: {str(e)}")

    async def complete_asset_upload(self, user: dict, asset_id: uuid.UUID) -> AssetRef:
        print(f"[Assets] Completing asset upload for asset_id={asset_id}")
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        asset = await self.db.fetchrow(
            "SELECT * FROM assets WHERE id = $1 AND owner_id = $2",
            asset_id,
            user_id,
        )
        if not asset:
            raise HTTPException(status_code=404, detail="Asset record not found.")
        try:
            s3.head_object(Bucket=BUCKET_NAME, Key=str(asset_id))
            print(f"[Assets] Object verified in S3 bucket={BUCKET_NAME} for asset_id={asset_id}")
        except Exception as e:
            print(f"[Assets] Object not found in S3 bucket={BUCKET_NAME} for asset_id={asset_id}: {e}")
            raise HTTPException(status_code=404, detail="Asset file not found in S3 storage. Upload bytes first.")

        await self.db.execute(
            "UPDATE assets SET status = 'approved'::asset_status WHERE id = $1",
            asset_id,
        )
        expires_at = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365)
        file_url = f"http://localhost:8000/api/v1/assets/file/{asset_id}"

        return AssetRef(
            id=asset_id,
            url=file_url,
            expires_at=expires_at,
            width=512,
            height=512,
            mime_type=asset["mime_type"],
            moderation_status="approved",
        )

    def get_file_path(self, asset_id: uuid.UUID) -> str:
        print(f"[Assets] Fetching file for asset_id={asset_id} from S3 bucket={BUCKET_NAME}")
        try:
            obj = s3.get_object(Bucket=BUCKET_NAME, Key=str(asset_id))
            fd, temp_path = tempfile.mkstemp()
            with os.fdopen(fd, "wb") as f:
                f.write(obj['Body'].read())
            return temp_path
        except Exception as e:
            print(f"[Assets] Error retrieving file from S3 for asset_id={asset_id}: {e}")
            raise HTTPException(status_code=404, detail="File not found in S3 storage")


AssetSvc = Annotated[AssetService, Depends()]
