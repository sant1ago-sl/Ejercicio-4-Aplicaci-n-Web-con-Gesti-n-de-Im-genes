import requests
import json
import time

API = "http://127.0.0.1:3000"

print("--- TESTING BACKEND ---")

# 1. Test GET /api/images
print("\n1. Testing GET /api/images")
try:
    res = requests.get(f"{API}/api/images")
    if res.status_code == 200:
        print("SUCCESS! Retrieved images list.")
        images = res.json()
        print(f"Current images in bucket: {len(images)}")
    else:
        print(f"FAILED. Status {res.status_code}: {res.text}")
        exit(1)
except Exception as e:
    print(f"FAILED to connect to backend: {e}")
    exit(1)

# 2. Test POST /api/upload-url
print("\n2. Testing POST /api/upload-url")
file_data = b"dummy image content"
try:
    res = requests.post(f"{API}/api/upload-url", json={
        "filename": "test-backend.png",
        "contentType": "image/png",
        "sizeBytes": len(file_data)
    })
    if res.status_code == 200:
        data = res.json()
        upload_url = data.get("uploadUrl")
        key = data.get("key")
        print("SUCCESS! Generated presigned URL.")
        print(f"Key: {key}")
    else:
        print(f"FAILED. Status {res.status_code}: {res.text}")
        exit(1)
except Exception as e:
    print(f"FAILED: {e}")
    exit(1)

# 3. Test PUT to S3
print("\n3. Testing direct PUT to S3 via presigned URL")
try:
    put_res = requests.put(upload_url, data=file_data, headers={"Content-Type": "image/png"})
    if put_res.status_code == 200:
        print("SUCCESS! Uploaded file directly to S3.")
    else:
        print(f"FAILED. Status {put_res.status_code}: {put_res.text}")
        exit(1)
except Exception as e:
    print(f"FAILED: {e}")
    exit(1)

# 4. Verify file is in bucket
time.sleep(2)  # Wait a bit for S3 consistency
print("\n4. Verifying file in GET /api/images")
try:
    res = requests.get(f"{API}/api/images")
    images = res.json()
    found = any(img['key'] == key for img in images)
    if found:
        print("SUCCESS! Found the newly uploaded file in the bucket list.")
    else:
        print("FAILED. File was not found in the bucket list.")
        exit(1)
except Exception as e:
    print(f"FAILED: {e}")
    exit(1)

# 5. Delete file
print("\n5. Testing DELETE /api/images/<key>")
try:
    res = requests.delete(f"{API}/api/images/{requests.utils.quote(key, safe='')}")
    if res.status_code == 200:
        print("SUCCESS! Deleted the file.")
    else:
        print(f"FAILED. Status {res.status_code}: {res.text}")
        exit(1)
except Exception as e:
    print(f"FAILED: {e}")
    exit(1)

print("\n--- ALL TESTS PASSED SUCCESSFULLY! ---")
