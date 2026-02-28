import React, { useEffect, useState, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { Ghost, Play, Pause, SkipBack, SkipForward, X } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface Snapshot {
  _id: string;
  version: number;
  timestamp: string;
}

interface Props {
  docName: string;
  ydoc: Y.Doc;
}

export function GhostMode({ docName, ydoc }: Props) {
  const [timeline, setTimeline] = useState<Snapshot[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const playIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Fetch timeline on mount
  useEffect(() => {
    fetchTimeline();
  }, [docName]);

  async function fetchTimeline() {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/documents/${docName}/timeline`);
      if (res.ok) {
        const data = await res.json();
        setTimeline(data);
        setCurrentIndex(data.length - 1);
      }
    } catch (err) {
      console.error('Failed to fetch timeline:', err);
    } finally {
      setLoading(false);
    }
  }

  // Load a specific snapshot
  const loadSnapshot = useCallback(async (index: number) => {
    if (index < 0 || index >= timeline.length) return;

    const snapshot = timeline[index];
    try {
      const res = await fetch(`${API_URL}/api/documents/${docName}/snapshots/${snapshot.version}`);
      if (res.ok) {
        const data = await res.json();
        if (data.data) {
          // Decode base64 -> Uint8Array -> Yjs doc -> text
          const binary = atob(data.data);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }

          const tempDoc = new Y.Doc();
          Y.applyUpdate(tempDoc, bytes);

          // Extract text from the Yjs document
          const xmlFragment = tempDoc.getXmlFragment('default');
          const text = xmlFragmentToText(xmlFragment);
          setPreviewContent(text);
          // Clean up temp doc
        }
      }
    } catch (err) {
      console.error('Failed to load snapshot:', err);
    }

    setCurrentIndex(index);
  }, [timeline, docName]);

  // Auto-play through snapshots
  useEffect(() => {
    if (isPlaying) {
      playIntervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => {
          const next = prev + 1;
          if (next >= timeline.length) {
            setIsPlaying(false);
            return prev;
          }
          loadSnapshot(next);
          return next;
        });
      }, 500);
    }

    return () => {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
      }
    };
  }, [isPlaying, timeline.length, loadSnapshot]);

  // Slider change handler
  function handleSliderChange(e: React.ChangeEvent<HTMLInputElement>) {
    const index = parseInt(e.target.value, 10);
    loadSnapshot(index);
  }

  if (loading) {
    return (
      <div className="bg-editor-surface border-b border-editor-border px-6 py-4 animate-fade-in">
        <div className="flex items-center gap-2 text-editor-muted text-sm">
          <Ghost className="w-4 h-4 animate-pulse" />
          Loading timeline...
        </div>
      </div>
    );
  }

  return (
    <div className="bg-editor-surface border-b border-editor-border animate-fade-in">
      {/* Controls */}
      <div className="px-6 py-3">
        <div className="flex items-center gap-4 mb-3">
          <div className="flex items-center gap-2 text-editor-accent">
            <Ghost className="w-4 h-4" />
            <span className="text-sm font-semibold">Ghost Mode</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => loadSnapshot(0)}
              className="p-1 text-editor-muted hover:text-editor-text transition-colors"
              title="Jump to start"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="p-1.5 bg-editor-accent/20 text-editor-accent rounded-full hover:bg-editor-accent/30 transition-colors"
              title={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              onClick={() => loadSnapshot(timeline.length - 1)}
              className="p-1 text-editor-muted hover:text-editor-text transition-colors"
              title="Jump to latest"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {timeline.length > 0 && (
            <span className="text-xs text-editor-muted">
              Snapshot {currentIndex + 1} of {timeline.length}
              {currentIndex >= 0 && timeline[currentIndex] && (
                <> — {new Date(timeline[currentIndex].timestamp).toLocaleString()}</>
              )}
            </span>
          )}
        </div>

        {/* Timeline slider */}
        {timeline.length > 1 && (
          <input
            type="range"
            min="0"
            max={timeline.length - 1}
            value={currentIndex >= 0 ? currentIndex : 0}
            onChange={handleSliderChange}
            className="ghost-slider"
          />
        )}
      </div>

      {/* Preview pane */}
      {previewContent && (
        <div className="border-t border-editor-border bg-editor-bg/50 px-6 py-4 max-h-60 overflow-y-auto">
          <div className="text-xs text-editor-muted mb-2 font-medium">SNAPSHOT PREVIEW</div>
          <div className="text-sm text-editor-text/80 whitespace-pre-wrap font-mono leading-relaxed">
            {previewContent || '(empty document)'}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper to extract text from Yjs XmlFragment
function xmlFragmentToText(fragment: Y.XmlFragment): string {
  let text = '';
  fragment.forEach((item) => {
    if (item instanceof Y.XmlText) {
      text += item.toString();
    } else if (item instanceof Y.XmlElement) {
      const tag = item.nodeName;
      const inner = xmlFragmentToText(item);
      if (tag === 'paragraph' || tag === 'heading') {
        text += inner + '\n';
      } else {
        text += inner;
      }
    }
  });
  return text;
}
