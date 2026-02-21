import { create } from 'zustand';

// ── RAG Chat State ───────────────────────────────────────
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: {
    chunkId: string;
    text: string;
    position: { from: number; to: number; paragraphIndex: number };
    score: number;
  }[];
  timestamp: number;
}

interface RAGChatState {
  messages: ChatMessage[];
  isLoading: boolean;
  isIngesting: boolean;
  lastIngestTime: number;
  addMessage: (msg: ChatMessage) => void;
  setLoading: (loading: boolean) => void;
  setIngesting: (ingesting: boolean) => void;
  setLastIngestTime: (time: number) => void;
  clearMessages: () => void;
}

export const useRAGChatStore = create<RAGChatState>((set) => ({
  messages: [],
  isLoading: false,
  isIngesting: false,
  lastIngestTime: 0,
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setLoading: (loading) => set({ isLoading: loading }),
  setIngesting: (ingesting) => set({ isIngesting: ingesting }),
  setLastIngestTime: (time) => set({ lastIngestTime: time }),
  clearMessages: () => set({ messages: [] }),
}));

// ── Audio Overview State ─────────────────────────────────
export interface AudioDialogue {
  speaker: 'Alex' | 'Sam';
  text: string;
}

interface AudioState {
  dialogue: AudioDialogue[];
  script: string;
  audioUrl: string | null;
  isGenerating: boolean;
  mode: 'full' | 'standup';
  setDialogue: (dialogue: AudioDialogue[]) => void;
  setScript: (script: string) => void;
  setAudioUrl: (url: string | null) => void;
  setGenerating: (generating: boolean) => void;
  setMode: (mode: 'full' | 'standup') => void;
  reset: () => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  dialogue: [],
  script: '',
  audioUrl: null,
  isGenerating: false,
  mode: 'full',
  setDialogue: (dialogue) => set({ dialogue }),
  setScript: (script) => set({ script }),
  setAudioUrl: (url) => set({ audioUrl: url }),
  setGenerating: (generating) => set({ isGenerating: generating }),
  setMode: (mode) => set({ mode }),
  reset: () => set({ dialogue: [], script: '', audioUrl: null, isGenerating: false }),
}));

// ── Source Graph State ───────────────────────────────────
export interface GraphNode {
  id: string;
  name: string;
  type: 'current' | 'linked' | 'external';
  url?: string;
}

export interface GraphLink {
  source: string;
  target: string;
}

interface SourceGraphState {
  nodes: GraphNode[];
  links: GraphLink[];
  setGraph: (nodes: GraphNode[], links: GraphLink[]) => void;
  addNode: (node: GraphNode) => void;
  addLink: (link: GraphLink) => void;
}

export const useSourceGraphStore = create<SourceGraphState>((set) => ({
  nodes: [],
  links: [],
  setGraph: (nodes, links) => set({ nodes, links }),
  addNode: (node) => set((s) => ({
    nodes: s.nodes.some((n) => n.id === node.id) ? s.nodes : [...s.nodes, node],
  })),
  addLink: (link) => set((s) => ({ links: [...s.links, link] })),
}));

// ── Editor Panel State ───────────────────────────────────
interface EditorPanelState {
  showChat: boolean;
  showAudio: boolean;
  showSourceGraph: boolean;
  toggleChat: () => void;
  toggleAudio: () => void;
  toggleSourceGraph: () => void;
}

export const useEditorPanelStore = create<EditorPanelState>((set) => ({
  showChat: false,
  showAudio: false,
  showSourceGraph: false,
  toggleChat: () => set((s) => ({ showChat: !s.showChat, showAudio: false, showSourceGraph: false })),
  toggleAudio: () => set((s) => ({ showAudio: !s.showAudio, showChat: false, showSourceGraph: false })),
  toggleSourceGraph: () => set((s) => ({ showSourceGraph: !s.showSourceGraph, showChat: false, showAudio: false })),
}));
