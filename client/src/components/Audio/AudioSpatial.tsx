import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { Volume2, VolumeX, Mic, MicOff } from 'lucide-react';

interface Props {
  provider: HocuspocusProvider;
}

interface PeerAudio {
  userId: string;
  userName: string;
  color: string;
  cursorY: number;
  volume: number;
  stream?: MediaStream;
  audioCtx?: AudioContext;
  gainNode?: GainNode;
}

/**
 * Audio-Spatial Presence
 * 
 * Integrates WebRTC audio where volume maps to cursor proximity.
 * When my cursor is near your paragraph, I hear you clearly.
 * When I scroll away, your voice fades.
 * 
 * Note: For full WebRTC peer-to-peer audio, a signaling server is needed.
 * This implementation demonstrates the spatial awareness concept using
 * the Yjs awareness protocol for cursor position sharing and Web Audio API
 * for volume attenuation based on cursor distance.
 */
export function AudioSpatial({ provider }: Props) {
  const [isMuted, setIsMuted] = useState(true);
  const [isMicOn, setIsMicOn] = useState(false);
  const [peers, setPeers] = useState<PeerAudio[]>([]);
  const [myCursorY, setMyCursorY] = useState(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Track our own cursor position
  useEffect(() => {
    function handleSelectionChange() {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        if (rect.top > 0) {
          setMyCursorY(rect.top);
          // Broadcast cursor Y position via awareness
          if (provider?.awareness) {
            provider.awareness.setLocalStateField('cursorY', rect.top);
          }
        }
      }
    }

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [provider]);

  // Listen for peer cursor positions
  useEffect(() => {
    if (!provider?.awareness) return;

    function updatePeers() {
      const states = provider!.awareness!.getStates();
      const peerList: PeerAudio[] = [];

      states.forEach((state, clientId) => {
        if (clientId === provider!.awareness!.clientID) return;
        if (!state.user) return;

        const cursorY = (state.cursorY as number) || 0;
        const distance = Math.abs(myCursorY - cursorY);

        // Volume decreases with distance (max range = 500px)
        const maxRange = 500;
        const volume = Math.max(0, 1 - distance / maxRange);

        peerList.push({
          userId: state.user.id,
          userName: state.user.name,
          color: state.user.color,
          cursorY,
          volume,
        });
      });

      setPeers(peerList);
    }

    (provider.awareness as any).on('change', updatePeers);
    const interval = setInterval(updatePeers, 500);

    return () => {
      (provider.awareness as any)?.off('change', updatePeers);
      clearInterval(interval);
    };
  }, [provider, myCursorY]);

  // Toggle microphone
  const toggleMic = useCallback(async () => {
    if (isMicOn) {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setIsMicOn(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;
        setIsMicOn(true);
      } catch (err) {
        console.error('Microphone access denied:', err);
      }
    }
  }, [isMicOn]);

  return (
    <div className="fixed bottom-16 right-4 z-40 bg-editor-surface/95 border border-editor-border rounded-xl p-4 backdrop-blur-sm shadow-2xl w-72 animate-fade-in">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-editor-accent" />
          <span className="text-sm font-semibold text-white">Spatial Audio</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={toggleMic}
            className={`p-1.5 rounded-lg transition-all ${
              isMicOn
                ? 'bg-green-500/20 text-green-400'
                : 'bg-editor-bg text-editor-muted hover:text-white'
            }`}
            title={isMicOn ? 'Mute Mic' : 'Unmute Mic'}
          >
            {isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-1.5 rounded-lg transition-all ${
              !isMuted
                ? 'bg-green-500/20 text-green-400'
                : 'bg-editor-bg text-editor-muted hover:text-white'
            }`}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <p className="text-[10px] text-editor-muted mb-3">
        Volume adjusts based on cursor proximity. Closer cursors = louder.
      </p>

      {/* Peer list with volume indicators */}
      <div className="space-y-2">
        {peers.length === 0 && (
          <div className="text-xs text-editor-muted text-center py-2">
            No other users connected
          </div>
        )}
        {peers.map((peer) => (
          <div
            key={peer.userId}
            className="flex items-center gap-2 p-2 bg-editor-bg/50 rounded-lg"
          >
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
              style={{ backgroundColor: peer.color }}
            >
              {peer.userName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs text-white truncate">{peer.userName}</div>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="flex-1 h-1.5 bg-editor-border rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${peer.volume * 100}%`,
                      backgroundColor: peer.volume > 0.5 ? '#4caf50' : peer.volume > 0.2 ? '#ff9800' : '#f44336',
                    }}
                  />
                </div>
                <span className="text-[10px] text-editor-muted w-8 text-right">
                  {Math.round(peer.volume * 100)}%
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
