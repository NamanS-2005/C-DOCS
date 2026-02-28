import React, { useState, useRef, useEffect, useCallback } from 'react';
import Vapi from '@vapi-ai/web';
import { useRAGChatStore, type ChatMessage } from '../store/editorStore';
import { useAuth } from '../context/AuthContext';

const API_URL = import.meta.env.VITE_API_URL || '';
const VAPI_PUBLIC_KEY = import.meta.env.VITE_VAPI_PUBLIC_KEY || 'e7d01218-a441-43f1-a00a-910fabf59166'; // Fallback to provided key if env missing

interface Props {
  docId: string;
  getDocumentText: () => string;
  onCitationClick?: (position: { from: number; to: number; paragraphIndex: number }) => void;
}

export function RAGChat({ docId, getDocumentText, onCitationClick }: Props) {
  const { token } = useAuth();
  const {
    messages,
    isLoading,
    isIngesting,
    lastIngestTime,
    addMessage,
    setLoading,
    setIngesting,
    setLastIngestTime,
    clearMessages,
  } = useRAGChatStore();

  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const ingestTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Voice Chat State ─────────────────────────────────────
  const [isCallActive, setIsCallActive] = useState(false);
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'active'>('idle');
  const vapiRef = useRef<Vapi | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Initialize Vapi once on mount
  useEffect(() => {
    try {
      const instance = new Vapi(VAPI_PUBLIC_KEY);

      instance.on('call-start', () => {
        console.log('[Vapi] Call started');
        setCallStatus('active');
        setIsCallActive(true);
        setVoiceError(null);
      });

      instance.on('call-end', () => {
        console.log('[Vapi] Call ended');
        setCallStatus('idle');
        setIsCallActive(false);
      });

      instance.on('error', (e: any) => {
        console.error('[Vapi] Error:', e);
        const msg = e?.error?.message || e?.message || String(e);
        setVoiceError(msg);
        setCallStatus('idle');
        setIsCallActive(false);
      });

      vapiRef.current = instance;
      console.log('[Vapi] Initialized with key:', VAPI_PUBLIC_KEY.slice(0, 8) + '...');
    } catch (err) {
      console.error('[Vapi] Init failed:', err);
      setVoiceError('Failed to initialize voice SDK');
    }

    return () => {
      vapiRef.current?.stop();
    };
  }, []);

  // Auto-scroll to bottom on new messages

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Debounced ingestion (2s after typing stops)
  const triggerIngest = useCallback(async () => {
    const text = getDocumentText();
    if (!text.trim() || !token) return;

    setIngesting(true);
    try {
      await fetch(`${API_URL}/api/ai/ingest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ docId, text }),
      });
      setLastIngestTime(Date.now());
    } catch (err) {
      console.error('[RAG] Ingest failed:', err);
    } finally {
      setIngesting(false);
    }
  }, [docId, getDocumentText, token, setIngesting, setLastIngestTime]);

  // Auto-ingest when chat opens (if stale)
  useEffect(() => {
    if (Date.now() - lastIngestTime > 30000) {
      triggerIngest();
    }
  }, []);

  const handleSend = async () => {
    const question = input.trim();
    if (!question || isLoading || !token) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: Date.now(),
    };
    addMessage(userMsg);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ docId, question }),
      });

      const data = await res.json();

      if (!res.ok) {
        addMessage({
          id: `msg-${Date.now()}-error`,
          role: 'assistant',
          content: `⚠️ ${data.error || 'Server error. Please try again.'}`,
          timestamp: Date.now(),
        });
        return;
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-assistant`,
        role: 'assistant',
        content: data.answer || 'No response.',
        sources: data.sources,
        timestamp: Date.now(),
      };
      addMessage(assistantMsg);
    } catch (err) {
      addMessage({
        id: `msg-${Date.now()}-error`,
        role: 'assistant',
        content: 'Failed to get response. Please try again.',
        timestamp: Date.now(),
      });
    } finally {
      setLoading(false);
    }
  };

  // ── Voice call toggle ────────────────────────────────────
  const handleToggleCall = useCallback(async () => {
    const vapi = vapiRef.current;
    if (!vapi) {
      setVoiceError('Voice SDK not initialized');
      return;
    }

    if (isCallActive) {
      vapi.stop();
      setCallStatus('idle');
      setIsCallActive(false);
      return;
    }

    setCallStatus('connecting');
    setVoiceError(null);

    const docText = getDocumentText().slice(0, 8000);
    const systemContent = `You are a helpful voice assistant for a collaborative document editor called C-Docs. You are discussing a document with the user. Answer questions based on the document content. Be concise and conversational.

You must respond in the same language the user speaks in. You natively support English, Hindi, and various other Indic languages. If the user speaks in Hindi or Hinglish, reply naturally in Hindi or Hinglish.

Here is the document content:

${docText}

Rules:
- Keep answers brief (2-4 sentences).
- Only answer based on the document content.
- Support English, Hindi, and Indian regional languages natively depending on what the user speaks.`;

    try {
      console.log('[Vapi] Starting call...');
      const call = await vapi.start({
        model: {
          provider: 'openai' as const,
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system' as const,
              content: systemContent,
            },
          ],
          maxTokens: 300,
          temperature: 0.7,
        },
        voice: {
          provider: 'azure' as const,
          voiceId: 'en-IN-NeerjaNeural',
        },
        firstMessage: 'Hi! I have read through your document. What would you like to discuss?',
        firstMessageMode: 'assistant-speaks-first' as const,
        maxDurationSeconds: 300,
      });
      console.log('[Vapi] Call initiated:', call);
    } catch (err: any) {
      console.error('[Vapi] Start failed:', err);
      const msg = err?.message || err?.error?.message || String(err);
      setVoiceError(`Failed to start: ${msg}`);
      setCallStatus('idle');
      setIsCallActive(false);
    }
  }, [isCallActive, getDocumentText]);

  return (
    <div className="flex flex-col h-full bg-editor-surface border-l border-editor-border relative">
      {/* Voice Status Overlay */}
      {callStatus === 'active' && (
        <div className="absolute top-14 left-4 right-4 z-10 bg-green-500/10 border border-green-500/20 backdrop-blur-md rounded-lg p-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-3 h-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
            </div>
            <div>
              <p className="text-xs font-bold text-green-400">Voice Active</p>
              <p className="text-[10px] text-green-500/70">Speak naturally...</p>
            </div>
          </div>
          <button
            onClick={handleToggleCall}
            className="text-xs bg-red-500/20 hover:bg-red-500/30 text-red-400 px-2 py-1 rounded transition-colors"
          >
            End Call
          </button>
        </div>
      )}

      {/* Voice Error Toast */}
      {voiceError && (
        <div className="absolute top-14 left-4 right-4 z-10 bg-red-500/10 border border-red-500/20 backdrop-blur-md rounded-lg p-3 flex items-center justify-between">
          <p className="text-xs text-red-400 flex-1 mr-2">{voiceError}</p>
          <button
            onClick={() => setVoiceError(null)}
            className="text-xs text-red-400 hover:text-red-300"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="px-4 py-3 border-b border-editor-border bg-editor-bg/50">

        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-editor-text">AI Chat</h3>
            <p className="text-xs text-editor-muted">Answers grounded in document content</p>
          </div>
          <div className="flex items-center gap-2">
            {isIngesting && (
              <span className="text-xs text-yellow-400 animate-pulse">Indexing...</span>
            )}
            <button
              onClick={triggerIngest}
              className="text-xs px-2 py-1 rounded bg-editor-bg text-editor-muted hover:text-editor-text"
              title="Re-index document"
            >
              Re-index
            </button>
            <button
              onClick={clearMessages}
              className="text-xs px-2 py-1 rounded bg-editor-bg text-editor-muted hover:text-editor-text"
              title="Clear chat"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <p className="text-editor-muted text-sm">Ask questions about your document</p>
            <p className="text-editor-muted/50 text-xs mt-1">AI will only answer based on document content</p>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 ${msg.role === 'user'
                ? 'bg-editor-accent text-white'
                : 'bg-editor-bg border border-editor-border text-editor-text'
                }`}
            >
              <p className="text-sm whitespace-pre-wrap">{msg.content}</p>

              {/* Citations */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-2 pt-2 border-t border-editor-border/50">
                  <p className="text-xs text-editor-muted mb-1">Sources:</p>
                  <div className="space-y-1">
                    {msg.sources.map((source, idx) => (
                      <button
                        key={source.chunkId}
                        onClick={() => onCitationClick?.(source.position)}
                        className="block w-full text-left text-xs p-1.5 rounded bg-editor-surface/50 hover:bg-editor-accent/10 text-editor-muted hover:text-editor-text transition-colors"
                      >
                        <span className="text-editor-accent font-mono">[{idx + 1}]</span>{' '}
                        {source.text.slice(0, 80)}...
                        <span className="text-editor-muted/50 ml-1">
                          ({(source.score * 100).toFixed(0)}%)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-editor-bg border border-editor-border rounded-lg px-3 py-2">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-editor-accent rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-editor-accent rounded-full animate-bounce [animation-delay:0.1s]" />
                <div className="w-2 h-2 bg-editor-accent rounded-full animate-bounce [animation-delay:0.2s]" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-editor-border">
        <div className="flex gap-2 relative">
          {/* Voice Button */}
          <button
            onClick={handleToggleCall}
            disabled={callStatus === 'connecting'}
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all shrink-0 ${isCallActive
              ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
              : callStatus === 'connecting'
                ? 'bg-editor-bg border border-yellow-500/50 text-yellow-400'
                : 'bg-editor-bg border border-editor-border text-editor-muted hover:text-editor-text hover:border-editor-accent/50'
              }`}
            title={isCallActive ? 'End Voice Chat' : callStatus === 'connecting' ? 'Connecting...' : 'Start Voice Chat'}
          >
            {callStatus === 'connecting' ? (
              <div className="w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
            ) : isCallActive ? (
              /* Stop icon */
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              /* Microphone icon */
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            )}
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="Ask about the document..."
            className="flex-1 text-sm bg-editor-bg border border-editor-border rounded-lg px-3 py-2 text-editor-text placeholder:text-editor-muted/50 focus:outline-none focus:border-editor-accent"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={isLoading || !input.trim()}
            className="px-3 py-2 rounded-lg bg-editor-accent text-white text-sm font-medium hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
