import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface NetworkConfig {
  enabled: boolean;
  latencyMs: number;
  packetLossPercent: number;
  throttleKbps: number;
}

interface NetworkContextType {
  networkSim: NetworkConfig;
  setNetworkSim: (config: NetworkConfig) => void;
  isOnline: boolean;
  setIsOnline: (online: boolean) => void;
  simulateLatency: <T>(fn: () => Promise<T>) => Promise<T>;
  shouldDropPacket: () => boolean;
}

const defaultConfig: NetworkConfig = {
  enabled: false,
  latencyMs: 0,
  packetLossPercent: 0,
  throttleKbps: 0,
};

const NetworkContext = createContext<NetworkContextType | null>(null);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [networkSim, setNetworkSim] = useState<NetworkConfig>(defaultConfig);
  const [isOnline, setIsOnline] = useState(true);

  const simulateLatency = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      if (networkSim.enabled && networkSim.latencyMs > 0) {
        await new Promise((r) => setTimeout(r, networkSim.latencyMs));
      }
      return fn();
    },
    [networkSim]
  );

  const shouldDropPacket = useCallback((): boolean => {
    if (!networkSim.enabled) return false;
    return Math.random() * 100 < networkSim.packetLossPercent;
  }, [networkSim]);

  return (
    <NetworkContext.Provider
      value={{ networkSim, setNetworkSim, isOnline, setIsOnline, simulateLatency, shouldDropPacket }}
    >
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextType {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error('useNetwork must be used within NetworkProvider');
  return ctx;
}
