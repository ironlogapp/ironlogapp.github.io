// boot-guard.js: the app never stays on the opening logo (his user's report, Dec 22).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const code = readFileSync(new URL('../js/boot-guard.js', import.meta.url), 'utf8');

// A tiny page: #app holds the logo (.boot) until the app draws a screen.
function page({ sw = true, store = new Map(), now = 1_000_000 } = {}) {
  const timers = [];
  let reloads = 0;
  const made = [];
  const el = (tag) => {
    const kids = [];
    const node = { tag, kids, className: '', textContent: '', innerHTML: '', handlers: {},
      appendChild: (k) => { kids.push(k); made.push(k); },
      addEventListener: (t, f) => { node.handlers[t] = f; },
      querySelector: (sel) => kids.find((k) => sel === '.' + k.className.split(' ').pop() || k.className.split(' ').includes(sel.slice(1))) || null };
    return node;
  };
  const box = el('div'); box.className = 'boot';
  const app = { showingLogo: true, querySelector: (sel) => (sel === '.boot' && app.showingLogo ? box : null) };
  const sessionStorage = store === null ? undefined : {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const win = {
    document: { getElementById: (id) => (id === 'app' ? app : null), createElement: el },
    navigator: { serviceWorker: sw ? { controller: {} } : undefined },
    location: { reload: () => { reloads++; } },
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    get sessionStorage() { if (store === null) throw new Error('blocked'); return sessionStorage; }
  };
  const ctx = { window: win, Date: { now: () => now }, String, Number };
  vm.runInNewContext(code, ctx);
  return { win, app, box, timers, made, store, reloads: () => reloads, guard: win.IronLogBoot };
}

// Stuck from the phone's own copy: starts over once by itself.
{
  const p = page();
  assert.equal(p.guard.stuck('storage'), 'restart');
  assert.equal(p.reloads(), 1);
  assert.ok(p.store.has('ironlog-boot-retry'));
}

// Still stuck right after starting over: no second restart (no loop), a note and a button instead.
{
  const store = new Map([['ironlog-boot-retry', String(1_000_000 - 5000)]]);
  const p = page({ store });
  assert.equal(p.guard.stuck('storage'), 'note');
  assert.equal(p.reloads(), 0);
  const btn = p.box.kids.find((k) => k.className.includes('boot-retry'));
  assert.ok(btn, 'a button to open it again');
  assert.equal(btn.textContent, 'افتح من جديد');
  btn.handlers.click();
  assert.equal(p.reloads(), 1, 'the button starts the app over');
  // asking again doesn't add a second note
  p.guard.stuck('slow');
  assert.equal(p.box.kids.filter((k) => k.className === 'boot-help').length, 1);
}

// The last restart was long ago: it may start over again.
{
  const p = page({ store: new Map([['ironlog-boot-retry', String(1_000_000 - 120000)]]) });
  assert.equal(p.guard.stuck('storage'), 'restart');
}

// A screen is already showing (the app started): nothing happens.
{
  const p = page();
  p.app.showingLogo = false;
  assert.equal(p.guard.stuck('slow'), 'started');
  assert.equal(p.reloads(), 0);
}

// Once the app says it's up, the watch ends and the restart mark is cleared.
{
  const p = page({ store: new Map([['ironlog-boot-retry', '999999']]) });
  p.guard.up();
  assert.equal(p.store.has('ironlog-boot-retry'), false);
  assert.equal(p.guard.stuck('error'), 'started');
  assert.equal(p.reloads(), 0);
}

// The watch: 10 seconds when the files come from the phone's copy, 25 on a very first visit.
{
  assert.equal(page().timers[0].ms, 10000);
  assert.equal(page({ sw: false }).timers[0].ms, 25000);
}

// Very first visit, slow connection: no restart (it would only download everything again), just the note.
{
  const p = page({ sw: false });
  p.timers[0].f();
  assert.equal(p.reloads(), 0);
  assert.ok(p.box.kids.some((k) => k.className === 'boot-help'));
}

// Storage blocked entirely (sessionStorage throws): never restarts by itself, shows the note.
{
  const p = page({ store: null });
  assert.equal(p.guard.stuck('storage'), 'note');
  assert.equal(p.reloads(), 0);
}

// The app wires it up: the guard loads before the app, the storage wait has a limit, a failed start is caught.
{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const g = html.indexOf('<script src="js/boot-guard.js"></script>');
  assert.ok(g > 0 && g < html.indexOf('js/app.js'), 'boot-guard.js loads before the app');
  assert.match(app, /await storageReady\(\);/);
  assert.match(app, /IronLogBoot\.stuck\('storage'\)/);
  assert.match(app, /resolve\(\);\n\s+if \(window\.IronLogBoot\) window\.IronLogBoot\.up\(\);/);
  assert.match(app, /boot\(\)\.catch\(/);
  assert.doesNotMatch(app, /\nboot\(\);/);
  // no inline script: the live site's security policy only runs the site's own files
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
}

console.log('boot-guard tests passed');
