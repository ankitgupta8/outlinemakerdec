import os
import requests
from dotenv import load_dotenv

load_dotenv()

TELNYX_API_KEY = os.getenv("TELNYX_API_KEY")
B2_BUCKET_NAME = os.getenv("B2_BUCKET_NAME")

def test():
    # 1. Get presigned URL
    url = f"https://api.telnyx.com/v2/storage/buckets/{B2_BUCKET_NAME}/test-upload.txt/presigned_url"
    resp = requests.post(
        url,
        json={"TTL": 300},
        headers={
            "Authorization": f"Bearer {TELNYX_API_KEY}",
            "Content-Type": "application/json",
        }
    )
    resp.raise_for_status()
    presigned_url = resp.json()["data"]["presigned_url"]
    print("Got URL:", presigned_url)

    # 2. Test raw PUT
    print("Testing raw PUT...")
    put_resp = requests.put(presigned_url, data=b"hello world", headers={"Content-Type": "text/plain"})
    print("Raw PUT status:", put_resp.status_code, put_resp.text)

    # 3. Test multipart PUT
    print("Testing multipart PUT...")
    files_resp = requests.put(presigned_url, files={"file": ("test.txt", b"hello multipart")})
    print("Multipart PUT status:", files_resp.status_code, files_resp.text)

if __name__ == "__main__":
    test()
