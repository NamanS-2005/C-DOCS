import React, { useEffect, useState, useLayoutEffect, useRef, MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { useAuth } from '../context/AuthContext';
import { FilePlus, FileText, Trash2, LogOut, Sun, Moon, Share2, Hexagon, Grid } from 'lucide-react';
import { useTheme } from 'next-themes';
import gsap from 'gsap';
import { GalaxyScene } from '../components/Portal3D';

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
  const { theme, setTheme } = useTheme();
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [newTitle, setNewTitle] = useState('');
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const wrapperRef = useRef<HTMLDivElement>(null);

  const displayName = authUser?.name || legacyUser.name;
  const displayColor = authUser?.color || legacyUser.color;

  useEffect(() => {
    fetchDocs();
    const pendingInvite = sessionStorage.getItem('pendingInvite');
    if (pendingInvite) {
      sessionStorage.removeItem('pendingInvite');
      navigate(`/invite/${pendingInvite}`);
    }
  }, []);

  useLayoutEffect(() => {
    if (docs.length > 0) {
      gsap.fromTo(
        '.gsap-doc-card',
        { y: 40, opacity: 0, scale: 0.95 },
        { y: 0, opacity: 1, scale: 1, duration: 0.8, stagger: 0.1, ease: 'power3.out' }
      );
    }
  }, [docs]);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (wrapperRef.current) {
      const rect = wrapperRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      wrapperRef.current.style.setProperty('--mouse-x', `${x}px`);
      wrapperRef.current.style.setProperty('--mouse-y', `${y}px`);
    }
  };

  async function fetchDocs() {
    try {
      const res = await fetch(`${API_URL}/api/documents`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) setDocs(await res.json());
    } catch { }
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
    } catch { }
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
    } catch { }
  }

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-editor-bg transition-colors duration-500 text-editor-text noise-bg ambient-light overflow-x-hidden"
    >
      {/* Floating Pill Navigation */}
      <div className="pt-6 px-4">
        <header className="max-w-7xl mx-auto glass-panel rounded-full px-6 py-3 flex items-center justify-between shadow-2xl shadow-editor-bg/50 sticky top-6 z-50">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-editor-accent to-purple-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-editor-text">Dashboard</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2.5 rounded-full hover:bg-editor-surface transition-colors text-editor-muted hover:text-editor-accent shadow-sm"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5 animate-pulse-slow" /> : <Moon className="w-5 h-5" />}
            </button>

            <div className="w-px h-6 bg-editor-border/50 hidden sm:block mx-1" />

            <div className="hidden sm:flex items-center gap-3 px-4 py-2 rounded-full bg-editor-surface/40 hover:bg-editor-surface/80 transition-colors border border-editor-border/30">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-md transform hover:rotate-12 transition-transform"
                style={{ backgroundColor: displayColor }}
              >
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm font-semibold">{displayName}</span>
            </div>

            <button
              onClick={handleLogout}
              className="p-2.5 rounded-full bg-editor-surface/30 hover:bg-red-500/10 text-editor-muted hover:text-red-400 border border-transparent hover:border-red-500/20 transition-all"
              title="Log out"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>
      </div>

      {/* Main Library */}
      <main className="max-w-7xl mx-auto px-6 py-16 flex flex-col items-stretch relative min-h-[80vh]">

        {/* Creation Section & View Toggle */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-16 animate-stagger-fade relative z-20">
          <div className="flex-1 max-w-xl">
            <h2 className="text-4xl md:text-5xl font-black tracking-tighter mb-4 text-editor-text drop-shadow-md">Your Workspace</h2>
            <div className="flex items-center gap-4">
              <p className="text-editor-muted text-lg font-medium">Create, edit, and collaborate in real-time.</p>

              {/* 2D / 3D Toggle */}
              {docs.length > 0 && (
                <div className="flex items-center bg-editor-surface/60 backdrop-blur-md rounded-full p-1 border border-editor-border/40 shadow-inner">
                  <button
                    onClick={() => setViewMode('2d')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${viewMode === '2d' ? 'bg-editor-accent text-white shadow-md' : 'text-editor-muted hover:text-editor-text'}`}
                  >
                    <Grid className="w-3.5 h-3.5" /> 2D Grid
                  </button>
                  <button
                    onClick={() => setViewMode('3d')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${viewMode === '3d' ? 'bg-editor-accent text-white shadow-md' : 'text-editor-muted hover:text-editor-text'}`}
                  >
                    <Hexagon className="w-3.5 h-3.5" /> 3D Galaxy
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto relative group">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createDoc()}
              placeholder="Name your new document..."
              className="w-full md:w-80 glass-panel rounded-2xl px-5 py-4 text-editor-text placeholder-editor-muted focus:outline-none focus:border-editor-accent/50 focus:ring-2 focus:ring-editor-accent/30 transition-all font-medium text-lg shadow-inner z-10 relative"
            />
            <button
              onClick={createDoc}
              className="absolute right-2 top-2 bottom-2 z-20 flex items-center justify-center bg-editor-accent text-white aspect-square rounded-xl shadow-lg hover:shadow-editor-accent/40 transition-all hover:scale-105 active:scale-95 group-focus-within:bg-editor-accent-hover"
              title="Create Document"
            >
              <FilePlus className="w-5 h-5 absolute" />
              {/* Subtle animate ping for attention */}
              <div className="absolute inset-0 rounded-xl bg-editor-accent opacity-20 animate-ping" />
            </button>
          </div>
        </div>

        {/* Document Grid */}
        {docs.length === 0 ? (
          <div className="text-center py-32 glass-panel rounded-[2.5rem] border-dashed border-2 border-editor-border/40 animate-stagger-fade [animation-delay:200ms]">
            <div className="w-24 h-24 bg-editor-surface rounded-full flex items-center justify-center mx-auto mb-8 shadow-[0_0_50px_rgba(0,0,0,0.1)] dark:shadow-[0_0_50px_rgba(255,255,255,0.05)]">
              <FileText className="w-12 h-12 text-editor-muted opacity-50" />
            </div>
            <h3 className="text-3xl font-bold mb-4 text-editor-text tracking-tight">Your library is empty</h3>
            <p className="text-editor-muted text-lg max-w-sm mx-auto font-medium">You haven't created or joined any documents yet. Create your first document above.</p>
          </div>
        ) : viewMode === '3d' ? (
          <div className="fixed inset-0 z-0 bg-editor-bg flex flex-col pt-32 pb-8">
            <div className="flex-1 w-full rounded-[3rem] overflow-hidden shadow-2xl shadow-editor-bg/80 relative">
              {/* 3D Canvas bounds mapped to documents structure expected by GalaxyScene */}
              <GalaxyScene
                documents={docs.map(d => ({ _id: d.name, name: d.name, title: d.title || 'Untitled', description: '', timestamp: d.updatedAt }))}
                onEnterDocument={(name) => navigate(`/doc/${name}`)}
              />
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-none px-4 py-2 bg-editor-surface/50 backdrop-blur border border-editor-border/50 rounded-full text-xs font-bold text-editor-muted shadow-lg animate-pulse-slow">
                Drag to orbit • Scroll to zoom • Click a portal to enter
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 relative z-10">
            {docs.map((doc, idx) => (
              <div
                key={doc.name}
                onClick={() => navigate(`/doc/${doc.name}`)}
                className="gsap-doc-card group relative glass-panel p-6 rounded-[2rem] cursor-pointer border hover:border-editor-accent/40 transition-all duration-500 hover:shadow-2xl hover:shadow-editor-accent/10 hover:-translate-y-2 flex flex-col h-56 overflow-hidden"
              >
                {/* Background glow on hover */}
                <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-editor-accent/10 rounded-full blur-[40px] opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                <div className="flex-1 relative z-10">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center mb-5 text-editor-accent group-hover:scale-110 group-hover:-rotate-6 transition-all duration-300 border border-editor-accent/10">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h3 className="font-bold text-xl text-editor-text line-clamp-2 leading-snug mb-2 group-hover:text-editor-accent transition-colors tracking-tight">
                    {doc.title || 'Untitled Document'}
                  </h3>
                </div>

                <div className="flex items-center justify-between mt-auto pt-4 border-t border-editor-border/40 relative z-10">
                  <span className="text-sm text-editor-muted font-medium bg-editor-surface/50 px-3 py-1 rounded-full">
                    {new Date(doc.updatedAt || doc.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>

                  {/* Quick Actions (Hover) */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity translate-x-4 group-hover:translate-x-0 bg-editor-surface/80 backdrop-blur-md rounded-full p-1 shadow-lg border border-editor-border/50">
                    <button
                      className="p-2 rounded-full hover:bg-editor-bg text-editor-text hover:text-blue-500 transition-colors"
                      title="Copy Link"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(`${window.location.origin}/doc/${doc.name}`);
                        alert('Link copied to clipboard!');
                      }}
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => deleteDoc(doc.name, e)}
                      className="p-2 rounded-full hover:bg-red-500/10 text-editor-text hover:text-red-500 transition-colors"
                      title="Move to Trash"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
