import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Users, Shield, Zap, Clock, Globe } from 'lucide-react';

export function HeroPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-editor-bg text-white overflow-hidden">
      {/* Animated gradient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-editor-accent/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-pink-600/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl animate-pulse delay-500" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-editor-accent to-pink-600 flex items-center justify-center shadow-lg shadow-editor-accent/25">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">C-Docs</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/login')}
            className="text-sm text-editor-muted hover:text-white transition-colors px-4 py-2"
          >
            Log in
          </button>
          <button
            onClick={() => navigate('/signup')}
            className="text-sm bg-editor-accent hover:bg-red-600 text-white px-5 py-2 rounded-lg font-medium transition-colors shadow-lg shadow-editor-accent/25"
          >
            Sign up
          </button>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 max-w-4xl mx-auto px-6 pt-20 pb-32 text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-editor-accent/10 border border-editor-accent/20 text-editor-accent text-xs font-medium mb-8">
          <Zap className="w-3.5 h-3.5" />
          Real-time CRDT-powered collaboration
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold leading-tight mb-6">
          Write together,
          <br />
          <span className="bg-gradient-to-r from-editor-accent via-pink-500 to-purple-500 bg-clip-text text-transparent">
            in real time
          </span>
        </h1>

        <p className="text-lg md:text-xl text-editor-muted max-w-2xl mx-auto mb-12 leading-relaxed">
          C-Docs is a collaborative document editor with conflict-free editing,
          time-travel history, live presence, soft-locking, and offline support —
          all built on CRDTs.
        </p>

        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => navigate('/signup')}
            className="group relative bg-editor-accent hover:bg-red-600 text-white px-8 py-4 rounded-xl text-lg font-semibold transition-all shadow-xl shadow-editor-accent/30 hover:shadow-editor-accent/50 hover:scale-105"
          >
            Get Started
            <span className="absolute inset-0 rounded-xl bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
          <button
            onClick={() => navigate('/login')}
            className="px-8 py-4 rounded-xl text-lg font-semibold border border-editor-border text-editor-text hover:border-editor-accent hover:text-editor-accent transition-all"
          >
            Log in
          </button>
        </div>
      </section>

      {/* Features Grid */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pb-32">
        <h2 className="text-center text-2xl font-bold mb-12 text-editor-text">Everything you need to collaborate</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <FeatureCard
            icon={<Users className="w-6 h-6" />}
            title="Live Presence"
            description="See who's editing in real time with cursor tracking, selections, and user avatars."
          />
          <FeatureCard
            icon={<Clock className="w-6 h-6" />}
            title="Ghost Mode"
            description="Travel through your document's history with time-travel snapshots and version playback."
          />
          <FeatureCard
            icon={<Shield className="w-6 h-6" />}
            title="Soft Locking"
            description="Prevent editing conflicts with section-level locks that auto-expire."
          />
          <FeatureCard
            icon={<Globe className="w-6 h-6" />}
            title="Offline Support"
            description="Keep working without internet — changes sync automatically when you reconnect."
          />
          <FeatureCard
            icon={<Zap className="w-6 h-6" />}
            title="CRDT Engine"
            description="Conflict-free Replicated Data Types ensure every edit merges perfectly, every time."
          />
          <FeatureCard
            icon={<FileText className="w-6 h-6" />}
            title="Share & Invite"
            description="Generate invite links to collaborate with anyone. Share a code or send an email."
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-editor-border py-8">
        <p className="text-center text-sm text-editor-muted">
          Built with Yjs, TipTap, Hocuspocus, React & TypeScript
        </p>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="group p-6 bg-editor-surface/50 backdrop-blur-sm border border-editor-border rounded-xl hover:border-editor-accent/40 transition-all hover:shadow-lg hover:shadow-editor-accent/5">
      <div className="w-12 h-12 rounded-lg bg-editor-accent/10 flex items-center justify-center text-editor-accent mb-4 group-hover:bg-editor-accent/20 transition-colors">
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-sm text-editor-muted leading-relaxed">{description}</p>
    </div>
  );
}
