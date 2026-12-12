import { useEffect, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export default function App() {
  const [health, setHealth] = useState('loading');
  const [email, setEmail] = useState('lead@workspace.local');
  const [password, setPassword] = useState('Parola123!');
  const [user, setUser] = useState(null);
  const [boardData, setBoardData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((r) => r.json())
      .then((d) => setHealth(d.status || 'ok'))
      .catch(() => setHealth('error'));
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Autentificare eșuată');
      setUser(data.user);

      const boardRes = await fetch(`${API_URL}/api/projects/1/board`, {
        headers: { Authorization: `Bearer ${data.token}` }
      });
      const boardJson = await boardRes.json();
      if (boardRes.ok) setBoardData(boardJson);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 900, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Spațiu Colaborativ de Proiect (M1 Skeleton)</h1>
      <p>Status API: <strong>{health}</strong></p>

      {!user ? (
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 340 }}>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parolă" />
          <button type="submit">Autentificare</button>
        </form>
      ) : (
        <div>
          <p>Autentificat ca: <strong>{user.name}</strong> (rol în proiect: <strong>{boardData?.myRole}</strong>)</p>
          {boardData?.board && (
            <section>
              <h2>{boardData.board.name}</h2>
              <p>Coloane: {boardData.board.columns?.map((c) => c.title).join(' | ')}</p>
              <p>Sarcini seed: {boardData.board.tasks?.length || 0}</p>
            </section>
          )}
        </div>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </main>
  );
}