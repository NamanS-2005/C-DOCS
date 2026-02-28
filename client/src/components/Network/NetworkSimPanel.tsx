import React from 'react';
import { useNetwork } from '../../context/NetworkContext';
import { Shield, Wifi, WifiOff, Gauge, Zap } from 'lucide-react';

export function NetworkSimPanel() {
  const { networkSim, setNetworkSim } = useNetwork();

  function toggleEnabled() {
    setNetworkSim({ ...networkSim, enabled: !networkSim.enabled });
  }

  function setLatency(ms: number) {
    setNetworkSim({ ...networkSim, latencyMs: ms });
  }

  function setPacketLoss(pct: number) {
    setNetworkSim({ ...networkSim, packetLossPercent: pct });
  }

  function setThrottle(kbps: number) {
    setNetworkSim({ ...networkSim, throttleKbps: kbps });
  }

  function applyPreset(preset: 'ideal' | 'degraded' | 'terrible') {
    switch (preset) {
      case 'ideal':
        setNetworkSim({ enabled: true, latencyMs: 0, packetLossPercent: 0, throttleKbps: 0 });
        break;
      case 'degraded':
        setNetworkSim({ enabled: true, latencyMs: 300, packetLossPercent: 5, throttleKbps: 256 });
        break;
      case 'terrible':
        setNetworkSim({ enabled: true, latencyMs: 1000, packetLossPercent: 20, throttleKbps: 56 });
        break;
    }
  }

  return (
    <div className="border-b border-editor-border bg-editor-surface/50 px-6 py-4 animate-fade-in">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-editor-accent" />
            <span className="text-sm font-semibold text-editor-text">Network Simulation</span>
          </div>
          <button
            onClick={toggleEnabled}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${networkSim.enabled
                ? 'bg-editor-accent text-white'
                : 'bg-editor-bg border border-editor-border text-editor-muted hover:text-editor-text'
              }`}
          >
            {networkSim.enabled ? 'Active' : 'Disabled'}
          </button>
        </div>

        {/* Presets */}
        <div className="flex items-center gap-2 mb-4">
          <span className="text-xs text-editor-muted">Presets:</span>
          {[
            { key: 'ideal' as const, label: 'Ideal', icon: <Zap className="w-3 h-3" /> },
            { key: 'degraded' as const, label: 'Degraded', icon: <Wifi className="w-3 h-3" /> },
            { key: 'terrible' as const, label: 'Terrible', icon: <WifiOff className="w-3 h-3" /> },
          ].map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => applyPreset(key)}
              className="flex items-center gap-1 px-3 py-1 bg-editor-bg border border-editor-border rounded-lg text-xs text-editor-muted hover:text-editor-text hover:border-editor-accent transition-all"
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-3 gap-6">
          {/* Latency */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-editor-muted">Latency</span>
              <span className="text-xs text-editor-accent font-mono">{networkSim.latencyMs}ms</span>
            </div>
            <input
              type="range"
              min="0"
              max="2000"
              step="50"
              value={networkSim.latencyMs}
              onChange={(e) => setLatency(parseInt(e.target.value, 10))}
              className="ghost-slider"
              disabled={!networkSim.enabled}
            />
          </div>

          {/* Packet Loss */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-editor-muted">Packet Loss</span>
              <span className="text-xs text-editor-accent font-mono">{networkSim.packetLossPercent}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              step="1"
              value={networkSim.packetLossPercent}
              onChange={(e) => setPacketLoss(parseInt(e.target.value, 10))}
              className="ghost-slider"
              disabled={!networkSim.enabled}
            />
          </div>

          {/* Throttle */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-editor-muted">Throttle</span>
              <span className="text-xs text-editor-accent font-mono">
                {networkSim.throttleKbps > 0 ? `${networkSim.throttleKbps} kbps` : 'None'}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1024"
              step="32"
              value={networkSim.throttleKbps}
              onChange={(e) => setThrottle(parseInt(e.target.value, 10))}
              className="ghost-slider"
              disabled={!networkSim.enabled}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
