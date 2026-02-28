import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FileText, UserPlus, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || '';

interface InviteInfo {
  code: string;
  documentName: string;
  documentTitle: string;
  createdByName: string;
  expiresAt: string;
}

export function InvitePage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { token, isAuthenticated } = useAuth();
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [error, setError] = useState('');
  const [accepting, setAccepting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      // Save invite code and redirect to login
      sessionStorage.setItem('pendingInvite', code || '');
      navigate('/login');
      return;
    }
    fetchInvite();
  }, [code, isAuthenticated]);

  async function fetchInvite() {
    try {
      const res = await fetch(`${API_URL}/api/invite/${code}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Invite not found');
        return;
      }
      setInvite(await res.json());
    } catch {
      setError('Failed to load invite');
    }
  }

  async function acceptInvite() {
    setAccepting(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/invite/${code}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to accept invite');
        return;
      }
      const data = await res.json();
      setAccepted(true);
      setTimeout(() => navigate(`/doc/${data.documentName}`), 1500);
    } catch {
      setError('Failed to accept invite');
    } finally {
      setAccepting(false);
    }
  }

  return (
    <div className="min-h-screen bg-editor-bg flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-editor-accent to-pink-600 flex items-center justify-center shadow-xl shadow-editor-accent/25 mx-auto mb-4">
            <UserPlus className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-editor-text">Document Invitation</h1>
        </div>

        <div className="bg-editor-surface border border-editor-border rounded-2xl p-8 shadow-2xl">
          {error && (
            <div className="flex items-center gap-2 mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {accepted && (
            <div className="flex items-center gap-2 mb-6 p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-green-400 text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Invite accepted! Redirecting to document...
            </div>
          )}

          {invite && !accepted && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-editor-bg rounded-lg border border-editor-border">
                <FileText className="w-8 h-8 text-editor-accent shrink-0" />
                <div>
                  <h3 className="font-semibold text-editor-text">{invite.documentTitle}</h3>
                  <p className="text-xs text-editor-muted mt-0.5">
                    Shared by {invite.createdByName}
                  </p>
                </div>
              </div>

              <p className="text-sm text-editor-muted text-center">
                You've been invited to collaborate on this document.
                Click below to accept and start editing.
              </p>

              <button
                onClick={acceptInvite}
                disabled={accepting}
                className="w-full flex items-center justify-center gap-2 bg-editor-accent hover:bg-red-600 disabled:opacity-50 text-white py-3 rounded-lg font-semibold transition-colors"
              >
                {accepting ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Accept Invitation
                  </>
                )}
              </button>
            </div>
          )}

          {!invite && !error && (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 text-editor-accent animate-spin" />
            </div>
          )}
        </div>

        <p className="text-center mt-6 text-sm text-editor-muted">
          <button onClick={() => navigate('/dashboard')} className="text-editor-accent hover:underline">
            Go to dashboard
          </button>
        </p>
      </div>
    </div>
  );
}
