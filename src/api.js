// Cloudflare Worker API client for auth, cloud save sync & Top Score leaderboard

const API_BASE = 'https://garn-och-skyar-api.johan-oestberg.workers.dev';
const AUTH_KEY = 'garn_och_skyar_auth_v1';

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && parsed.username) return parsed;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function setAuthSession(session) {
  try {
    if (session) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function fetchLeaderboard() {
  const res = await fetch(`${API_BASE}/api/leaderboard`);
  if (!res.ok) throw new Error('Kunde inte hämta topplistan.');
  const data = await res.json();
  return data.leaderboard || [];
}

export async function registerAccount(username, password, initialSave) {
  const res = await fetch(`${API_BASE}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username,
      password,
      bestDistance: initialSave?.bestDistance || 0,
      coins: initialSave?.coins || 0,
      missionIndex: initialSave?.missionIndex || 0,
      levels: initialSave?.levels || {},
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Registrering misslyckades.');
  setAuthSession({ token: data.token, username: data.player.username });
  return data.player;
}

export async function loginAccount(username, password) {
  const res = await fetch(`${API_BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Inloggning misslyckades.');
  setAuthSession({ token: data.token, username: data.player.username });
  return data.player;
}

export async function notifyRunStart() {
  const session = getAuthSession();
  if (!session) return;
  try {
    await fetch(`${API_BASE}/api/start-run`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.token}` },
    });
  } catch {
    // Ignore network errors
  }
}

export async function sendHeartbeat(distance, coins) {
  const session = getAuthSession();
  if (!session) return;
  try {
    await fetch(`${API_BASE}/api/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`,
      },
      body: JSON.stringify({
        distance: Math.floor(distance),
        coins: Math.floor(coins),
      }),
    });
  } catch {
    // Ignore network errors
  }
}

export async function syncProgress(save, endRun = false) {
  const session = getAuthSession();
  if (!session) return null;

  const res = await fetch(`${API_BASE}/api/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.token}`,
    },
    body: JSON.stringify({
      bestDistance: save.bestDistance || 0,
      coins: save.coins || 0,
      missionIndex: save.missionIndex || 0,
      levels: save.levels || {},
      endRun,
    }),
  });
  if (res.status === 401) {
    setAuthSession(null);
    return null;
  }
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  return data.player || null;
}
