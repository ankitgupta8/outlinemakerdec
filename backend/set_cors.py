import os
import boto3
from botocore.config import Config
from dotenv import load_dotenv

load_dotenv()

s3 = boto3.client(
    's3',
    endpoint_url=os.getenv('B2_ENDPOINT_URL'),
    aws_access_key_id=os.getenv('AWS_ACCESS_KEY_ID'),
    aws_secret_access_key=os.getenv('AWS_SECRET_ACCESS_KEY'),
    config=Config(
        signature_version='s3v4',
        request_checksum_calculation="when_required",
        response_checksum_validation="when_required",
    )
)

bucket_name = os.getenv('B2_BUCKET_NAME')

cors_configuration = {
    'CORSRules': [{
        'AllowedHeaders': ['*'],
        'AllowedMethods': ['GET', 'PUT', 'POST', 'DELETE', 'HEAD'],
        'AllowedOrigins': ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://pdfoutlinemaker.vercel.app'],
        'ExposeHeaders': ['ETag', 'x-amz-server-side-encryption', 'x-amz-request-id', 'x-amz-id-2'],
        'MaxAgeSeconds': 3000
    }]
}

try:
    print(f"Applying CORS config to bucket: {bucket_name}")
    s3.put_bucket_cors(Bucket=bucket_name, CORSConfiguration=cors_configuration)
    print("Successfully enabled CORS on B2 bucket!")
except Exception as e:
    print(f"Error applying CORS: {e}")
