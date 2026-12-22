// Iron Log — never leave the app stuck on the opening logo.
// index.html shows a plain logo until the app draws its first screen. If something on the phone stops
// answering while the app starts (seen on Android after coming back to the app, Dec 22: the phone's
// storage never answered, so the logo stayed until Back was pressed), the app starts over by itself once.
// If it is still stuck right after that, the logo gets a short note and a button to open it again.
// A plain script (not a module), loaded before the app, so it still runs when the app's own files don't.
(function (root) {
  var KEY = 'ironlog-boot-retry';
  var AGAIN = 60000;              // one automatic restart a minute at most, so it can never loop
  var started = false;            // the app drew its first screen

  function store() { try { return root.sessionStorage; } catch (e) { return null; } }
  function restartedLately() {
    var s = store(); if (!s) return true;
    try { return Date.now() - Number(s.getItem(KEY) || 0) < AGAIN; } catch (e) { return true; }
  }
  function markRestart() {
    var s = store(); if (!s) return false;
    try { s.setItem(KEY, String(Date.now())); return true; } catch (e) { return false; }
  }
  function restart() { markRestart(); root.location.reload(); }

  function logo() {
    var app = root.document.getElementById('app');
    return app && app.querySelector('.boot');
  }

  function note(box) {
    if (box.querySelector('.boot-help')) return;
    var p = root.document.createElement('p');
    p.className = 'boot-help';
    p.innerHTML = 'البرنامج اتأخر في الفتح.<span class="en">Iron Log is taking too long to open.</span>';
    var b = root.document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-primary boot-retry';
    b.textContent = 'افتح من جديد';
    b.addEventListener('click', restart);
    var h = root.document.createElement('p');
    h.className = 'boot-hint';
    h.textContent = 'لو فضل كده، قفل البرنامج من الخلفية وفتحه تاني بيحلها.';
    box.appendChild(p); box.appendChild(b); box.appendChild(h);
  }

  // why: 'storage' (the phone's storage didn't answer), 'error' (starting failed), 'slow' (nothing drawn in time)
  function stuck(why) {
    if (started) return 'started';
    var box = logo();
    if (!box) return 'started';                      // a screen is already showing
    // The files came from the phone's own copy (or it's the phone's storage): a fresh start fixes it.
    // On a very first visit over a slow connection, starting over would only download everything again.
    var local = why !== 'slow' || !!(root.navigator.serviceWorker && root.navigator.serviceWorker.controller);
    if (local && !restartedLately() && markRestart()) { root.location.reload(); return 'restart'; }
    note(box);
    return 'note';
  }

  function up() {
    started = true;
    var s = store(); if (s) { try { s.removeItem(KEY); } catch (e) { /* ignore */ } }
  }

  root.IronLogBoot = { stuck: stuck, up: up };
  var fromPhone = !!(root.navigator.serviceWorker && root.navigator.serviceWorker.controller);
  root.setTimeout(function () { stuck('slow'); }, fromPhone ? 10000 : 25000);
})(typeof window !== 'undefined' ? window : globalThis);
