import { Routes, Route, Navigate } from 'react-router-dom';
import { DocumentLanding } from './pages/DocumentLanding';
import { EditorPage } from './pages/EditorPage';
import { HeroPage } from './pages/HeroPage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { InvitePage } from './pages/InvitePage';
import { UserProvider } from './context/UserContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NetworkProvider } from './context/NetworkContext';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-editor-bg flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-editor-accent border-t-transparent rounded-full" />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-editor-bg flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-editor-accent border-t-transparent rounded-full" />
      </div>
    );
  }
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <UserProvider>
        <NetworkProvider>
          <Routes>
            {/* Public */}
            <Route path="/" element={<HeroPage />} />
            <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
            <Route path="/signup" element={<GuestRoute><SignupPage /></GuestRoute>} />

            {/* Protected */}
            <Route path="/dashboard" element={<ProtectedRoute><DocumentLanding /></ProtectedRoute>} />
            <Route path="/doc/:docName" element={<ProtectedRoute><EditorPage /></ProtectedRoute>} />
            <Route path="/invite/:code" element={<InvitePage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </NetworkProvider>
      </UserProvider>
    </AuthProvider>
  );
}
