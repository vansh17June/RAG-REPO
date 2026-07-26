import { useState, useRef } from 'react';
import { uploadPdf } from '../api';

export default function FileUpload({ onUploaded }) {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef();

  async function handleFile(file) {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError('Please select a PDF file.');
      return;
    }
    setError('');
    setUploading(true);
    setProgress(0);
    try {
      const data = await uploadPdf(file, setProgress);
      onUploaded(data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="upload-box">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        style={{ display: 'none' }}
        onChange={(e) => handleFile(e.target.files[0])}
      />
      <button
        className="btn"
        disabled={uploading}
        onClick={() => inputRef.current.click()}
      >
        {uploading ? `Uploading… ${progress}%` : 'Upload PDF'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
