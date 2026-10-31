import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Login from '../pages/Login.jsx';

const AuthContext = createContext({ user: null, signOut: () => {} });

// Renders the app only for a signed-in session. The real protection is on the server
// (every /api route requires a session); this gate just shows the right screen.
export default function AuthGate({ children }) {
  const [state, setState] = useState({ status: 'checking', user: null });

  useEffect(() => {
    api('/auth/me')
      .then((user) => setState({ status: 'signed-in', user }))
      .catch(() => setState({ status: 'signed-out', user: null }));

    const onRequired = () => setState({ status: 'signed-out', user: null });
    window.addEventListener('auth:required', onRequired);
    return () => window.removeEventListener('auth:required', onRequired);
  }, []);

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setState({ status: 'signed-out', user: null });
  }, []);

  if (state.status === 'checking') return <div className="min-h-full bg-canvas" aria-busy="true" />;
  if (state.status === 'signed-out') return <Login onSignedIn={(user) => setState({ status: 'signed-in', user })} />;

  return <AuthContext.Provider value={{ user: state.user, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
