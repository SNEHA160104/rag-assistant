import { useState } from 'react';
import { LogOut, BookOpen, Globe } from 'lucide-react';
import DocumentUpload from './DocumentUpload';
import DocumentList from './DocumentList';
import ChatInterface from './ChatInterface';
import WebSummarizer from './WebSummarizer';

export default function Dashboard({ user, onLogout }) {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [activeTab, setActiveTab] = useState('rag'); // 'rag' or 'web'

  const handleUploadSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="dashboard-container">
      <nav className="navbar">
        <div className="navbar-brand">RAG Assistant</div>
        <button className="logout-btn" onClick={onLogout}>
          <LogOut size={20} className="inline-block mr-2" />
          Logout
        </button>
      </nav>
      
      <main className="dashboard-content" style={{ alignItems: 'stretch', justifyContent: 'flex-start', maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>Knowledge Dashboard</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Welcome back, {user?.name}. Manage your documents and chat with your AI assistant.
            </p>
          </div>
          
          <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: 'rgba(15, 23, 42, 0.5)', padding: '0.25rem', borderRadius: '0.75rem', border: '1px solid var(--border-color)' }}>
            <button 
              onClick={() => setActiveTab('rag')}
              style={{ 
                padding: '0.5rem 1rem', 
                borderRadius: '0.5rem', 
                border: 'none', 
                backgroundColor: activeTab === 'rag' ? 'var(--primary)' : 'transparent',
                color: activeTab === 'rag' ? 'white' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s'
              }}
            >
              <BookOpen size={18} /> RAG Assistant
            </button>
            <button 
              onClick={() => setActiveTab('web')}
              style={{ 
                padding: '0.5rem 1rem', 
                borderRadius: '0.5rem', 
                border: 'none', 
                backgroundColor: activeTab === 'web' ? 'var(--primary)' : 'transparent',
                color: activeTab === 'web' ? 'white' : 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                transition: 'all 0.2s'
              }}
            >
              <Globe size={18} /> Web Summarizer
            </button>
          </div>
        </div>
        
        {activeTab === 'rag' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '2rem', alignItems: 'start' }}>
            {/* Left Column: Document Management */}
            <div>
              <DocumentUpload onUploadSuccess={handleUploadSuccess} />
              <DocumentList refreshTrigger={refreshTrigger} />
            </div>
            
            {/* Right Column: Chat Interface */}
            <div style={{ padding: '0', backgroundColor: 'var(--surface)', borderRadius: '1rem', border: '1px solid var(--border-color)', height: '600px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)', backgroundColor: 'rgba(15, 23, 42, 0.3)', fontWeight: 'bold' }}>
                RAG Assistant Chat
              </div>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <ChatInterface documentRefreshTrigger={refreshTrigger} />
              </div>
            </div>
          </div>
        ) : (
          <WebSummarizer />
        )}
      </main>
    </div>
  );
}
