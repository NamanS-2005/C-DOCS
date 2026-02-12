import React, { useEffect, useState } from 'react';
import { useNetwork } from '../../context/NetworkContext';
import { Wifi, WifiOff, Database, Clock, Shield } from 'lucide-react';

interface Props {
  connected: boolean;
  synced: boolean;
  docName: string;
}

export function StatusBar({ connected, synced, docName }: Props) {
  const { networkSim, isOnline } = useNetwork();
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <footer className="border-t border-editor-border bg-editor-surface/80 backdrop-blur-sm px-4 py-1.5 flex items-center justify-between text-[11px] text-editor-muted">
      <div className="flex items-center gap-4">
        {/* Connection Status */}
        <div className="flex items-center gap-1.5">
          {connected ? (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
              <span className="text-green-400">Connected</span>
            </>
          ) : (
            <>
              <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
              <span className="text-red-400">Disconnected</span>
            </>
          )}
        </div>

        {/* Sync Status */}
        <div className="flex items-center gap-1.5">
          <Database className="w-3 h-3" />
          <span>{synced ? 'Synced' : 'Syncing...'}</span>
        </div>

        {/* Doc Name */}
        <span className="text-editor-muted/60">{docName}</span>
      </div>

      <div className="flex items-center gap-4">
        {/* Network Sim Status */}
        {networkSim.enabled && (
          <div className="flex items-center gap-1.5 text-yellow-500">
            <Shield className="w-3 h-3" />
            <span>
              Sim: {networkSim.latencyMs}ms / {networkSim.packetLossPercent}% loss
            </span>
          </div>
        )}

        {/* Online/Offline */}
        <div className="flex items-center gap-1">
          {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3 text-red-400" />}
        </div>

        {/* Time */}
        <div className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>{time.toLocaleTimeString()}</span>
        </div>
      </div>
    </footer>
  );
}
