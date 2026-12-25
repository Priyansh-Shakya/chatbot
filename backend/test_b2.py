import os
import boto3
import dotenv
from botocore.config import Config

dotenv.load_dotenv()
endpoint = os.getenv("B2_ENDPOINT_URL").strip("'\"")
if not endpoint.startswith("http"):
    endpoint = f"https://{endpoint}"

s3 = boto3.client(
    "s3",
    endpoint_url=endpoint,
    aws_access_key_id=os.getenv("B2_KEY_ID"),
    aws_secret_access_key=os.getenv("B2_APPLICATION_KEY"),
    region_name=os.getenv("B2_REGION", "eu-central-003"),
    config=Config(
        signature_version="s3v4",
        s3={"addressing_style": "path"},
        request_checksum_calculation="when_required",
        response_checksum_validation="when_required",
        retries={"max_attempts": 1},
    ),
)

bucket = "chatbot-bucket"
tests = {
    "list": lambda: s3.list_objects_v2(Bucket=bucket, MaxKeys=1),
    "put 10 B": lambda: s3.put_object(Bucket=bucket, Key="test-small", Body=b"x" * 10),
    "put 72 KB": lambda: s3.put_object(Bucket=bucket, Key="test-big", Body=os.urandom(72248)),
}

for name, fn in tests.items():
    try:
        fn()
        print(name, "OK")
    except Exception as e:
        print(name, "FAILED:", type(e).__name__, e)