# Galería de Imágenes S3 - Presigned URLs

Este proyecto es una aplicación web que permite subir, listar y eliminar imágenes en Amazon S3 de forma segura utilizando la arquitectura de **Presigned URLs** (URLs prefirmadas).

## Arquitectura
1. El **Frontend** solicita una URL prefirmada al **Backend**.
2. El **Backend** valida la petición y genera un "pase temporal" con `boto3`.
3. El **Frontend** usa esa URL para subir el archivo **directamente a S3**, sin pasar por el servidor.

## Requisitos
- Python 3.x instalado.
- Cuenta de AWS con permisos sobre S3.
- AWS CLI configurado (opcional pero recomendado).

## Configuración paso a paso

### 1. Configurar Amazon S3
1. Crea un bucket en Amazon S3.
2. Activa la opción **"Bloquear todo el acceso público"**.
3. En la pestaña **Permisos**, ve a la sección **CORS** y agrega lo siguiente:
```json
[
    {
        "AllowedHeaders": ["*"],
        "AllowedMethods": ["PUT", "GET", "DELETE"],
        "AllowedOrigins": ["*"],
        "ExposeHeaders": ["ETag"]
    }
]
```

### 2. Configurar el Backend (Python/Flask)
1. Abre una terminal en la carpeta `backend/`.
2. Crea un entorno virtual e instala las dependencias:
```bash
python -m venv venv
# En Windows:
.\venv\Scripts\activate
# En Mac/Linux:
source venv/bin/activate

pip install -r requirements.txt
```
3. Edita el archivo `backend/.env` y coloca tus credenciales (asegúrate de que el usuario IAM tenga permisos `s3:PutObject`, `s3:GetObject` y `s3:DeleteObject`):
```env
AWS_REGION=us-east-1
S3_BUCKET=tu-nombre-de-bucket
AWS_ACCESS_KEY_ID=TU_ACCESS_KEY_AQUI
AWS_SECRET_ACCESS_KEY=TU_SECRET_KEY_AQUI
PORT=3000
```
*(Nota: El archivo `.env` está configurado en el `.gitignore` por seguridad. El archivo proporcionado sirve como guía).*

4. Inicia el servidor:
```bash
python app.py
```
El backend estará corriendo en `http://localhost:3000`.

### 3. Ejecutar el Frontend
1. Ve a la carpeta `frontend/`.
2. Abre el archivo `index.html` en tu navegador web haciendo doble clic sobre él.
3. ¡Sube tu primera imagen! (Solo se admiten JPG, PNG y WEBP menores a 5MB).

## Pruebas de funcionamiento
- Sube una imagen válida y verifica que aparece en la galería.
- Intenta subir un archivo `.pdf` o `.exe`; el frontend lo bloqueará.
- Intenta subir un archivo de más de 5MB; el backend y frontend lo rechazarán.
- Abre las herramientas de desarrollador (F12) en la pestaña **Network (Red)**. Observa que el archivo viaja con un método `PUT` hacia `amazonaws.com` y no al servidor local.
- Copia la dirección de imagen y ábrela después de 15 minutos; observarás un error `Request has expired` de XML desde Amazon.
