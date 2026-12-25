import boto3
import os
import dotenv
from botocore.config import Config

dotenv.load_dotenv()

endpoint_url = os.getenv("B2_ENDPOINT_URL")
if endpoint_url:
    endpoint_url = endpoint_url.strip("'\"")
    if not endpoint_url.startswith("http://") and not endpoint_url.startswith("https://"):
        endpoint_url = f"https://{endpoint_url}"

print(f"[Boto3] Initializing S3 client with endpoint: {endpoint_url}, region: {os.getenv('B2_REGION')} (path-style, s3v4)")

config = Config(
    s3={'addressing_style': 'path'}, signature_version='s3v4',
    connect_timeout=30,
    read_timeout=300,
    retries={"max_attempts": 3, "mode": "standard"},
    request_checksum_calculation="when_required",
    response_checksum_validation="when_required",

)

s3 = boto3.client(
    's3',
    endpoint_url=endpoint_url,
    aws_access_key_id=os.getenv("B2_KEY_ID"),
    aws_secret_access_key=os.getenv("B2_APPLICATION_KEY"),
    region_name=os.getenv("B2_REGION", "eu-central-003"),
    config=config
)
