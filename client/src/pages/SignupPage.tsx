import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { GoogleSignInButton } from '../components/Auth/GoogleSignInButton';
import { FileText, Mail, Lock, User, ArrowRight, AlertCircle } from 'lucide-react';

export function SignupPage() {
  const navigate = useNavigate();
  const { signup, googleLogin } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      await signup(email, password, name);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-editor-bg flex items-center justify-center px-4">
      {/* Background glow */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-96 h-96 bg-pink-600/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-editor-accent to-pink-600 flex items-center justify-center shadow-lg shadow-editor-accent/25">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <span className="text-2xl font-bold text-editor-text tracking-tight">C-Docs</span>
          </Link>
          <p className="text-editor-muted">Create your account to get started.</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-editor-surface border border-editor-border rounded-2xl p-8 shadow-2xl">
          {error && (
            <div className="flex items-center gap-2 mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-editor-text mb-2">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-editor-muted" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                  className="w-full bg-editor-bg border border-editor-border rounded-lg pl-10 pr-4 py-3 text-editor-text placeholder-editor-muted focus:outline-none focus:border-editor-accent transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-editor-text mb-2">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-editor-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full bg-editor-bg border border-editor-border rounded-lg pl-10 pr-4 py-3 text-editor-text placeholder-editor-muted focus:outline-none focus:border-editor-accent transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-editor-text mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-editor-muted" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  className="w-full bg-editor-bg border border-editor-border rounded-lg pl-10 pr-4 py-3 text-editor-text placeholder-editor-muted focus:outline-none focus:border-editor-accent transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-editor-text mb-2">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-editor-muted" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                  className="w-full bg-editor-bg border border-editor-border rounded-lg pl-10 pr-4 py-3 text-editor-text placeholder-editor-muted focus:outline-none focus:border-editor-accent transition-colors"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-8 flex items-center justify-center gap-2 bg-editor-accent hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3 rounded-lg font-semibold transition-colors shadow-lg shadow-editor-accent/25"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                Create account
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Google OAuth */}
          <GoogleSignInButton
            text="signup_with"
            onCredential={async (credential) => {
              setError('');
              setLoading(true);
              try {
                await googleLogin(credential);
                navigate('/dashboard');
              } catch (err: any) {
                setError(err.message || 'Google sign-up failed');
              } finally {
                setLoading(false);
              }
            }}
          />
        </form>

        <p className="text-center mt-6 text-sm text-editor-muted">
          Already have an account?{' '}
          <Link to="/login" className="text-editor-accent hover:underline font-medium">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
