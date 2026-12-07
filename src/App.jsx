import { useCallback, useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import Auth from './pages/Auth';
import Chat from './pages/Chat';
import { api } from './services/api';
import './App.css';

export default function App() {
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);

  const handleLogout = useCallback(() => setUser(null), []);
  const handleSessionInvalid = useCallback((message) => {
    setAuthNotice(message);
    setUser(null);
  }, []);
  const handleUserUpdated = useCallback((updatedUser) => {
    setUser((currentUser) => {
      if (!currentUser) return updatedUser;
      const unchanged = ['id', 'username', 'email', 'avatar', 'bio', 'lastSeenAt', 'createdAt']
        .every((key) => updatedUser[key] === undefined || currentUser[key] === updatedUser[key]);
      return unchanged ? currentUser : { ...currentUser, ...updatedUser };
    });
  }, []);

  useEffect(() => {
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  if (checkingSession) {
    return (
      <main className="loading-screen">
        <span className="brand-mark" aria-hidden="true">
          <MessageCircle size={22} fill="currentColor" />
        </span>
        <span>TP - CHAT se prépare…</span>
      </main>
    );
  }

  return user
    ? <Chat
      user={user}
      onLogout={handleLogout}
      onSessionInvalid={handleSessionInvalid}
      onUserUpdated={handleUserUpdated}
    />
    : <Auth onAuthenticated={(authenticatedUser) => {
      setAuthNotice('');
      setUser(authenticatedUser);
    }} notice={authNotice} />;
}
