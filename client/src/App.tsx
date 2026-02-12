import { Routes, Route, Navigate } from 'react-router-dom';
import { DocumentLanding } from './pages/DocumentLanding';
import { EditorPage } from './pages/EditorPage';
import { UserProvider } from './context/UserContext';
import { NetworkProvider } from './context/NetworkContext';

export default function App() {
  return (
    <UserProvider>
      <NetworkProvider>
        <Routes>
          <Route path="/" element={<DocumentLanding />} />
          <Route path="/doc/:docName" element={<EditorPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </NetworkProvider>
    </UserProvider>
  );
}
