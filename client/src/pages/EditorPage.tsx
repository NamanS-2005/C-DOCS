import React, { useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCollaboration } from '../hooks/useCollaboration';
import { CollaborativeEditor, type CollaborativeEditorRef } from '../components/Editor/CollaborativeEditor';
import { Toolbar } from '../components/Editor/Toolbar';
import { PresenceBar } from '../components/Presence/PresenceBar';
import { GhostMode } from '../components/GhostMode/GhostMode';
import { HeatmapOverlay } from '../components/Heatmap/HeatmapOverlay';
import { SoftLockIndicator } from '../components/SoftLock/SoftLockIndicator';
import { OfflineReSync } from '../components/Offline/OfflineReSync';
import { NetworkSimPanel } from '../components/Network/NetworkSimPanel';
import { AudioSpatial } from '../components/Audio/AudioSpatial';
import { StatusBar } from '../components/StatusBar/StatusBar';
import { ShareModal } from '../components/Share/ShareModal';
import { RAGChat } from '../ai/RAGChat';
import { AudioOverview } from '../audio/AudioOverview';
import { SourceGraph } from '../components/SourceGraph/SourceGraph';
import { useEditorPanelStore, type GraphNode } from '../store/editorStore';
import { useNetwork } from '../context/NetworkContext';
import { useTheme } from 'next-themes';
import { ArrowLeft, Ghost, Flame, Wifi, WifiOff, Volume2, Shield, Share2, MessageSquare, Headphones, GitBranch, Sun, Moon } from 'lucide-react';

