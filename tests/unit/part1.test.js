import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import * as LC from '../../js/listening.js';
import * as Vocab from '../../js/vocab.js';
import * as E from '../../js/engine.js';
import * as Plan from '../../js/plan.js';
import * as srs from '../../js/srs.js';

const P1 = JSON.parse(readFileSync('data/part1.json', 'utf8'));
const T = '2026-12-26';
const empty = () => ({ attempts: [], qprog: {}, reports: [], studyDays: [], words: [], settings: { level: 'low', startLevel: 'basic' } });
const rec = (st, q, ok, t = T, extra = {}) => Vocab.record(st, { ...q, targetMs: LC.LC_TARGET_MS }, ok, 6000, t, 'lc1', extra);

test('사진 문제 구성: 사진 24장에 2문제씩, 보기 4개와 해석·함정', () => {
  assert.equal(P1.length, 48);
  assert.equal(new Set(P1.map((q) => q.id)).size, 48);
  const per = {};
  for (const q of P1) {
    per[q.photo] = (per[q.photo] || 0) + 1;
    assert.ok(existsSync(`photos/${q.photo}.webp`), q.photo + ' 사진 있음');
    assert.ok(statSync(`photos/${q.photo}.webp`).size < 90000, q.photo + ' 90KB 아래');
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.ko.length === 4 && q.ko.every((x) => x.length > 3), q.id + ' 해석');
    q.traps.forEach((x, i) => assert.equal(!!x, i !== q.answer, q.id + ' 오답에만 함정 표시'));
    assert.ok(q.explanation.length > 20);
  }
  assert.deepEqual([...new Set(Object.values(per))], [2]);
  for (const lv of ['basic', 'mid', 'adv']) assert.ok(P1.filter((q) => q.level === lv).length >= 12, lv);
});

test('정답 문장만 유난히 길지 않고, 같은 문장을 두 번 쓰지 않음', () => {
  const longest = P1.filter((q) => q.choices[q.answer].length === Math.max(...q.choices.map((c) => c.length))).length;
  assert.ok(longest / P1.length <= 0.4, `${longest}/48`);
  const right = P1.map((q) => q.choices[q.answer]);
  assert.equal(new Set(right).size, right.length);
});

test('오프라인용 목록에 사진과 데이터가 모두 있음', () => {
  const sw = readFileSync('sw.js', 'utf8');
  assert.ok(sw.includes('./data/part1.json'));
  for (const p of new Set(P1.map((q) => q.photo))) assert.ok(sw.includes(`./photos/${p}.webp`), p);
});

test('사진 고르기: 한 번에 같은 사진 없음, 새 사진 먼저, 틀린 문제는 다음 날 다시', () => {
  const st = empty();
  const exam = LC.buildPhotos(st, P1, { startLevel: 'basic' }, T, LC.EXAM_P1);
  assert.equal(exam.length, 6);
  assert.equal(new Set(exam.map((q) => q.photo)).size, 6);
  rec(st, exam[0], false);
  rec(st, exam[1], true);
  const same = LC.buildPhotos(st, P1, { startLevel: 'basic' }, T, 6);
  assert.ok(!same.some((q) => [exam[0].photo, exam[1].photo].includes(q.photo)), '본 사진은 뒤로');
  assert.equal(LC.buildPhotos(st, P1, { startLevel: 'basic' }, srs.addDays(T, 1), 2)[0].id, exam[0].id);
  assert.equal(LC.buildPhotos(st, P1, {}, T, 0).length, 0);
  for (const q of P1) rec(st, q, true);
  assert.equal(LC.buildPhotos(st, P1, {}, T, 2).length, 2, '다 풀어도 다시 나옴');
});

test('점수: Part 1 기록이 사진 묘사 실력과 LC에 반영되고, 대본 보고 푼 것은 빠짐', () => {
  const good = empty();
  const bad = empty();
  const peek = empty();
  for (const q of P1.slice(0, 24)) {
    rec(good, q, true);
    rec(bad, q, false);
    rec(peek, q, true, T, { scripted: true });
  }
  const g = E.estimate(good, null, { range: false });
  const b = E.estimate(bad, null, { range: false });
  assert.ok(g.skills.lc_photo.weight > 5);
  assert.ok(g.lc.score > b.lc.score);
  const p1 = (e) => e.parts.find((x) => x.p === 1).expected;
  assert.ok(p1(g) > p1(b) + 1, `${p1(g)} > ${p1(b)}`);
  assert.equal(E.estimate(peek, null, { range: false }).evCount, 0);
});

test('하루 분량: 25분 이상은 사진 2문제, 15분은 1문제', () => {
  const base = { newWords: 10, lc: 10, vocab: 10, grammar: 10 };
  assert.equal(Plan.quotas({ minutes: 25, base }).photo, 2);
  assert.equal(Plan.quotas({ minutes: 15, base }).photo, 1);
  assert.equal(LC.todayCount({ attempts: [{ kind: 'question', type: 'lc1', date: T }] }, T, 'lc1'), 1);
});
