from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import FileResponse
from uuid import UUID
from app.core.auth import get_current_user
from app.features.assets.service import AssetSvc
from app.features.assets.schemas import AssetCreate, AssetReservationResponse, AssetRef

router = APIRouter()


@router.post("", response_model=AssetReservationResponse, status_code=status.HTTP_201_CREATED)
async def create_asset_upload(
    data: AssetCreate,
    user: dict = Depends(get_current_user),
    service: AssetSvc = None,
):
    """Reserve an asset and get a signed upload target."""
    return await service.create_asset_upload(user, data)


@router.put("/upload/{asset_id}")
async def upload_asset_bytes(
    asset_id: UUID,
    request: Request,
    service: AssetSvc = None,
):
    """Upload raw binary bytes to the asset target."""
    body = await request.body()
    await service.save_uploaded_file(asset_id, body)
    return {"status": "ok"}


@router.post("/{asset_id}/complete", response_model=AssetRef)
async def complete_asset_upload(
    asset_id: UUID,
    user: dict = Depends(get_current_user),
    service: AssetSvc = None,
):
    """Confirm the upload finished and trigger moderation scan."""
    return await service.complete_asset_upload(user, asset_id)


@router.get("/file/{asset_id}")
async def get_asset_file(
    asset_id: UUID,
    service: AssetSvc = None,
):
    """Serve uploaded asset file."""
    path = service.get_file_path(asset_id)
    return FileResponse(path)
