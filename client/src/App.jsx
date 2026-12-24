import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const WS_URL = API_URL.replace(/^http/, 'ws');
const STATUSES = ['BACKLOG', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];

export default function App() {
  const [health, setHealth] = useState('loading');
  const [email, setEmail] = useState('lead@workspace.local');
  const [password, setPassword] = useState('Parola123!');
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  });

  const [projectId, setProjectId] = useState(1);
  const [boardData, setBoardData] = useState(null);
  const [tasksPage, setTasksPage] = useState({ items: [], pagination: { page: 1, pageSize: 10, totalItems: 0, totalPages: 1 } });

  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    q: '',
    sortBy: 'id',
    sortDir: 'ASC',
    page: 1,
    pageSize: 8
  });

  const [newTask, setNewTask] = useState({ title: '', priority: 'MEDIUM', description: '' });
  const [selectedTask, setSelectedTask] = useState(null);
  const [details, setDetails] = useState({ history: [], comments: [] });
  const [commentText, setCommentText] = useState('');

  const [wsStatus, setWsStatus] = useState('disconnected');
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'error' | 'conflict' | 'info', text: string, taskId?: number }

  const reconnectTimerRef = useRef(null);
  const wsRef = useRef(null);

  const authHeaders = useMemo(
    () => (token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }),
    [token]
  );

  useEffect(() => {
    fetch(`${API_URL}/api/health`)
      .then((r) => r.json())
      .then((d) => setHealth(d.status || 'ok'))
      .catch(() => setHealth('error'));
  }, []);

  const loadBoardAndTasks = useCallback(
    async (activeToken = token, activeProjectId = projectId, activeFilters = filters) => {
      if (!activeToken) return;
      setLoading(true);
      try {
        const boardRes = await fetch(`${API_URL}/api/projects/${activeProjectId}/board`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        });
        const boardJson = await boardRes.json();
        if (!boardRes.ok) throw new Error(boardJson.message || 'Nu pot încărca panoul.');
        setBoardData(boardJson);

        const params = new URLSearchParams({
          page: String(activeFilters.page),
          pageSize: String(activeFilters.pageSize),
          sortBy: activeFilters.sortBy,
          sortDir: activeFilters.sortDir
        });
        if (activeFilters.status) params.set('status', activeFilters.status);
        if (activeFilters.priority) params.set('priority', activeFilters.priority);
        if (activeFilters.q.trim()) params.set('q', activeFilters.q.trim());

        const tasksRes = await fetch(`${API_URL}/api/boards/${boardJson.board.id}/tasks?${params.toString()}`, {
          headers: { Authorization: `Bearer ${activeToken}` }
        });
        const tasksJson = await tasksRes.json();
        if (!tasksRes.ok) throw new Error(tasksJson.message || 'Nu pot încărca sarcinile.');
        setTasksPage(tasksJson);
      } catch (err) {
        setBanner({ type: 'error', text: err.message });
      } finally {
        setLoading(false);
      }
    },
    [token, projectId, filters]
  );

  useEffect(() => {
    if (token && user) {
      loadBoardAndTasks(token, projectId, filters);
    }
  }, [token, user, projectId, filters, loadBoardAndTasks]);

  const loadTaskDetails = useCallback(
    async (taskId) => {
      if (!token || !taskId) return;
      const res = await fetch(`${API_URL}/api/tasks/${taskId}/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setDetails(data);
      }
    },
    [token]
  );

  // WebSocket RTM cu autorizare JWT, subscribe pe proiect și reconectare
  useEffect(() => {
    if (!token || !user || !boardData?.board?.projectId) return;

    let closedByCleanup = false;
    let attempt = 0;

    function connect() {
      if (closedByCleanup) return;
      setWsStatus(attempt > 0 ? 'reconnecting' : 'connecting');

      const socket = new WebSocket(`${WS_URL}/ws?token=${encodeURIComponent(token)}`);
      wsRef.current = socket;

      socket.onopen = () => {
        attempt = 0;
        setWsStatus('connected');
        socket.send(JSON.stringify({ type: 'SUBSCRIBE_PROJECT', projectId: boardData.board.projectId }));
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'TASK_CREATED' || msg.type === 'TASK_UPDATED') {
            loadBoardAndTasks(token, projectId, filters);
            if (selectedTask && msg.task?.id === selectedTask.id) {
              setSelectedTask(msg.task);
              loadTaskDetails(msg.task.id);
            }
          }
          if (msg.type === 'COMMENT_ADDED' && selectedTask && msg.taskId === selectedTask.id) {
            loadTaskDetails(selectedTask.id);
          }
        } catch {
          // ignoră mesajele non-JSON
        }
      };

      socket.onclose = () => {
        setWsStatus('disconnected');
        if (closedByCleanup) return;
        attempt += 1;
        const delay = Math.min(5000, 500 * 2 ** Math.min(attempt, 4));
        reconnectTimerRef.current = setTimeout(connect, delay);
      };
    }

    connect();

    return () => {
      closedByCleanup = true;
      clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [token, user, boardData?.board?.projectId, projectId, filters, selectedTask, loadBoardAndTasks, loadTaskDetails]);

  async function handleLogin(e) {
    e.preventDefault();
    setBanner(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Autentificare eșuată');

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      setBanner({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setBoardData(null);
    setSelectedTask(null);
    setBanner(null);
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    if (!boardData?.board?.id || !newTask.title.trim()) return;
    setBanner(null);
    const res = await fetch(`${API_URL}/api/boards/${boardData.board.id}/tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newTask)
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner({ type: 'error', text: data.message || 'Nu am putut crea sarcina.' });
      return;
    }
    setNewTask({ title: '', priority: 'MEDIUM', description: '' });
    loadBoardAndTasks();
  }

  async function handleTransition(task, nextStatus) {
    setBanner(null);
    const res = await fetch(`${API_URL}/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ status: nextStatus, version: task.version })
    });
    const data = await res.json();

    if (res.status === 409) {
      setBanner({
        type: 'conflict',
        text: data.message || 'Conflict de versiune (409). Reîncarcă sarcina.',
        taskId: task.id
      });
      return;
    }

    if (!res.ok) {
      setBanner({ type: 'error', text: data.message || `Eroare ${res.status}` });
      return;
    }

    if (selectedTask?.id === task.id) {
      setSelectedTask(data);
      loadTaskDetails(task.id);
    }
    loadBoardAndTasks();
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!selectedTask || !commentText.trim()) return;
    const res = await fetch(`${API_URL}/api/tasks/${selectedTask.id}/comments`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ body: commentText })
    });
    if (res.ok) {
      setCommentText('');
      loadTaskDetails(selectedTask.id);
    }
  }

  const columns = boardData?.board?.columns || [];

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 1160, margin: '1.5rem auto', padding: '0 1rem' }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
        <div>
          <h1 style={{ margin: 0 }}>Spațiu Colaborativ de Proiect</h1>
          <small>
            API: <strong>{health}</strong> · RTM: <strong>{wsStatus}</strong>
            {loading ? ' · Se încarcă...' : ''}
          </small>
        </div>
        {user && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>{user.name} ({boardData?.myRole || '-'})</span>
            <button onClick={handleLogout}>Deconectare</button>
          </div>
        )}
      </header>

      {banner && (
        <div
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 6,
            background: banner.type === 'conflict' ? '#fff4e5' : '#fdecea',
            border: `1px solid ${banner.type === 'conflict' ? '#d97706' : '#dc2626'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12
          }}
        >
          <span>{banner.text}</span>
          {banner.type === 'conflict' && (
            <button
              onClick={() => {
                setBanner(null);
                loadBoardAndTasks();
                if (banner.taskId) loadTaskDetails(banner.taskId);
              }}
            >
              Reîncarcă starea
            </button>
          )}
        </div>
      )}

      {!user ? (
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 340, marginTop: 20 }}>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Parolă" />
          <button type="submit" disabled={loading}>Autentificare</button>
        </form>
      ) : (
        <>
          <section style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16, alignItems: 'center' }}>
            <label>
              Proiect:{' '}
              <select value={projectId} onChange={(e) => setProjectId(Number(e.target.value))}>
                <option value={1}>Proiect #1</option>
              </select>
            </label>
            <input
              placeholder="Caută titlu..."
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value, page: 1 }))}
            />
            <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value, page: 1 }))}>
              <option value="">Toate stările</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value, page: 1 }))}>
              <option value="">Toate prioritățile</option>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
            </select>
            <select value={filters.sortBy} onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}>
              <option value="id">Sort: ID</option>
              <option value="priority">Sort: Prioritate</option>
              <option value="status">Sort: Status</option>
              <option value="dueDate">Sort: Deadline</option>
            </select>
            <select value={filters.sortDir} onChange={(e) => setFilters((f) => ({ ...f, sortDir: e.target.value }))}>
              <option value="ASC">ASC</option>
              <option value="DESC">DESC</option>
            </select>
          </section>

          <form onSubmit={handleCreateTask} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            <input
              placeholder="Titlu sarcină nouă"
              value={newTask.title}
              onChange={(e) => setNewTask((t) => ({ ...t, title: e.target.value }))}
              required
            />
            <select value={newTask.priority} onChange={(e) => setNewTask((t) => ({ ...t, priority: e.target.value }))}>
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
            </select>
            <button type="submit">+ Adaugă sarcină</button>
          </form>

          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 12,
              marginTop: 16
            }}
          >
            {columns.map((col) => {
              const colTasks = tasksPage.items.filter((t) => t.status === col.mappedStatus);
              return (
                <div key={col.id} style={{ border: '1px solid #d1d5db', borderRadius: 8, padding: 10, background: '#fafafa' }}>
                  <h3 style={{ marginTop: 0 }}>{col.title} ({colTasks.length})</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {colTasks.map((task) => (
                      <article
                        key={task.id}
                        style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6, padding: 8 }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ cursor: 'pointer' }} onClick={() => { setSelectedTask(task); loadTaskDetails(task.id); }}>
                            #{task.id} {task.title}
                          </strong>
                          <small>v{task.version}</small>
                        </div>
                        <small>{task.priority} · {task.status}</small>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                          {STATUSES.filter((s) => s !== task.status).map((nextS) => (
                            <button key={nextS} onClick={() => handleTransition(task, nextS)} style={{ fontSize: 11 }}>
                              → {nextS}
                            </button>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              );
            })}
          </section>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14 }}>
            <button
              disabled={tasksPage.pagination.page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            >
              Prev
            </button>
            <span>
              Pagina {tasksPage.pagination.page} / {Math.max(1, tasksPage.pagination.totalPages)} (total: {tasksPage.pagination.totalItems})
            </span>
            <button
              disabled={tasksPage.pagination.page >= tasksPage.pagination.totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            >
              Next
            </button>
          </div>

          {selectedTask && (
            <section style={{ marginTop: 20, borderTop: '2px solid #111827', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h3>Detalii #{selectedTask.id}: {selectedTask.title} (v{selectedTask.version})</h3>
                <button onClick={() => setSelectedTask(null)}>Închide</button>
              </div>
              <form onSubmit={handleAddComment} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Adaugă un comentariu..."
                  style={{ flex: 1 }}
                />
                <button type="submit">Trimite</button>
              </form>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                <div>
                  <h4>Comentarii</h4>
                  <ul>
                    {details.comments.map((c) => (
                      <li key={c.id}><strong>{c.author?.name || `#${c.authorId}`}:</strong> {c.body}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Istoric (TaskHistory)</h4>
                  <ul>
                    {details.history.map((h) => (
                      <li key={h.id}>{h.action} · {h.details} · v{h.fromVersion ?? '-'}→v{h.toVersion}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}