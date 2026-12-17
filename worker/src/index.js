// Cloudflare Worker API for Garn & Skyar (Auth + D1 Highscore Leaderboard)

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

async function getHmacKey(secret) {
  const keyData = new TextEncoder().encode(secret || 'garn-och-skyar-family-key-2026');
  return crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function signToken(username, secret) {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify({ u: username, iat: Date.now() }))));
  const key = await getHmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(sig)}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [payload, sigHex] = token.split('.');
  if (!payload || !sigHex) return null;
  const key = await getHmacKey(secret);
  const expectedSig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  if (toHex(expectedSig) !== sigHex) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(escape(atob(payload))));
    return parsed.u || null;
  } catch {
    return null;
  }
}

function formatPlayer(row) {
  let levels = {};
  try {
    levels = JSON.parse(row.levels_json || '{}');
  } catch {
    levels = {};
  }
  return {
    username: row.username,
    bestDistance: Number(row.best_distance) || 0,
    coins: Number(row.coins) || 0,
    missionIndex: Number(row.mission_index) || 0,
    levels,
  };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname;
    const secret = env.AUTH_SECRET;
    if (!secret) {
      return json({ error: 'Serverkonfiguration saknas (AUTH_SECRET).' }, 500);
    }

    try {
      // GET /api/leaderboard — public Top 15 scores for the start page
      if (path === '/api/leaderboard' && request.method === 'GET') {
        const { results } = await env.DB.prepare(
          'SELECT username, best_distance, updated_at FROM players ORDER BY best_distance DESC, updated_at ASC LIMIT 15'
        ).all();

        return json({
          leaderboard: (results || []).map((r) => ({
            username: r.username,
            bestDistance: Number(r.best_distance) || 0,
            updatedAt: r.updated_at,
          })),
        });
      }

      // POST /api/register — create new user with username & password
      if (path === '/api/register' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const username = String(body.username || '').trim();
        const password = String(body.password || '');

        if (!/^[a-zA-Z0-9åäöÅÄÖ_-]{2,20}$/.test(username)) {
          return json({ error: 'Användarnamnet måste vara 2–20 tecken (bokstäver, siffror, _ eller -).' }, 400);
        }
        if (password.length < 3) {
          return json({ error: 'Lösenordet måste vara minst 3 tecken.' }, 400);
        }

        const lower = username.toLowerCase();
        const existing = await env.DB.prepare('SELECT username FROM players WHERE username_lower = ?')
          .bind(lower)
          .first();

        if (existing) {
          return json({ error: 'Användarnamnet är redan taget! Välj ett annat eller logga in.' }, 409);
        }

        const saltBytes = new Uint8Array(12);
        crypto.getRandomValues(saltBytes);
        const salt = toHex(saltBytes);
        const passwordHash = await hashPassword(password, salt);
        const now = new Date().toISOString();

        // Allow importing current local progress if provided
        const initBest = Math.max(0, Math.floor(Number(body.bestDistance) || 0));
        const initCoins = Math.max(0, Math.floor(Number(body.coins) || 0));
        const initMission = Math.max(0, Math.floor(Number(body.missionIndex) || 0));
        const initLevels = JSON.stringify(body.levels || {});

        await env.DB.prepare(
          `INSERT INTO players (username, username_lower, password_hash, salt, best_distance, coins, mission_index, levels_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(username, lower, passwordHash, salt, initBest, initCoins, initMission, initLevels, now)
          .run();

        const token = await signToken(username, secret);
        return json({
          token,
          player: {
            username,
            bestDistance: initBest,
            coins: initCoins,
            missionIndex: initMission,
            levels: body.levels || {},
          },
        });
      }

      // POST /api/login — verify username & password
      if (path === '/api/login' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const username = String(body.username || '').trim();
        const password = String(body.password || '');
        const lower = username.toLowerCase();

        const row = await env.DB.prepare('SELECT * FROM players WHERE username_lower = ?')
          .bind(lower)
          .first();

        if (!row) {
          return json({ error: 'Fel användarnamn eller lösenord.' }, 401);
        }

        const checkHash = await hashPassword(password, row.salt);
        if (checkHash !== row.password_hash) {
          return json({ error: 'Fel användarnamn eller lösenord.' }, 401);
        }

        const token = await signToken(row.username, secret);
        return json({
          token,
          player: formatPlayer(row),
        });
      }

      // POST /api/start-run — record run start & reset heartbeat counters
      if (path === '/api/start-run' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        const username = await verifyToken(token, secret);
        if (!username) {
          return json({ error: 'Ogiltig eller utgången session.' }, 401);
        }
        const now = new Date().toISOString();
        await env.DB.prepare(
          'UPDATE players SET run_started_at = ?, hb_distance = 0, hb_coins = 0, hb_at = ? WHERE username_lower = ?'
        )
          .bind(now, now, username.toLowerCase())
          .run();
        return json({ ok: true });
      }

      // POST /api/heartbeat — background check every ~8s during flight
      if (path === '/api/heartbeat' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        const username = await verifyToken(token, secret);
        if (!username) {
          return json({ error: 'Ogiltig eller utgången session.' }, 401);
        }
        const body = await request.json().catch(() => ({}));
        const dist = Math.max(0, Math.floor(Number(body.distance) || 0));
        const runCoins = Math.max(0, Math.floor(Number(body.coins) || 0));

        const existing = await env.DB.prepare('SELECT * FROM players WHERE username_lower = ?')
          .bind(username.toLowerCase())
          .first();
        if (!existing || !existing.run_started_at) {
          return json({ error: 'Ingen aktiv runda.' }, 400);
        }

        const hbMs = existing.hb_at ? Date.parse(existing.hb_at) : Date.parse(existing.run_started_at);
        const dtSec = Math.max(0, (Date.now() - hbMs) / 1000);
        const effectiveDt = Math.min(20, dtSec);

        if (dist < existing.hb_distance || dist - existing.hb_distance > effectiveDt * 42 + 45) {
          return json({ error: 'Misstänkt sträckeökning.' }, 400);
        }
        if (runCoins < existing.hb_coins || runCoins - existing.hb_coins > effectiveDt * 20 + 220) {
          return json({ error: 'Misstänkt myntökning.' }, 400);
        }

        const now = new Date().toISOString();
        await env.DB.prepare('UPDATE players SET hb_distance = ?, hb_coins = ?, hb_at = ? WHERE username_lower = ?')
          .bind(dist, runCoins, now, username.toLowerCase())
          .run();
        return json({ ok: true });
      }

      // POST /api/sync — save player's highscore, coins & upgrades
      if (path === '/api/sync' && request.method === 'POST') {
        const auth = request.headers.get('Authorization') || '';
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
        const username = await verifyToken(token, secret);
        if (!username) {
          return json({ error: 'Ogiltig eller utgången session. Logga in igen.' }, 401);
        }

        const body = await request.json().catch(() => ({}));
        const newBest = Math.max(0, Math.floor(Number(body.bestDistance) || 0));
        const newCoins = Math.max(0, Math.floor(Number(body.coins) || 0));
        const newMission = Math.max(0, Math.floor(Number(body.missionIndex) || 0));
        const newLevels = JSON.stringify(body.levels || {});
        const clearRun = Boolean(body.endRun);
        const now = new Date().toISOString();

        const existing = await env.DB.prepare('SELECT * FROM players WHERE username_lower = ?')
          .bind(username.toLowerCase())
          .first();
        if (!existing) {
          return json({ error: 'Spelaren hittades inte.' }, 404);
        }

        let validatedBest = existing.best_distance;
        const hbMs = existing.hb_at ? Date.parse(existing.hb_at) : (existing.run_started_at ? Date.parse(existing.run_started_at) : 0);
        const sinceHbSec = hbMs ? Math.min(20, Math.max(0, (Date.now() - hbMs) / 1000)) : 0;

        if (newBest > existing.best_distance) {
          const maxAllowedDist = (existing.hb_distance || 0) + Math.floor(sinceHbSec * 42 + 45);
          if (!existing.run_started_at || newBest > maxAllowedDist) {
            return json({ error: 'Ogiltig sträcka i förhållande till senaste kontroll.' }, 400);
          }
          validatedBest = newBest;
        }

        // Prevent arbitrary coin injection (coins only increase at endRun, bounded by run + distance bonus)
        let validatedCoins = newCoins;
        if (newCoins > existing.coins) {
          const maxGain = clearRun ? (existing.hb_coins || 0) + Math.floor(newBest / 20) + 260 : 0;
          if (newCoins - existing.coins > maxGain) {
            validatedCoins = existing.coins + maxGain;
          }
        }

        await env.DB.prepare(
          `UPDATE players
           SET best_distance = ?,
               coins = ?,
               mission_index = ?,
               levels_json = ?,
               run_started_at = CASE WHEN ? = 1 THEN NULL ELSE run_started_at END,
               updated_at = ?
           WHERE username_lower = ?`
        )
          .bind(validatedBest, validatedCoins, newMission, newLevels, clearRun ? 1 : 0, now, username.toLowerCase())
          .run();

        const updated = await env.DB.prepare('SELECT * FROM players WHERE username_lower = ?')
          .bind(username.toLowerCase())
          .first();

        return json({ player: updated ? formatPlayer(updated) : null });
      }

      return json({ ok: true, service: 'garn-och-skyar-api' });
    } catch (err) {
      console.error(JSON.stringify({ event: 'api_error', path, message: err?.message || String(err) }));
      return json({ error: 'Serverfel vid databasanrop.' }, 500);
    }
  },
};
