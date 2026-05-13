import os
import time
import uuid
import re
from flask import Flask, request, jsonify
from flask_cors import CORS
import boto3
from botocore.exceptions import ClientError
from dotenv import load_dotenv

load_dotenv(override=True)

app = Flask(__name__)
CORS(app)

AWS_REGION = os.getenv('AWS_REGION', 'us-east-1')
BUCKET = os.getenv('S3_BUCKET')
ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
MAX_SIZE_MB = 5

# Initialize S3 client
s3_client = boto3.client(
    's3',
    region_name=AWS_REGION,
    aws_access_key_id=os.getenv('AWS_ACCESS_KEY_ID'),
    aws_secret_access_key=os.getenv('AWS_SECRET_ACCESS_KEY')
)

@app.route('/api/upload-url', methods=['POST'])
def get_upload_url():
    data = request.json
    filename = data.get('filename')
    content_type = data.get('contentType')
    size_bytes = data.get('sizeBytes')

    if content_type not in ALLOWED_TYPES:
        return jsonify({'error': 'Tipo de archivo no permitido'}), 400
    if size_bytes > MAX_SIZE_MB * 1024 * 1024:
        return jsonify({'error': 'Archivo demasiado grande'}), 400

    safe_name = re.sub(r'[^a-zA-Z0-9._-]', '_', filename)
    key = f"originales/{int(time.time() * 1000)}-{uuid.uuid4().hex[:12]}-{safe_name}"

    try:
        response = s3_client.generate_presigned_url('put_object',
            Params={
                'Bucket': BUCKET,
                'Key': key,
                'ContentType': content_type,
                'ServerSideEncryption': 'AES256'
            },
            ExpiresIn=300
        )
        return jsonify({'uploadUrl': response, 'key': key})
    except ClientError as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/images', methods=['GET'])
def list_images():
    try:
        response = s3_client.list_objects_v2(Bucket=BUCKET, Prefix='originales/')
        items = []
        for obj in response.get('Contents', []):
            url = s3_client.generate_presigned_url('get_object',
                Params={'Bucket': BUCKET, 'Key': obj['Key']},
                ExpiresIn=900
            )
            items.append({
                'key': obj['Key'],
                'size': obj['Size'],
                'lastModified': obj['LastModified'].isoformat(),
                'url': url
            })
        return jsonify(items)
    except ClientError as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/images/<path:key>', methods=['DELETE'])
def delete_image(key):
    try:
        s3_client.delete_object(Bucket=BUCKET, Key=key)
        return jsonify({'deleted': True})
    except ClientError as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 3000))
    app.run(host='0.0.0.0', port=port, debug=True)
