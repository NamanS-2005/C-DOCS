import React, { useEffect, useState } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';

interface AwarenessUser {
  name: string;
  color: string;
  id: string;
  isTyping?: boolean;
  cursor?: { anchor: number; head: number };
  lastActive?: number;
}

interface Props {
  provider: HocuspocusProvider | null;
}

export function PresenceBar({ provider }: Props) {
  const [users, setUsers] = useState<AwarenessUser[]>([]);

  useEffect(() => {
    if (!provider) return;

    const awareness = provider.awareness;
    if (!awareness) return;

    function updateUsers() {
      const states = awareness!.getStates();
      const userList: AwarenessUser[] = [];

      states.forEach((state, clientId) => {
        if (state.user && clientId !== awareness!.clientID) {
          userList.push(state.user as AwarenessUser);
        }
      });

      setUsers(userList);
    }

    (awareness as any).on('change', updateUsers);
    updateUsers();

    return () => {
      (awareness as any).off('change', updateUsers);
    };
  }, [provider]);

  if (users.length === 0) {
    return (
      <div className="flex items-center gap-2 text-xs text-editor-muted">
        <div className="w-2 h-2 rounded-full bg-editor-muted/50" />
        Only you
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {/* Stacked avatars */}
      <div className="flex -space-x-2">
        {users.slice(0, 5).map((u, i) => (
          <div
            key={u.id || i}
            className="relative group"
          >
            <div
              className="w-7 h-7 rounded-full border-2 border-editor-surface flex items-center justify-center text-[10px] font-bold text-white shadow-sm"
              style={{ backgroundColor: u.color }}
              title={u.name}
            >
              {u.name.charAt(0).toUpperCase()}
            </div>

            {/* Typing indicator */}
            {u.isTyping && (
              <div className="absolute -bottom-1 -right-1 flex gap-0.5">
                <span className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1 h-1 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            )}

            {/* Tooltip on hover */}
            <div className="absolute top-full mt-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50">
              <div className="bg-editor-bg border border-editor-border rounded px-2 py-1 text-xs text-white whitespace-nowrap shadow-lg">
                {u.name}
                {u.isTyping && <span className="text-editor-accent ml-1">typing...</span>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {users.length > 5 && (
        <span className="text-xs text-editor-muted ml-1">
          +{users.length - 5} more
        </span>
      )}

      <span className="text-xs text-editor-muted ml-2">
        {users.length + 1} online
      </span>
    </div>
  );
}
