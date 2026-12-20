// Anything you can tap must look like a button, not plain text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const rule = (sel) => { const m = css.match(new RegExp(`(^|\\n)${sel.replace('.', '\\.')} \\{([^}]*)\\}`)); return m ? m[2] : ''; };
const files = (dir) => readdirSync(new URL(dir, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(dir + f, import.meta.url), 'utf8'));
const js = [...files('../js/'), ...files('../js/screens/')].join('\n');

test('small actions (.link) are buttons: yellow outline, round corners, big enough to tap', () => {
  const r = rule('.link');
  assert.match(r, /background:/); assert.match(r, /border:/); assert.match(r, /border-radius:/);
  assert.ok(Number(r.match(/min-height: (\d+)px/)[1]) >= 36);
});

test('quiet buttons (.btn-ghost) have an outline, help link stays underlined, «بعدين» on the weigh card has an outline', () => {
  assert.match(rule('.btn-ghost'), /border:/);
  assert.match(rule('.help-link'), /underline/);   // «مش في المود؟» stays an underlined link (his call)
  assert.match(rule('.weigh-later'), /border:/);
});

test('the home card says «غيّر التمرين» with an icon, not «يوم تاني»', () => {
  assert.doesNotMatch(js, /'يوم تاني'/);
  assert.match(js, /data-a="pickDay">\$\{icon\('swap'/);
  assert.match(js, /'غيّري التمرين'/);
});

test('no tappable element is bare text: every <button>/<a> with a data-a or href has a styling class', () => {
  const bare = [...js.matchAll(/<(button|a)((?: [^>]*)?)>/g)].filter(([, , attrs]) => /data-a=|href=/.test(attrs) && !/class=/.test(attrs));
  // Steppers (+/−) live inside a styled stepper box, and e-mail templates style their own links; anything else must carry a class.
  const allowed = bare.filter(([, tag, a]) => !/data-a="(w|r|step|st)"/.test(a) && !(tag === 'a' && /style="color/.test(a)));
  assert.deepEqual(allowed.map((m) => m[0]), []);
});
