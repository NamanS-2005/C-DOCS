import React, { useEffect, useState } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';

interface SoftLock {
  userId: string;
  userName: string;
  color: string;
  paragraphIndex: number;
  timestamp: number;
}

interface Props {
  provider: HocuspocusProvider | null;
}

export function SoftLockIndicator({ provider }: Props) {
  const [locks, setLocks] = useState<SoftLock[]>([]);

  useEffect(() => {
    if (!provider) return;

    const awareness = provider.awareness;
    if (!awareness) return;

    function updateLocks() {
      const states = awareness!.getStates();
      const activeLocks: SoftLock[] = [];
      const now = Date.now();

      states.forEach((state, clientId) => {
        if (clientId === awareness!.clientID) return;
        if (!state.user || !state.softLock) return;

        const lock = state.softLock as SoftLock;
        // Only show locks from last 10 seconds
        if (now - lock.timestamp < 10000) {
          activeLocks.push({
            ...lock,
            userName: state.user.name,
            color: state.user.color,
            userId: state.user.id,
          });
        }
      });

      setLocks(activeLocks);
    }

    (awareness as any).on('change', updateLocks);
    updateLocks();

    // Cleanup stale locks periodically
    const interval = setInterval(updateLocks, 2000);

    return () => {
      (awareness as any).off('change', updateLocks);
      clearInterval(interval);
    };
  }, [provider]);

  useEffect(() => {
    // Apply soft-lock visual indicators to paragraphs in the editor
    const editorEl = document.querySelector('.tiptap');
    if (!editorEl) return;

    const paragraphs = editorEl.querySelectorAll('p, h1, h2, h3, li, blockquote');

    // Clear previous highlights
    paragraphs.forEach((p) => {
      (p as HTMLElement).style.removeProperty('box-shadow');
      (p as HTMLElement).style.removeProperty('border-left');
      (p as HTMLElement).title = '';
    });

    // Apply new highlights
    locks.forEach((lock) => {
      const p = paragraphs[lock.paragraphIndex];
      if (p) {
        (p as HTMLElement).style.boxShadow = `inset 4px 0 0 ${lock.color}40`;
        (p as HTMLElement).style.borderRadius = '2px';
        (p as HTMLElement).title = `${lock.userName} is editing here`;
      }
    });
  }, [locks]);

  if (locks.length === 0) return null;

  return (
    <div className="absolute top-2 left-2 z-10">
      {locks.map((lock) => (
        <div
          key={`${lock.userId}-${lock.paragraphIndex}`}
          className="flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full mb-1 animate-fade-in"
          style={{
            backgroundColor: `${lock.color}15`,
            color: lock.color,
            border: `1px solid ${lock.color}30`,
          }}
        >
          <div
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: lock.color }}
          />
          {lock.userName} editing
        </div>
      ))}
    </div>
  );
}

/**
 * Hook to broadcast soft-lock intent from the local editor.
 * Call this from the editor component when the user focuses a paragraph.
 */
export function useSoftLock(provider: HocuspocusProvider | null) {
  function lockParagraph(paragraphIndex: number) {
    if (!provider?.awareness) return;
    provider.awareness.setLocalStateField('softLock', {
      paragraphIndex,
      timestamp: Date.now(),
    });
  }

  function unlockParagraph() {
    if (!provider?.awareness) return;
    provider.awareness.setLocalStateField('softLock', null);
  }

  return { lockParagraph, unlockParagraph };
}
