import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCollaboration } from '../hooks/useCollaboration';
import { CollaborativeEditor } from '../components/Editor/CollaborativeEditor';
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
import { useNetwork } from '../context/NetworkContext';
import { ArrowLeft, Ghost, Flame, Wifi, WifiOff, Volume2, Shield, Share2 } from 'lucide-react';

export function EditorPage() {
  const { docName } = useParams<{ docName: string }>();
  const navigate = useNavigate();
  const { isOnline, setIsOnline } = useNetwork();

  const collaboration = useCollaboration(docName || 'default');

  const [showGhostMode, setShowGhostMode] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showNetworkSim, setShowNetworkSim] = useState(false);
  const [showAudio, setShowAudio] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  if (!docName) {
    navigate('/');
    return null;
  }

  return (
    <div className="min-h-screen bg-editor-bg flex flex-col">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="offline-banner">
          <WifiOff className="w-4 h-4 inline mr-2" />
          You are offline — changes will sync when reconnected
        </div>
      )}

      {/* Top Bar */}
      <header className="border-b border-editor-border bg-editor-surface/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="flex items-center justify-between px-4 py-2">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-editor-bg rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-editor-muted" />
            </button>
            <h1 className="text-sm font-semibold text-white truncate max-w-xs">{docName}</h1>
            <div className={`w-2 h-2 rounded-full ${collaboration.connected ? 'bg-green-400' : 'bg-red-400'}`} />
          </div>

          {/* Center: Feature toggles */}
          <div className="flex items-center gap-1">
            <FeatureToggle
              active={showGhostMode}
              onClick={() => setShowGhostMode(!showGhostMode)}
              icon={<Ghost className="w-4 h-4" />}
              label="Ghost Mode"
            />
            <FeatureToggle
              active={showHeatmap}
              onClick={() => setShowHeatmap(!showHeatmap)}
              icon={<Flame className="w-4 h-4" />}
              label="Heatmap"
            />
            <FeatureToggle
              active={showAudio}
              onClick={() => setShowAudio(!showAudio)}
              icon={<Volume2 className="w-4 h-4" />}
              label="Spatial Audio"
            />
            <FeatureToggle
              active={showNetworkSim}
              onClick={() => setShowNetworkSim(!showNetworkSim)}
              icon={<Shield className="w-4 h-4" />}
              label="Network Sim"
            />
            <button
              onClick={() => setIsOnline(!isOnline)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                isOnline
                  ? 'bg-green-500/10 text-green-400 border border-green-500/30'
                  : 'bg-red-500/10 text-red-400 border border-red-500/30'
              }`}
            >
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? 'Online' : 'Offline'}
            </button>
          </div>

          {/* Right: Share + Presence */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowShareModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-editor-accent hover:bg-red-600 text-white transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <PresenceBar provider={collaboration.provider} />
          </div>
        </div>

        {/* Toolbar */}
        {collaboration.ydoc && collaboration.provider && (
          <Toolbar />
        )}
      </header>

      {/* Feature Panels */}
      {showNetworkSim && <NetworkSimPanel />}
      {showGhostMode && collaboration.ydoc && (
        <GhostMode docName={docName} ydoc={collaboration.ydoc} />
      )}

      {/* Main Editor Area */}
      <main className="flex-1 relative">
        {showHeatmap && <HeatmapOverlay docName={docName} />}

        <div className="max-w-4xl mx-auto py-8">
          {collaboration.ydoc && collaboration.provider ? (
            <div className="bg-editor-surface border border-editor-border rounded-xl shadow-2xl overflow-hidden relative">
              <SoftLockIndicator provider={collaboration.provider} />
              <CollaborativeEditor
                ydoc={collaboration.ydoc}
                provider={collaboration.provider}
              />
            </div>
          ) : (
            <div className="text-center py-20 text-editor-muted">
              <div className="animate-spin w-8 h-8 border-2 border-editor-accent border-t-transparent rounded-full mx-auto mb-4" />
              <p>Connecting to document...</p>
            </div>
          )}
        </div>

        {/* Offline Re-Sync Dialog */}
        {collaboration.offlineChanges && (
          <OfflineReSync
            ydoc={collaboration.ydoc!}
            getOfflineDiff={collaboration.getOfflineDiff}
            onDismiss={collaboration.clearOfflineChanges}
          />
        )}
      </main>

      {/* Audio Spatial */}
      {showAudio && collaboration.provider && (
        <AudioSpatial provider={collaboration.provider} />
      )}

      {/* Status Bar */}
      <StatusBar
        connected={collaboration.connected}
        synced={collaboration.synced}
        docName={docName}
      />

      {/* Share Modal */}
      {showShareModal && (
        <ShareModal docName={docName} onClose={() => setShowShareModal(false)} />
      )}
    </div>
  );
}

function FeatureToggle({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
        active
          ? 'bg-editor-accent/20 text-editor-accent border border-editor-accent/40'
          : 'text-editor-muted hover:text-editor-text hover:bg-editor-bg/50 border border-transparent'
      }`}
      title={label}
    >
      {icon}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
