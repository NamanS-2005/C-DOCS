import React, { useEffect, useCallback, useRef, useMemo, useState } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { useSourceGraphStore, type GraphNode, type GraphLink } from '../../store/editorStore';
import { useAuth } from '../../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || '';

interface Props {
  docId: string;
  linkedDocs?: { id: string; name: string }[];
  onNodeDrop?: (node: GraphNode) => void;
}

const EMPTY_LINKED: { id: string; name: string }[] = [];

export function SourceGraph({ docId, linkedDocs = EMPTY_LINKED, onNodeDrop }: Props) {
  const { token } = useAuth();
  const { nodes, links, setGraph } = useSourceGraphStore();
  const graphRef = useRef<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const hasFetched = useRef(false);

  // Fetch user's documents + RAG chunk data and build the graph
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    let cancelled = false;

    async function buildGraph() {
      setIsLoading(true);
      const graphNodes: GraphNode[] = [
        { id: docId, name: docId, type: 'current' },
      ];
      const graphLinks: GraphLink[] = [];

      // 1) Add explicitly linked docs
      for (const linked of linkedDocs) {
        graphNodes.push({ id: linked.id, name: linked.name, type: 'linked' });
        graphLinks.push({ source: docId, target: linked.id });
      }

      // 2) Fetch user's other documents from the API
      if (token) {
        try {
          const res = await fetch(`${API_URL}/api/documents`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const docs: { name: string; title?: string }[] = await res.json();
            for (const doc of docs) {
              if (doc.name === docId) continue;
              const exists = graphNodes.find((n) => n.id === doc.name);
              if (!exists) {
                graphNodes.push({
                  id: doc.name,
                  name: doc.title || doc.name,
                  type: 'linked',
                });
                graphLinks.push({ source: docId, target: doc.name });
              }
            }
          }
        } catch {
          // Silently fail — graph degrades gracefully
        }

        // 3) Fetch RAG chunks to show as "source" sub-nodes
        try {
          const res = await fetch(`${API_URL}/api/ai/audio-summaries/${docId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const summaries: { _id: string; mode: string; createdAt: string }[] = await res.json();
            for (const s of summaries.slice(0, 5)) {
              const nodeId = `audio-${s._id}`;
              graphNodes.push({
                id: nodeId,
                name: `Audio (${s.mode})`,
                type: 'external',
              });
              graphLinks.push({ source: docId, target: nodeId });
            }
          }
        } catch {
          // Silently fail
        }
      }

      if (!cancelled) {
        setGraph(graphNodes, graphLinks);
        setIsLoading(false);
      }
    }

    buildGraph();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, token]);

  // Color nodes by type
  const nodeColor = useCallback((node: any) => {
    switch (node.type) {
      case 'current': return '#e94560';
      case 'linked': return '#4ECDC4';
      case 'external': return '#FFEAA7';
      default: return '#8b8b9e';
    }
  }, []);

  // Label
  const nodeLabel = useCallback((node: any) => {
    return node.name;
  }, []);

  // Handle node click — trigger summary fetch + insert
  const handleNodeClick = useCallback(
    (node: any) => {
      if (node.id === docId) return;
      onNodeDrop?.(node as GraphNode);
    },
    [docId, onNodeDrop]
  );

  // Canvas paint for nodes
  const paintNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const size = node.type === 'current' ? 8 : 5;
      const label = node.name;
      const fontSize = 12 / globalScale;

      // Node circle
      ctx.beginPath();
      ctx.arc(node.x, node.y, size, 0, 2 * Math.PI, false);
      ctx.fillStyle = nodeColor(node);
      ctx.fill();

      if (node.type === 'current') {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2 / globalScale;
        ctx.stroke();
      }

      // Label
      ctx.font = `${fontSize}px Sans-Serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#eaeaea';
      ctx.fillText(label, node.x, node.y + size + 2);
    },
    [nodeColor]
  );

  const graphData = useMemo(
    () => ({
      nodes: nodes.map((n) => ({ ...n })),
      links: links.map((l) => ({ ...l })),
    }),
    [nodes, links]
  );

  return (
    <div className="flex flex-col h-full bg-editor-surface border-l border-editor-border">
      {/* Header */}
      <div className="px-4 py-3 border-b border-editor-border bg-editor-bg/50">
        <h3 className="text-sm font-bold text-editor-text">Source Graph</h3>
        <p className="text-xs text-editor-muted">Document connections & linked sources</p>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 flex items-center gap-4 border-b border-editor-border text-xs">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-[#e94560]" />
          <span className="text-editor-muted">Current</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-[#4ECDC4]" />
          <span className="text-editor-muted">Linked</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-[#FFEAA7]" />
          <span className="text-editor-muted">External</span>
        </div>
      </div>

      {/* Graph */}
      <div className="flex-1 relative">
        {nodes.length > 0 ? (
          <ForceGraph2D
            ref={graphRef}
            graphData={graphData}
            nodeCanvasObject={paintNode}
            nodePointerAreaPaint={(node: any, color: string, ctx: CanvasRenderingContext2D) => {
              const size = node.type === 'current' ? 8 : 5;
              ctx.beginPath();
              ctx.arc(node.x, node.y, size + 4, 0, 2 * Math.PI, false);
              ctx.fillStyle = color;
              ctx.fill();
            }}
            onNodeClick={handleNodeClick}
            linkColor={() => '#0f3460'}
            linkWidth={1.5}
            backgroundColor="#1a1a2e"
            width={320}
            height={400}
            cooldownTicks={50}
            d3VelocityDecay={0.3}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            {isLoading ? (
              <div className="text-center">
                <div className="w-6 h-6 border-2 border-editor-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p className="text-editor-muted text-xs">Loading graph...</p>
              </div>
            ) : (
              <p className="text-editor-muted text-sm">No linked documents yet</p>
            )}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3 border-t border-editor-border bg-editor-bg/50">
        <p className="text-xs text-editor-muted">
          Click a linked node to insert its summary as a quote block
        </p>
      </div>
    </div>
  );
}
