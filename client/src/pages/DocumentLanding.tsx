import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { useAuth } from '../context/AuthContext';
import { FilePlus, FileText, Trash2, LogOut } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface DocMeta {
  name: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export function DocumentLanding() {
  const navigate = useNavigate();
  const { user: legacyUser } = useUser();
  const { user: authUser, token, logout } = useAuth();
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [newTitle, setNewTitle] = useState('');

  const displayName = authUser?.name || legacyUser.name;
  const displayColor = authUser?.color || legacyUser.color;

  useEffect(() => {
    fetchDocs();
    // Check for pending invite after login
    const pendingInvite = sessionStorage.getItem('pendingInvite');
    if (pendingInvite) {
      sessionStorage.removeItem('pendingInvite');
      navigate(`/invite/${pendingInvite}`);
    }
  }, []);

  async function fetchDocs() {
    try {
      const res = await fetch(`${API_URL}/api/documents`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) setDocs(await res.json());
    } catch {
      // Server might not be running yet
    }
  }

  async function createDoc() {
    const title = newTitle.trim() || 'Untitled Document';
    const name = `doc-${Date.now()}`;
    try {
      await fetch(`${API_URL}/api/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name, title }),
      });
    } catch {}
    navigate(`/doc/${name}`);
  }

  async function deleteDoc(name: string, e: React.MouseEvent) {
    e.stopPropagation();
    if (!confirm('Delete this document?')) return;
    try {
      await fetch(`${API_URL}/api/documents/${name}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setDocs((d) => d.filter((doc) => doc.name !== name));
    } catch {}
  }

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="min-h-screen bg-editor-bg">
      {/* Header */}
      <header className="border-b border-editor-border bg-editor-surface/50 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-editor-accent to-pink-600 flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">C-Docs</h1>
              <p className="text-xs text-editor-muted">Real-time Collaborative Editor</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-editor-bg/50 border border-editor-border">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white"
                style={{ backgroundColor: displayColor }}
              >
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm text-editor-text">{displayName}</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm text-editor-muted hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Create new doc */}
        <div className="mb-8 flex items-center gap-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createDoc()}
            placeholder="New document title..."
            className="flex-1 bg-editor-surface border border-editor-border rounded-lg px-4 py-3 text-white placeholder-editor-muted focus:outline-none focus:border-editor-accent transition-colors"
          />
          <button
            onClick={createDoc}
            className="flex items-center gap-2 bg-editor-accent hover:bg-red-600 text-white px-5 py-3 rounded-lg font-medium transition-colors"
          >
            <FilePlus className="w-4 h-4" />
            Create
          </button>
        </div>

        {/* Document list */}
        <div className="grid gap-3">
          {docs.length === 0 && (
            <div className="text-center py-16 text-editor-muted">
              <FileText className="w-12 h-12 mx-auto mb-4 opacity-30" />
              <p className="text-lg">No documents yet</p>
              <p className="text-sm mt-1">Create your first document to get started</p>
            </div>
          )}
          {docs.map((doc) => (
            <div
              key={doc.name}
              onClick={() => navigate(`/doc/${doc.name}`)}
              className="group flex items-center justify-between p-4 bg-editor-surface border border-editor-border rounded-lg cursor-pointer hover:border-editor-accent transition-all hover:shadow-lg hover:shadow-editor-accent/5"
            >
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-editor-muted group-hover:text-editor-accent transition-colors" />
                <div>
                  <h3 className="font-medium text-white group-hover:text-editor-accent transition-colors">
                    {doc.title || doc.name}
                  </h3>
                  <p className="text-xs text-editor-muted mt-0.5">
                    Updated {new Date(doc.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => deleteDoc(doc.name, e)}
                className="opacity-0 group-hover:opacity-100 p-2 text-editor-muted hover:text-red-400 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
