import { useState } from 'react';
import { Globe, Link, ArrowRight, FileText, Loader } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function WebSummarizer() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState('');
  const [error, setError] = useState('');

  const handleSummarize = async (e) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setError('');
    setSummary('');

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/tools/summarize-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ url })
      });

      const data = await response.json();
      if (response.ok) {
        setSummary(data.summary);
      } else {
        setError(data.message || 'Failed to summarize URL');
      }
    } catch (err) {
      setError('Network error connecting to the server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ backgroundColor: 'var(--surface)', borderRadius: '1rem', border: '1px solid var(--border-color)', padding: '2rem', height: '600px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '1.25rem', marginBottom: '0.5rem' }}>
          <Globe className="text-primary" size={24} /> 
          Web Page Summarizer
        </h3>
        <p style={{ color: 'var(--text-secondary)' }}>
          Paste any article or web page URL below to get an instant AI summary.
        </p>
      </div>

      <form onSubmit={handleSummarize} style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Link style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-secondary)' }} size={20} />
          <input 
            type="url" 
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/article"
            required
            style={{ 
              width: '100%', 
              padding: '1rem 1rem 1rem 3rem', 
              backgroundColor: 'rgba(15, 23, 42, 0.5)', 
              border: '1px solid var(--border-color)', 
              borderRadius: '0.5rem',
              color: 'var(--text-primary)',
              outline: 'none'
            }}
          />
        </div>
        <button 
          type="submit" 
          disabled={loading || !url}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0 2rem', width: 'auto' }}
        >
          {loading ? <Loader className="animate-spin" size={20} /> : <ArrowRight size={20} />}
          Summarize
        </button>
      </form>

      <div style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.3)', borderRadius: '0.5rem', border: '1px solid var(--border-color)', padding: '1.5rem', overflowY: 'auto' }}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)', gap: '1rem' }}>
            <Loader className="animate-spin" size={32} color="var(--primary)" />
            <p>Reading and analyzing the web page...</p>
          </div>
        ) : error ? (
          <div style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '1rem', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: '0.5rem' }}>
            {error}
          </div>
        ) : summary ? (
          <div style={{ lineHeight: 1.6 }}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: 'var(--text-primary)' }}>
              <FileText size={18} className="text-primary" /> Key Takeaways
            </h4>
            <ReactMarkdown 
              remarkPlugins={[remarkGfm]}
              components={{
                p: ({node, ...props}) => <p style={{ margin: '0 0 1rem 0' }} {...props} />,
                ul: ({node, ...props}) => <ul style={{ margin: '0 0 1rem 0', paddingLeft: '1.5rem' }} {...props} />,
                li: ({node, ...props}) => <li style={{ marginBottom: '0.5rem' }} {...props} />,
              }}
            >
              {summary}
            </ReactMarkdown>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)', opacity: 0.5 }}>
            Summary will appear here
          </div>
        )}
      </div>
    </div>
  );
}
