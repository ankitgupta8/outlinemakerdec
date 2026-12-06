"""Storage service for interacting with Backblaze B2 via S3-Compatible API."""

import os
import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from dotenv import load_dotenv

# Load env vars from .env if present (for local dev)
load_dotenv()

B2_BUCKET_NAME = os.getenv("B2_BUCKET_NAME")
B2_ENDPOINT_URL = os.getenv("B2_ENDPOINT_URL")

B2_REGION = os.getenv("B2_REGION")
if not B2_REGION and B2_ENDPOINT_URL:
    # Extract region from endpoint like https://s3.us-east-005.backblazeb2.com
    try:
        B2_REGION = B2_ENDPOINT_URL.split("s3.")[1].split(".")[0]
    except Exception:
        B2_REGION = "us-east-005"
AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")

# Provide a local fallback when credentials aren't set
USE_LOCAL_FALLBACK = not (B2_BUCKET_NAME and B2_ENDPOINT_URL)

_s3_client = None


def get_s3_client():
    global _s3_client
    if _s3_client is None and not USE_LOCAL_FALLBACK:
        if not (AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY):
            raise RuntimeError(
                "AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are required for Backblaze B2."
            )
        _s3_client = boto3.client(
            's3',
            endpoint_url=B2_ENDPOINT_URL,
            region_name=B2_REGION,
            aws_access_key_id=AWS_ACCESS_KEY_ID,
            aws_secret_access_key=AWS_SECRET_ACCESS_KEY,
            config=Config(
                signature_version='s3v4',
                request_checksum_calculation="when_required",
                response_checksum_validation="when_required",
            )
        )
    return _s3_client


def generate_presigned_upload_url(file_id: str, expiration: int = 300) -> str:
    """Generate a pre-signed URL to upload a file directly to Backblaze B2 from the browser."""
    if USE_LOCAL_FALLBACK:
        return "local_fallback"
    s3 = get_s3_client()
    return s3.generate_presigned_url(
        'put_object',
        Params={'Bucket': B2_BUCKET_NAME, 'Key': file_id},
        ExpiresIn=expiration,
    )


def generate_presigned_download_url(file_id: str, filename: str = None, expiration: int = 300) -> str:
    """Generate a pre-signed URL to download a file from Backblaze B2."""
    if USE_LOCAL_FALLBACK:
        return f"/api/download-local/{file_id}/{filename or ''}"
    s3 = get_s3_client()
    params = {'Bucket': B2_BUCKET_NAME, 'Key': file_id}
    if filename:
        params['ResponseContentDisposition'] = f'attachment; filename="{filename}"'
    return s3.generate_presigned_url(
        'get_object',
        Params=params,
        ExpiresIn=expiration,
    )


def download_file(file_id: str, dest_path: str):
    """Download a file from Backblaze B2 to a local path."""
    if USE_LOCAL_FALLBACK:
        import tempfile, shutil
        src = os.path.join(tempfile.gettempdir(), "pdf_outline_maker", file_id)
        if not os.path.exists(src):
            raise RuntimeError(f"Local file not found: {file_id}")
        shutil.copy2(src, dest_path)
        return

    s3 = get_s3_client()
    try:
        response = s3.get_object(Bucket=B2_BUCKET_NAME, Key=file_id)
        with open(dest_path, 'wb') as f:
            for chunk in response['Body'].iter_chunks(chunk_size=8192):
                f.write(chunk)
    except ClientError as e:
        raise RuntimeError(f"Could not download file from Backblaze B2: {e}")


def upload_file(src_path: str, file_id: str):
    """Upload a local file to Backblaze B2."""
    if USE_LOCAL_FALLBACK:
        import tempfile, shutil
        dest_dir = os.path.join(tempfile.gettempdir(), "pdf_outline_maker")
        os.makedirs(dest_dir, exist_ok=True)
        shutil.copy2(src_path, os.path.join(dest_dir, file_id))
        return

    s3 = get_s3_client()
    try:
        s3.upload_file(src_path, B2_BUCKET_NAME, file_id)
    except ClientError as e:
        raise RuntimeError(f"Could not upload file to Backblaze B2: {e}")


def cleanup_old_files(max_age_minutes: int = 10) -> int:
    """Delete all files in the Backblaze B2 bucket older than max_age_minutes."""
    import datetime

    if USE_LOCAL_FALLBACK:
        return 0

    s3 = get_s3_client()
    try:
        response = s3.list_objects_v2(Bucket=B2_BUCKET_NAME)
        if 'Contents' not in response:
            return 0

        deleted_count = 0
        now = datetime.datetime.now(datetime.timezone.utc)

        for obj in response['Contents']:
            last_modified = obj['LastModified']
            age_minutes = (now - last_modified).total_seconds() / 60.0

            if age_minutes > max_age_minutes:
                s3.delete_object(Bucket=B2_BUCKET_NAME, Key=obj['Key'])
                deleted_count += 1

        return deleted_count
    except ClientError as e:
        raise RuntimeError(f"Could not perform cleanup on Backblaze B2 bucket: {e}")
