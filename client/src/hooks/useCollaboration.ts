import { useEffect, useRef, useState, useCallback } from 'react';
import * as Y from 'yjs';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { IndexeddbPersistence } from 'y-indexeddb';
import { useUser } from '../context/UserContext';
import { useNetwork } from '../context/NetworkContext';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';

interface CollaborationState {
  ydoc: Y.Doc | null;
  provider: HocuspocusProvider | null;
  connected: boolean;
  synced: boolean;
  offlineChanges: boolean;
}

export function useCollaboration(docName: string) {
  const { user } = useUser();
  const { isOnline, networkSim } = useNetwork();
  const [state, setState] = useState<CollaborationState>({
    ydoc: null,
    provider: null,
    connected: false,
    synced: false,
    offlineChanges: false,
  });
  const ydocRef = useRef<Y.Doc | null>(null);
  const providerRef = useRef<HocuspocusProvider | null>(null);
  const idbRef = useRef<any>(null);
  const preDisconnectStateRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    const ydoc = new Y.Doc();
    ydocRef.current = ydoc;

    // IndexedDB for offline persistence
    const idb = new IndexeddbPersistence(docName, ydoc);
    idbRef.current = idb;

    (idb as any).on('synced', () => {
      console.log('[IDB] Loaded offline copy');
    });

    // Hocuspocus WebSocket provider
    const provider = new HocuspocusProvider({
      url: WS_URL,
      name: docName,
      document: ydoc,
      token: 'cdocs-token',
      parameters: {
        userId: user.id,
        userName: user.name,
        userColor: user.color,
      },
      onConnect: () => {
        setState((s) => ({ ...s, connected: true }));
      },
      onDisconnect: () => {
        setState((s) => ({ ...s, connected: false }));
      },
      onSynced: ({ state: synced }) => {
        setState((s) => ({ ...s, synced: true }));
      },
    });

    providerRef.current = provider;

    // Set awareness
    provider.setAwarenessField('user', {
      name: user.name,
      color: user.color,
      id: user.id,
    });

    setState({
      ydoc,
      provider,
      connected: false,
      synced: false,
      offlineChanges: false,
    });

    return () => {
      provider.destroy();
      idb.destroy();
      // Docs cleaned up on unmount
    };
  }, [docName, user.id]);

  // Handle online/offline toggle
  useEffect(() => {
    const provider = providerRef.current;
    const ydoc = ydocRef.current;
    if (!provider || !ydoc) return;

    if (!isOnline) {
      // Save state before disconnect for diff later
      preDisconnectStateRef.current = Y.encodeStateAsUpdate(ydoc);
      provider.disconnect();
      setState((s) => ({ ...s, connected: false }));
    } else {
      provider.connect();
      if (preDisconnectStateRef.current) {
        setState((s) => ({ ...s, offlineChanges: true }));
      }
    }
  }, [isOnline]);

  // Get diff between pre-disconnect and current state
  const getOfflineDiff = useCallback(() => {
    const ydoc = ydocRef.current;
    if (!ydoc || !preDisconnectStateRef.current) return null;

    const currentState = Y.encodeStateAsUpdate(ydoc);
    return {
      before: preDisconnectStateRef.current,
      after: currentState,
    };
  }, []);

  const clearOfflineChanges = useCallback(() => {
    preDisconnectStateRef.current = null;
    setState((s) => ({ ...s, offlineChanges: false }));
  }, []);

  return {
    ...state,
    getOfflineDiff,
    clearOfflineChanges,
  };
}
