const API = 'http://localhost:3000';
const MAX_SIZE_MB = 5;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

// DOM Elements
const fileInput = document.getElementById('file');
const browseBtn = document.getElementById('browseBtn');
const dropZone = document.getElementById('drop-zone');
const uploadContent = document.querySelector('.upload-content');
const uploadPreview = document.getElementById('upload-preview');
const fileNameDisplay = document.getElementById('file-name');
const uploadBtn = document.getElementById('uploadBtn');
const cancelBtn = document.getElementById('cancelBtn');
const statusToast = document.getElementById('status');
const gallery = document.getElementById('gallery');
const refreshBtn = document.getElementById('refreshBtn');

let selectedFile = null;

// Helpers
const formatSize = (bytes) => (bytes / (1024 * 1024)).toFixed(2);

const showStatus = (msg, type = 'success') => {
  statusToast.innerHTML = `<i class='bx ${type === 'success' ? 'bx-check-circle' : 'bx-error-circle'}'></i> ${msg}`;
  statusToast.className = `status-toast ${type}`;
  statusToast.classList.remove('hidden');
  setTimeout(() => statusToast.classList.add('hidden'), 4000);
};

const resetUploadUI = () => {
  selectedFile = null;
  fileInput.value = '';
  uploadContent.classList.remove('hidden');
  uploadPreview.classList.add('hidden');
};

const handleFileSelect = (file) => {
  if (!file) return;

  if (!ALLOWED.includes(file.type)) {
    return showStatus('Tipo de archivo no permitido. Usa JPG, PNG o WEBP.', 'error');
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return showStatus(`El archivo es muy grande (${formatSize(file.size)}MB). Máx 5MB.`, 'error');
  }

  selectedFile = file;
  fileNameDisplay.innerHTML = `<i class='bx bx-file'></i> ${file.name} (${formatSize(file.size)}MB)`;
  uploadContent.classList.add('hidden');
  uploadPreview.classList.remove('hidden');
};

// Event Listeners for File Selection
browseBtn.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    handleFileSelect(e.target.files[0]);
  }
});

// Drag and Drop
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  if (e.dataTransfer.files.length > 0) {
    handleFileSelect(e.dataTransfer.files[0]);
  }
});

cancelBtn.addEventListener('click', resetUploadUI);

// Upload Action
uploadBtn.addEventListener('click', async () => {
  if (!selectedFile) return;

  // Change UI state
  uploadBtn.disabled = true;
  uploadBtn.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Subiendo...";

  try {
    // 1) Pedir presigned URL al backend
    const res = await fetch(`${API}/api/upload-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: selectedFile.name,
        contentType: selectedFile.type,
        sizeBytes: selectedFile.size
      })
    });
    
    if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Error al obtener URL firmada');
    }
    
    const { uploadUrl } = await res.json();

    // 2) PUT directo a S3 (el navegador habla con S3, no con el backend)
    const s3Res = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': selectedFile.type },
      body: selectedFile
    });

    if (!s3Res.ok) throw new Error('Error al subir el archivo a S3');

    showStatus('¡Imagen subida correctamente!');
    resetUploadUI();
    loadGallery();
  } catch (err) {
    console.error(err);
    showStatus(err.message, 'error');
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.innerHTML = "<i class='bx bx-upload'></i> Subir a S3";
  }
});

// Load Gallery
async function loadGallery() {
  gallery.innerHTML = `
    <div class="loading-state">
      <i class='bx bx-loader-alt bx-spin'></i>
      <p>Cargando galería...</p>
    </div>
  `;
  try {
    const res = await fetch(`${API}/api/images`);
    if (!res.ok) throw new Error('Error de red');
    const items = await res.json();
    
    if (items.length === 0) {
      gallery.innerHTML = `
        <div class="loading-state" style="grid-column: 1 / -1; opacity: 0.6;">
          <i class='bx bx-photo-album' style="animation: none;"></i>
          <p>Tu galería está vacía. Sube tu primera imagen.</p>
        </div>
      `;
      return;
    }

    gallery.innerHTML = items.map(i => {
      const date = new Date(i.lastModified).toLocaleDateString();
      const size = formatSize(i.size);
      return `
        <div class="card">
          <div class="card-image-wrapper">
            <img src="${i.url}" alt="${i.key}" loading="lazy">
            <div class="card-overlay">
              <button class="delete-btn" onclick="del('${i.key}')">
                <i class='bx bx-trash'></i> Eliminar
              </button>
            </div>
          </div>
          <div class="card-info">
            <span>${date}</span>
            <span>${size} MB</span>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error(err);
    gallery.innerHTML = `
      <div class="loading-state" style="grid-column: 1 / -1; color: var(--danger-color);">
        <i class='bx bx-error' style="animation: none;"></i>
        <p>No se pudo cargar la galería. Asegúrate de que el backend esté ejecutándose.</p>
      </div>
    `;
  }
}

// Delete Image
window.del = async function(key) {
  if (!confirm('¿Estás seguro de que deseas eliminar esta imagen? Esta acción no se puede deshacer.')) return;
  
  try {
    const res = await fetch(`${API}/api/images/${encodeURIComponent(key)}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Error al eliminar');
    
    showStatus('Imagen eliminada correctamente');
    loadGallery();
  } catch (err) {
    console.error(err);
    showStatus('No se pudo eliminar la imagen', 'error');
  }
};

refreshBtn.addEventListener('click', loadGallery);

// Initialization
loadGallery();
