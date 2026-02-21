import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAudioStore } from '../store/editorStore';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || '';

function formatTime(s: number): string {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

interface Props {
  docId: string;
  getDocumentText: () => string;
}

export function AudioOverview({ docId, getDocumentText }: Props) {
  const { token } = useAuth();
  const {
    dialogue,
    script,
    audioUrl,
    isGenerating,
    mode,
    setDialogue,
    setScript,
    setAudioUrl,
    setGenerating,
    setMode,
    reset,
  } = useAudioStore();

  const audioRef = useRef<HTMLAudioElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

  // Sync audio element events to state
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => { setIsPlaying(false); setCurrentTime(0); };
    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onDurationChange = () => setDuration(audio.duration);
    const onLoadedMetadata = () => setDuration(audio.duration);

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);

    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
    };
  }, [audioUrl]);

  const handleGenerate = async () => {
    const text = getDocumentText();
    if (!text.trim() || !token) return;

    setGenerating(true);
    setError(null);
    reset();
    setCurrentTime(0);
    setDuration(0);

    try {
      const res = await fetch(`${API_URL}/api/ai/audio-overview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ docId, text, mode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Audio generation failed. Please try again.');
        return;
      }

      setDialogue(data.dialogue || []);
      setScript(data.script || '');
      setAudioUrl(data.audioUrl || null);
    } catch (err) {
      console.error('[Audio] Generation failed:', err);
      setError('Network error. Could not reach server.');
    } finally {
      setGenerating(false);
    }
  };

  // ── Audio controls ───────────────────────────────────
  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) { audio.play(); } else { audio.pause(); }
  }, []);

  const handleStop = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setIsPlaying(false);
    setCurrentTime(0);
  }, []);

  const skip = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + seconds));
  }, []);

  const handleSeek = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const bar = progressRef.current;
    if (!audio || !bar || !duration) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = pct * duration;
  }, [duration]);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="flex flex-col h-full bg-editor-surface border-l border-editor-border">
      {/* Header */}
      <div className="px-4 py-3 border-b border-editor-border bg-editor-bg/50">
        <h3 className="text-sm font-bold text-editor-text">Audio Overview</h3>
        <p className="text-xs text-editor-muted">Two-person podcast summary</p>
      </div>

      {/* Controls + Audio Player + Transcript Toggle */}
      <div className="p-4 border-b border-editor-border space-y-3">
        {/* Mode selector */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMode('full')}
            className={`px-3 py-1.5 text-xs rounded-lg ${
              mode === 'full'
                ? 'bg-editor-accent text-white'
                : 'bg-editor-bg text-editor-muted hover:text-editor-text'
            }`}
          >
            Full Summary
          </button>
          <button
            onClick={() => setMode('standup')}
            className={`px-3 py-1.5 text-xs rounded-lg ${
              mode === 'standup'
                ? 'bg-editor-accent text-white'
                : 'bg-editor-bg text-editor-muted hover:text-editor-text'
            }`}
          >
            Daily Standup
          </button>
        </div>

        {/* Generate button */}
        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full px-4 py-2 rounded-lg bg-editor-accent text-white text-sm font-medium hover:bg-red-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
        >
          {isGenerating ? (
            <>
              <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
              Listen to Overview
            </>
          )}
        </button>

        {/* Error */}
        {error && (
          <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {error}
          </div>
        )}

        {/* ── Full Audio Player ── */}
        {audioUrl && (
          <div className="rounded-lg bg-editor-bg/80 border border-editor-border p-3 space-y-2.5">
            {/* Title row */}
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-editor-text">
                {mode === 'full' ? 'Full Summary' : 'Daily Standup'} — {dialogue.length} turns
              </p>
              <span className="text-[11px] text-editor-muted tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            {/* Seekable progress bar */}
            <div
              ref={progressRef}
              onClick={handleSeek}
              className="group relative w-full h-2 bg-editor-border rounded-full cursor-pointer"
            >
              <div
                className="absolute inset-y-0 left-0 bg-editor-accent rounded-full transition-[width] duration-100"
                style={{ width: `${progress}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ left: `calc(${progress}% - 6px)` }}
              />
            </div>

            {/* Transport controls: Skip-back 10s | Play/Pause | Stop | Skip-fwd 10s */}
            <div className="flex items-center justify-center gap-2">
              {/* Rewind 10s */}
              <button
                onClick={() => skip(-10)}
                className="w-8 h-8 rounded-full bg-editor-bg border border-editor-border flex items-center justify-center hover:bg-editor-surface transition-colors"
                title="Back 10 seconds"
              >
                <svg className="w-3.5 h-3.5 text-editor-text" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  <text x="12" y="16" fontSize="7" fill="currentColor" stroke="none" textAnchor="middle" fontWeight="bold">10</text>
                </svg>
              </button>

              {/* Play / Pause */}
              <button
                onClick={togglePlayPause}
                className="w-10 h-10 rounded-full bg-editor-accent flex items-center justify-center hover:bg-red-600 transition-colors shrink-0"
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4 text-white ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="5,3 19,12 5,21" />
                  </svg>
                )}
              </button>

              {/* Stop */}
              <button
                onClick={handleStop}
                className="w-8 h-8 rounded-full bg-editor-bg border border-editor-border flex items-center justify-center hover:bg-red-500/20 transition-colors"
                title="Stop"
              >
                <svg className="w-3 h-3 text-editor-text" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                </svg>
              </button>

              {/* Forward 10s */}
              <button
                onClick={() => skip(10)}
                className="w-8 h-8 rounded-full bg-editor-bg border border-editor-border flex items-center justify-center hover:bg-editor-surface transition-colors"
                title="Forward 10 seconds"
              >
                <svg className="w-3.5 h-3.5 text-editor-text" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="23 4 23 10 17 10" />
                  <path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" />
                  <text x="12" y="16" fontSize="7" fill="currentColor" stroke="none" textAnchor="middle" fontWeight="bold">10</text>
                </svg>
              </button>
            </div>

            <audio ref={audioRef} src={audioUrl} preload="metadata" className="hidden" />
          </div>
        )}

        {/* ── Transcript toggle button ── */}
        {dialogue.length > 0 && (
          <button
            onClick={() => setShowTranscript(!showTranscript)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-editor-border bg-editor-bg text-editor-muted hover:text-editor-text hover:border-editor-text/30 transition-colors text-xs"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
            <svg className={`w-3 h-3 transition-transform ${showTranscript ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        )}
      </div>

      {/* ── Dialogue Transcript (hidden by default) ── */}
      {showTranscript && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {dialogue.map((turn, idx) => (
            <div key={idx} className={`flex ${turn.speaker === 'Alex' ? 'justify-start' : 'justify-end'}`}>
              <div
                className={`max-w-[80%] rounded-lg px-3 py-2 ${
                  turn.speaker === 'Alex'
                    ? 'bg-blue-500/10 border border-blue-500/20'
                    : 'bg-purple-500/10 border border-purple-500/20'
                }`}
              >
                <p className={`text-xs font-bold mb-0.5 ${
                  turn.speaker === 'Alex' ? 'text-blue-400' : 'text-purple-400'
                }`}>
                  {turn.speaker}
                </p>
                <p className="text-sm text-editor-text">{turn.text}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state when no content and transcript not shown */}
      {!showTranscript && dialogue.length === 0 && !isGenerating && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center py-8">
            <svg className="w-12 h-12 mx-auto mb-3 text-editor-muted/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <p className="text-editor-muted text-sm">Generate an audio overview to listen</p>
            <p className="text-editor-muted/50 text-xs mt-1">AI creates a two-person podcast from your document</p>
          </div>
        </div>
      )}
    </div>
  );
}
