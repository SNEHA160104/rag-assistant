import { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle } from 'lucide-react';

export default function DocumentUpload({ onUploadSuccess }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // 'success', 'error', null
  const [message, setMessage] = useState('');
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setStatus(null);
      setMessage('');
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setStatus(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/documents/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setStatus('success');
        setMessage(`Document uploaded successfully! Processed ${data.chunks} chunks.`);
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (onUploadSuccess) onUploadSuccess();
      } else {
        setStatus('error');
        setMessage(data.message || 'Failed to upload document');
      }
    } catch (err) {
      setStatus('error');
      setMessage('Network error while uploading document.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '1.5rem', backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
      <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Upload size={20} className="text-primary" /> Upload Document
      </h3>
      
      <form onSubmit={handleUpload}>
        <div style={{ marginBottom: '1rem' }}>
          <input 
            type="file" 
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".pdf,.txt,.docx"
            style={{ 
              display: 'block', 
              width: '100%', 
              padding: '0.5rem', 
              color: 'var(--text-secondary)',
              border: '1px dashed var(--border-color)',
              borderRadius: '0.5rem',
              cursor: 'pointer'
            }}
          />
          <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '0.5rem' }}>
            Supported formats: PDF, TXT, DOCX (Max 50MB)
          </small>
        </div>

        {status === 'success' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#10b981', marginBottom: '1rem', fontSize: '0.875rem' }}>
            <CheckCircle size={16} /> {message}
          </div>
        )}

        {status === 'error' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', marginBottom: '1rem', fontSize: '0.875rem' }}>
            <AlertCircle size={16} /> {message}
          </div>
        )}

        <button 
          type="submit" 
          className="btn-primary" 
          disabled={!file || loading}
          style={{ opacity: (!file || loading) ? 0.5 : 1 }}
        >
          {loading ? 'Processing...' : 'Upload & Process'}
        </button>
      </form>
    </div>
  );
}
