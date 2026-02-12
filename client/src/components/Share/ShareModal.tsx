import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { X, Link2, Copy, Check, Users, Loader2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface ShareModalProps {
  docName: string;
  onClose: () => void;
}

export function ShareModal({ docName, onClose }: ShareModalProps) {
  const { token } = useAuth();
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  async function generateLink() {
    setGenerating(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/documents/${docName}/invite`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to generate link');
        return;
      }
      const data = await res.json();
      const fullLink = `${window.location.origin}${data.link}`;
      setInviteLink(fullLink);
    } catch {
      setError('Failed to generate invite link');
    } finally {
      setGenerating(false);
    }
  }

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = inviteLink;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-lg mx-4 bg-editor-surface border border-editor-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-editor-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-editor-accent/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-editor-accent" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Share Document</h2>
              <p className="text-xs text-editor-muted">Invite others to collaborate</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-editor-muted hover:text-white hover:bg-editor-bg rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Generate invite link */}
          <div>
            <h3 className="text-sm font-medium text-editor-text mb-3">Invite Link</h3>
            {!inviteLink ? (
              <button
                onClick={generateLink}
                disabled={generating}
                className="w-full flex items-center justify-center gap-2 bg-editor-accent hover:bg-red-600 disabled:opacity-50 text-white py-3 rounded-lg font-medium transition-colors"
              >
                {generating ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    Generate Invite Link
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={inviteLink}
                    className="flex-1 bg-editor-bg border border-editor-border rounded-lg px-4 py-3 text-sm text-white font-mono focus:outline-none"
                  />
                  <button
                    onClick={copyToClipboard}
                    className={`shrink-0 flex items-center gap-1.5 px-4 py-3 rounded-lg font-medium text-sm transition-all ${
                      copied
                        ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                        : 'bg-editor-accent hover:bg-red-600 text-white'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-editor-muted">
                  This link expires in 7 days. Anyone with this link can join as a collaborator.
                </p>
                <button
                  onClick={generateLink}
                  className="text-xs text-editor-accent hover:underline"
                >
                  Generate a new link
                </button>
              </div>
            )}
          </div>

          {/* Direct doc link */}
          <div>
            <h3 className="text-sm font-medium text-editor-text mb-3">Direct Document Link</h3>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={`${window.location.origin}/doc/${docName}`}
                className="flex-1 bg-editor-bg border border-editor-border rounded-lg px-4 py-3 text-sm text-editor-muted font-mono focus:outline-none"
              />
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(`${window.location.origin}/doc/${docName}`);
                }}
                className="shrink-0 p-3 bg-editor-bg border border-editor-border hover:border-editor-accent rounded-lg text-editor-muted hover:text-editor-accent transition-colors"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-editor-muted mt-2">
              Only users who have accepted an invite can access this document.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
