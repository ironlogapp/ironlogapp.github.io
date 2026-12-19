// "Listen while you train": the episode list and the card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLang } from '../js/i18n.js';
import { EPISODES, TOPICS, todayPick, pickAnother, podcastCard } from '../js/podcasts.js';

test('26 episodes in 3 topics, each with a real YouTube id and no repeats', () => {
  assert.equal(EPISODES.length, 26);
  assert.deepEqual(TOPICS.map((t) => t.id), ['faith', 'mind', 'talks']);
  for (const t of TOPICS) assert.ok(EPISODES.filter((e) => e.topic === t.id).length >= 8, t.id);
  assert.equal(new Set(EPISODES.map((e) => e.id)).size, 26);
  for (const e of EPISODES) { assert.match(e.id, /^[\w-]{11}$/); assert.ok(e.min > 0 && e.title && e.show); }
});

test('only the channels he picked', () => {
  const ok = ['أحمد عامر', 'وعي', 'فاهم بودكاست', 'منعم (عقلية)', 'إيه المشكلة', 'دروس أونلاين', 'فنجان', 'ثمانية (سقراط)', 'جلاس روم'];
  for (const e of EPISODES) assert.ok(ok.includes(e.show), e.show);
});

test("today's pick stays the same all day and changes the next day", () => {
  const a = todayPick(new Date(2026, 11, 19, 7)), b = todayPick(new Date(2026, 11, 19, 22)), c = todayPick(new Date(2026, 11, 20, 7));
  assert.equal(a.id, b.id); assert.notEqual(a.id, c.id);
});

test('a topic button gives a different episode from that topic; "pick for me" from any', () => {
  for (const t of TOPICS) for (let i = 0; i < 20; i++) {
    const cur = EPISODES.find((e) => e.topic === t.id).id;
    const ep = pickAnother(t.id, cur);
    assert.equal(ep.topic, t.id); assert.notEqual(ep.id, cur);
  }
  const ep = pickAnother(null, EPISODES[0].id, () => 0.999);
  assert.ok(ep && ep.id !== EPISODES[0].id);
});

test('the card: men and women wording, 3 topics + "اختارلي انت ✨", YouTube link, no dice', () => {
  setLang('ar');
  const m = podcastCard(undefined, 'male'), f = podcastCard(undefined, 'female');
  assert.ok(m.includes('اسمع وانت بتتمرن 🎧') && m.includes('حابب تسمع عن إيه؟') && m.includes('حتى وانت بتتمرن.'));
  assert.ok(f.includes('اسمعي وانتي بتتمرني 🎧') && f.includes('حابة تسمعي عن إيه؟') && f.includes('حتى وانتي بتتمرني.'));
  for (const h of [m, f]) {
    assert.ok(h.includes('اخترنالك النهارده:') && h.includes('اختارلي انت ✨'));
    assert.equal((h.match(/data-a="podTopic"/g) || []).length, 4);
    assert.ok(h.includes('https://www.youtube.com/watch?v=' + todayPick().id) && h.includes('target="_blank"'));
    assert.ok(!/🎲|نرد|حظ/.test(h));
  }
  const chosen = podcastCard({ id: '06ovyUh2iWU', topic: 'talks' }, 'male');
  assert.ok(chosen.includes('محمود عز') && chosen.includes('chip on') && chosen.includes('Apple Podcasts'));
  setLang('en');
  assert.ok(podcastCard(undefined, 'male').includes('Listen while you train'));
  setLang('ar');
});
