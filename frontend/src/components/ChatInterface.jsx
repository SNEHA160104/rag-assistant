import { useState, useEffect, useRef } from 'react';
import { Send, User, Bot, AlertCircle, Loader, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function ChatInterface({ documentRefreshTrigger }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const fetchHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/chat/history', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (response.ok) {
        // Map db history to UI format
        const history = [];
        data.history.forEach(chat => {
          history.push({ type: 'user', text: chat.query });
          history.push({ type: 'bot', text: chat.response });
        });
        setMessages(history);
      }
    } catch (err) {
      console.error("Failed to fetch chat history");
    }
  };

  // Fetch history on load
  useEffect(() => {
    fetchHistory();
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleClearHistory = async () => {
    if (!window.confirm('Are you sure you want to clear your chat history?')) return;
    try {
      const token = localStorage.getItem('token');
      await fetch('http://localhost:5000/api/chat/history', {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setMessages([]);
    } catch (err) {
      console.error("Failed to clear chat history", err);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { type: 'user', text: userMessage }]);
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/chat/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ query: userMessage })
      });

      const data = await response.json();
      if (response.ok) {
        setMessages(prev => [
          ...prev, 
          { 
            type: 'bot', 
            text: data.chat.response, 
            citations: data.citations 
          }
        ]);
      } else {
        setMessages(prev => [...prev, { type: 'error', text: data.message || "Failed to get response" }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { type: 'error', text: "Network error. Make sure the backend is running." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
      {messages.length > 0 && (
        <button 
          onClick={handleClearHistory}
          style={{ position: 'absolute', top: '1rem', right: '1rem', zIndex: 10, background: 'rgba(15, 23, 42, 0.8)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', backdropFilter: 'blur(4px)' }}
          title="Clear Chat History"
        >
          <Trash2 size={14} /> Clear
        </button>
      )}
      <div style={{ flex: 1, overflowY: 'auto', padding: '1rem', paddingTop: messages.length > 0 ? '3rem' : '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', marginTop: '2rem' }}>
            Ask me anything based on your uploaded documents!
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={idx} style={{ 
              display: 'flex', 
              gap: '1rem', 
              justifyContent: msg.type === 'user' ? 'flex-end' : 'flex-start' 
            }}>
              {msg.type !== 'user' && (
                <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: msg.type === 'error' ? 'var(--danger)' : 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {msg.type === 'error' ? <AlertCircle size={20} color="white" /> : <Bot size={20} color="white" />}
                </div>
              )}
              
              <div style={{ 
                maxWidth: '80%', 
                padding: '1rem', 
                borderRadius: '1rem', 
                backgroundColor: msg.type === 'user' ? 'var(--primary)' : 'rgba(15, 23, 42, 0.6)',
                border: msg.type === 'user' ? 'none' : '1px solid var(--border-color)',
                color: msg.type === 'user' ? 'white' : 'var(--text-primary)'
              }}>
                <div style={{ lineHeight: 1.5, wordBreak: 'break-word' }}>
                  {msg.type === 'user' ? (
                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                  ) : (
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
                        p: ({node, ...props}) => <p style={{ margin: '0 0 0.75rem 0', '&:last-child': { margin: 0 } }} {...props} />,
                        ul: ({node, ...props}) => <ul style={{ margin: '0 0 0.75rem 0', paddingLeft: '1.5rem' }} {...props} />,
                        ol: ({node, ...props}) => <ol style={{ margin: '0 0 0.75rem 0', paddingLeft: '1.5rem' }} {...props} />,
                        li: ({node, ...props}) => <li style={{ marginBottom: '0.25rem' }} {...props} />,
                        a: ({node, ...props}) => <a style={{ color: '#60a5fa', textDecoration: 'none' }} target="_blank" rel="noopener noreferrer" {...props} />,
                        code: ({node, inline, ...props}) => inline ? 
                          <code style={{ background: 'rgba(0,0,0,0.2)', padding: '0.2em 0.4em', borderRadius: '3px', fontSize: '0.9em' }} {...props} /> :
                          <pre style={{ background: 'rgba(0,0,0,0.3)', padding: '1rem', borderRadius: '0.5rem', overflowX: 'auto', margin: '0.5rem 0' }}><code {...props} /></pre>
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  )}
                </div>
                
                {/* Citations block */}
                {msg.citations && msg.citations.length > 0 && (
                  <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    <strong>Sources:</strong> {msg.citations.join(', ')}
                  </div>
                )}
              </div>

              {msg.type === 'user' && (
                <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: 'var(--surface)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <User size={20} color="var(--text-secondary)" />
                </div>
              )}
            </div>
          ))
        )}
        
        {loading && (
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-start' }}>
            <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Bot size={20} color="white" />
            </div>
            <div style={{ padding: '1rem', borderRadius: '1rem', backgroundColor: 'rgba(15, 23, 42, 0.6)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Loader size={16} className="animate-spin" /> Thinking...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--surface)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
          <textarea 
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 150) + 'px';
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your documents... (Shift+Enter for new line)"
            rows={1}
            style={{ 
              flex: 1, 
              padding: '0.875rem 1rem', 
              backgroundColor: 'rgba(15, 23, 42, 0.5)', 
              border: '1px solid var(--border-color)', 
              borderRadius: '1.5rem',
              color: 'var(--text-primary)',
              outline: 'none',
              resize: 'none',
              minHeight: '46px',
              maxHeight: '150px',
              overflowY: 'auto',
              fontFamily: 'inherit',
              lineHeight: 1.5
            }}
            disabled={loading}
          />
          <button 
            type="submit" 
            disabled={!input.trim() || loading}
            style={{ 
              width: '46px', 
              height: '46px', 
              borderRadius: '50%', 
              backgroundColor: input.trim() && !loading ? 'var(--primary)' : 'var(--surface)', 
              border: 'none',
              color: input.trim() && !loading ? 'white' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: input.trim() && !loading ? 'pointer' : 'default',
              transition: 'all 0.2s'
            }}
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
