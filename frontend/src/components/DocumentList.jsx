import { useState, useEffect } from 'react';
import { FileText, Database, Clock, Trash2 } from 'lucide-react';

export default function DocumentList({ refreshTrigger }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch('http://localhost:5000/api/documents', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await response.json();
        if (response.ok) {
          setDocuments(data.documents);
        }
      } catch (err) {
        console.error("Failed to fetch documents", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDocuments();
  }, [refreshTrigger]);

  const handleDelete = async (ids) => {
    if (!window.confirm('Are you sure you want to delete this document from your knowledge base?')) return;
    
    setDeletingId(ids[0]);
    try {
      const token = localStorage.getItem('token');
      // Delete all versions of this document
      for (const id of ids) {
        await fetch(`http://localhost:5000/api/documents/${id}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        });
      }
      
      // Refresh list
      setDocuments(prev => prev.filter(doc => !ids.includes(doc.id)));
    } catch (err) {
      console.error("Failed to delete document", err);
    } finally {
      setDeletingId(null);
    }
  };

  // Group by filename to remove duplicates from the view
  const groupedDocuments = Object.values(documents.reduce((acc, doc) => {
    if (!acc[doc.filename]) {
      acc[doc.filename] = { ...doc, count: 1, ids: [doc.id] };
    } else {
      acc[doc.filename].count += 1;
      acc[doc.filename].ids.push(doc.id);
      if (new Date(doc.upload_time) > new Date(acc[doc.filename].upload_time)) {
        acc[doc.filename].upload_time = doc.upload_time;
      }
    }
    return acc;
  }, {})).sort((a, b) => new Date(b.upload_time) - new Date(a.upload_time));

  if (loading) {
    return <div style={{ color: 'var(--text-secondary)' }}>Loading documents...</div>;
  }

  return (
    <div style={{ marginTop: '2rem' }}>
      <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <Database size={20} className="text-primary" /> Your Knowledge Base
      </h3>
      
      {groupedDocuments.length === 0 ? (
        <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'rgba(15, 23, 42, 0.3)', borderRadius: '0.5rem', border: '1px dashed var(--border-color)', color: 'var(--text-secondary)' }}>
          No documents uploaded yet. Upload a document to start building your knowledge base.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {groupedDocuments.map((doc) => (
            <div 
              key={doc.ids[0]} 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between', 
                padding: '1rem', 
                backgroundColor: 'rgba(15, 23, 42, 0.5)', 
                borderRadius: '0.5rem', 
                border: '1px solid var(--border-color)',
                transition: 'all 0.2s ease',
                cursor: 'default',
                opacity: deletingId === doc.ids[0] ? 0.5 : 1
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(30, 41, 59, 0.8)'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'rgba(15, 23, 42, 0.5)'}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <FileText size={24} style={{ color: 'var(--primary)' }} />
                <div>
                  <div style={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {doc.filename}
                    {doc.count > 1 && (
                      <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem', backgroundColor: 'var(--surface)', borderRadius: '1rem', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' }}>
                        {doc.count} versions
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    <Clock size={12} /> {new Date(doc.upload_time).toLocaleString()}
                  </div>
                </div>
              </div>
              <button 
                onClick={() => handleDelete(doc.ids)}
                disabled={deletingId === doc.ids[0]}
                style={{ 
                  background: 'none', 
                  border: 'none', 
                  color: 'var(--danger)', 
                  cursor: 'pointer',
                  padding: '0.5rem',
                  borderRadius: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.2s',
                  opacity: 0.8
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)'; e.currentTarget.style.opacity = 1; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.opacity = 0.8; }}
                title="Delete document"
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
