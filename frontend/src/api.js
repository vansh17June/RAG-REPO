import axios from 'axios';

const API_URL = 'http://localhost:5000';

export const api = axios.create({ baseURL: API_URL });

const MAX_FILE_SIZE = 3 * 1024 * 1024; // 3 MB

export async function uploadPdf(file, onProgress) {
  // File size validation
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File size must be 3 MB or less.");
  }

  const formData = new FormData();
  formData.append('file', file);

  const res = await api.post('/api/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.round((evt.loaded * 100) / evt.total));
      }
    },
  });

  return res.data;
}

export async function askQuestion({ question, provider, docId, history }) {
  const res = await api.post('/api/chat', {
    question,
    provider,
    docId,
    history,
  });
  return res.data;
}

export async function listDocuments() {
  const res = await api.get('/api/documents');
  return res.data;
}

export async function deleteDocument(id) {
  const res = await api.delete(`/api/documents/${id}`);
  return res.data;
}