export function EditorPage() {
  const { docName } = useParams<{ docName: string }>();
  const navigate = useNavigate();
  const { isOnline, setIsOnline } = useNetwork();
  const { theme, setTheme } = useTheme();
  const { showChat, showAudio: showAudioOverview, showSourceGraph, toggleChat, toggleAudio, toggleSourceGraph } = useEditorPanelStore();

  const collaboration = useCollaboration(docName || 'default');
  const editorRef = useRef<CollaborativeEditorRef>(null);

  const [showGhostMode, setShowGhostMode] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showNetworkSim, setShowNetworkSim] = useState(false);
  const [showSpatialAudio, setShowSpatialAudio] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const getDocumentText = useCallback(() => {
    return editorRef.current?.getPlainText() || '';
  }, []);

  const handleCitationClick = useCallback((position: { from: number; to: number; paragraphIndex: number }) => {
    editorRef.current?.scrollToPosition(position.from, position.to);
  }, []);

  const handleGraphNodeDrop = useCallback((node: GraphNode) => {
    editorRef.current?.insertQuoteBlock(`[Linked: ${node.name}] — Source document summary`);
  }, []);

  if (!docName) {
    navigate('/');
    return null;
  }

  return (
    <div className="min-h-screen bg-editor-bg transition-colors duration-500 text-editor-text noise-bg flex flex-col relative overflow-hidden">
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center">
        <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] rounded-full mix-blend-screen opacity-20 blur-[150px] bg-gradient-to-tr from-editor-accent via-purple-500 to-transparent dark:opacity-30 mix-blend-multiply dark:mix-blend-screen" />
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="relative z-50 bg-red-500 text-white text-xs font-semibold px-4 py-1.5 flex justify-center items-center shadow-md">
          <WifiOff className="w-3.5 h-3.5 mr-2" />
          You are offline — changes will sync locally and push when reconnected.
        </div>
      )}

      {/* Main Layout containing Editor & Sidebar */}
      <div className="flex-1 flex relative z-10 w-full max-w-[1600px] mx-auto overflow-hidden">

        {/* Editor Area */}
        <main className="flex-1 relative flex flex-col h-full">

          {/* Dynamic Island Toolbar (Floating) */}
          <header className="absolute top-6 left-6 right-6 lg:left-1/2 lg:-translate-x-1/2 lg:w-max glass-panel z-50 rounded-[2rem] px-4 py-2 shadow-2xl border border-editor-border/40 flex items-center justify-between lg:justify-center gap-2 lg:gap-6 backdrop-blur-xl">
            {/* Left Box: Back & Title */}
            <div className="flex items-center gap-3 pr-2 lg:border-r border-editor-border/50">
              <button
                onClick={() => navigate('/dashboard')}
                className="p-2 hover:bg-editor-surface rounded-full transition-colors text-editor-muted hover:text-editor-text"
                title="Back to Dashboard"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold text-editor-text truncate max-w-[120px] lg:max-w-[200px] tracking-tight">{docName}</h1>
                  <div className={`w-2 h-2 rounded-full shadow-sm ${collaboration.connected ? 'bg-green-400 shadow-green-400/50' : 'bg-red-400 shadow-red-400/50'}`} title={collaboration.connected ? 'Connected' : 'Disconnected'} />
                </div>
              </div>
            </div>

            {/* Center Box: Toggles */}
            <div className="hidden lg:flex items-center gap-1.5">
              <FeatureToggle active={showGhostMode} onClick={() => setShowGhostMode(!showGhostMode)} icon={<Ghost className="w-4 h-4" />} label="Ghost Mode" />
              <FeatureToggle active={showHeatmap} onClick={() => setShowHeatmap(!showHeatmap)} icon={<Flame className="w-4 h-4" />} label="Heatmap" />
              <FeatureToggle active={showSpatialAudio} onClick={() => setShowSpatialAudio(!showSpatialAudio)} icon={<Volume2 className="w-4 h-4" />} label="Spatial Audio" />
              <FeatureToggle active={showNetworkSim} onClick={() => setShowNetworkSim(!showNetworkSim)} icon={<Shield className="w-4 h-4" />} label="Network Sim" />
              <div className="w-px h-6 bg-editor-border/50 mx-1" />
              <FeatureToggle active={showChat} onClick={toggleChat} icon={<MessageSquare className="w-4 h-4" />} label="Chat" />
              <FeatureToggle active={showAudioOverview} onClick={toggleAudio} icon={<Headphones className="w-4 h-4" />} label="Audio" />
              <FeatureToggle active={showSourceGraph} onClick={toggleSourceGraph} icon={<GitBranch className="w-4 h-4" />} label="Graph" />
            </div>

            {/* Right Box: Action & Share */}
            <div className="flex items-center gap-2 pl-2 lg:border-l border-editor-border/50">
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-full hover:bg-editor-surface transition-colors text-editor-muted hover:text-editor-accent"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setShowShareModal(true)}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-editor-accent hover:bg-opacity-90 text-white transition-all shadow-lg shadow-editor-accent/20 hover:scale-105"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Share</span>
              </button>
              <div className="ml-1 hidden sm:block">
                <PresenceBar provider={collaboration.provider} />
              </div>
            </div>
          </header>

          {/* Sub-toolbar underneath Dynamic Island for TipTap menus */}
          <div className="w-full pt-28 pb-4 px-6 flex justify-center z-40 pointer-events-none">
            <div className="pointer-events-auto">
              {collaboration.ydoc && collaboration.provider && (
                <Toolbar />
              )}
            </div>
          </div>

          {/* Zen Canvas Wrapper */}
          <div className="flex-1 overflow-y-auto px-4 lg:px-12 pb-24 relative smooth-scroll">
            {showHeatmap && <HeatmapOverlay docName={docName} />}
            {showGhostMode && collaboration.ydoc && <GhostMode docName={docName} ydoc={collaboration.ydoc} />}

            <div className="max-w-4xl mx-auto min-h-[80vh] relative z-10 transition-all duration-500">
              {collaboration.ydoc && collaboration.provider ? (
                <div className="bg-editor-surface/95 backdrop-blur-xl border border-editor-border/60 rounded-3xl shadow-[0_30px_60px_-15px_rgba(0,0,0,0.3)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.7)] overflow-hidden relative transition-colors duration-500 mt-4 mb-20 animate-fade-in group">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-editor-accent/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <SoftLockIndicator provider={collaboration.provider} />
                  <CollaborativeEditor
                    ref={editorRef}
                    ydoc={collaboration.ydoc}
                    provider={collaboration.provider}
                  />
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center py-40 text-editor-muted">
                  <div className="relative w-16 h-16 mb-6">
                    <div className="absolute inset-0 border-4 border-editor-accent/20 rounded-full" />
                    <div className="absolute inset-0 border-4 border-editor-accent border-t-transparent rounded-full animate-spin" />
                  </div>
                  <p className="font-medium text-lg tracking-wide">Syncing Workspace...</p>
                </div>
              )}
            </div>

            {collaboration.offlineChanges && (
              <OfflineReSync
                ydoc={collaboration.ydoc!}
                getOfflineDiff={collaboration.getOfflineDiff}
                onDismiss={collaboration.clearOfflineChanges}
              />
            )}
          </div>
        </main>

        {/* Right Sidebar Panels (Glassmorphism) */}
        {(showChat || showAudioOverview || showSourceGraph) && (
          <aside className="w-96 flex-shrink-0 h-[calc(100vh-2rem)] my-4 mr-4 rounded-3xl glass-panel border border-editor-border/50 shadow-2xl overflow-hidden flex flex-col z-20 animate-fade-in">
            <div className="h-full flex flex-col overflow-y-auto custom-scrollbar">
              {showChat && <RAGChat docId={docName} getDocumentText={getDocumentText} onCitationClick={handleCitationClick} />}
              {showAudioOverview && <AudioOverview docId={docName} getDocumentText={getDocumentText} />}
              {showSourceGraph && <SourceGraph docId={docName} onNodeDrop={handleGraphNodeDrop} />}
            </div>
          </aside>
        )}
      </div>

      {showNetworkSim && <NetworkSimPanel />}
      {showSpatialAudio && collaboration.provider && <AudioSpatial provider={collaboration.provider} />}

      <StatusBar connected={collaboration.connected} synced={collaboration.synced} docName={docName} />

      {showShareModal && <ShareModal docName={docName} onClose={() => setShowShareModal(false)} />}
    </div>
  );
}

function FeatureToggle({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`p-2 rounded-full transition-all duration-300 group relative ${active
          ? 'bg-editor-accent text-white shadow-lg shadow-editor-accent/30'
          : 'text-editor-muted hover:bg-editor-surface hover:text-editor-text'
        }`}
      title={label}
    >
      {icon}
      {/* Tooltip */}
      <span className="absolute top-full left-1/2 -translate-x-1/2 mt-2 px-2 py-1 bg-editor-ghost text-editor-text text-[10px] font-bold rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-[100] shadow-xl border border-editor-border">
        {label}
      </span>
    </button>
  );
}
