// One-off check: is the leaderboard photo SQL (supabase/leaderboard.sql, Dec 23) in the database yet?
// Asks for the function by name with a made-up id. Prints only the HTTP status.
const env = (k) => (process.env[k] || '').trim();
const base = env('SUPABASE_URL').replace(/\/+$/, ''); const key = env('SUPABASE_SERVICE_KEY');
const headers = { apikey: key, 'Content-Type': 'application/json' };
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
const r = await fetch(`${base}/rest/v1/rpc/lb_photo`, { method: 'POST', headers, body: JSON.stringify({ uid: '00000000-0000-0000-0000-000000000000' }) });
const t = await r.text();
console.log(`DIAG lb_photo: HTTP ${r.status} ${r.status === 404 ? '(function not in the database: SQL not run)' : ''} ${/PGRST202|Could not find/.test(t) ? 'not found' : ''}`);
