// 예상 점수 정확도 회귀 검사: 실력을 아는 가상 사용자가 앱처럼 30일 공부했을 때
// (틀린 문제는 다음 날 다시 풀고, 해설을 본 뒤라 85% 이상 맞힘) 예상 점수가 '진짜 점수'에서 크게 벗어나지 않아야 함
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../js/engine.js';
import * as srs from '../../js/srs.js';

const T0 = '2026-11-01';
const rnd = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); };
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
const P = (t, b, c) => c + (1 - c) / (1 + Math.exp(-1.7 * (t - b)));
const SK = { form: { grammar: 0.6, vocab: 0.4 }, colloc: { vocab: 1 }, tense: { grammar: 1 }, lc2: { lc_qr: 1 }, lc3: { lc_conv: 1 }, p7detail: { reading: 1 } };
const PLAN = { form: 5, colloc: 5, tense: 10, lc2: 10, lc3: 3, p7detail: 3 };
const LV = { basic: -1, mid: 0, adv: 1.2 };
const thetaOf = (th, type) => Object.entries(SK[type]).reduce((a, [k, w]) => a + w * th[k], 0);
const cOf = (type) => (type === 'lc2' ? 1 / 3 : 0.25);
const tgt = (type) => (type.startsWith('lc') || type.startsWith('p7') ? 60000 : 20000);

function study(th, level, days, seed) {
  const r = rnd(seed);
  const st = { attempts: [], mocks: [], settings: { level } };
  const my = { low: 'basic', mid: 'mid', high: 'adv' }[level];
  const pool = [];
  let id = 0;
  for (let d = 0; d < days; d++) {
    const date = srs.addDays(T0, d);
    for (const q of pool.filter((x) => x.due === date)) {
      const ok = r() < Math.max(P(thetaOf(th, q.type), q.b, cOf(q.type)), 0.85);
      st.attempts.push({ kind: 'question', date, type: q.type, level: q.level, correct: ok, timeMs: 15000, targetMs: tgt(q.type), targetId: q.id, mode: 'wrong' });
      q.due = ok ? null : srs.addDays(date, 1);
    }
    for (const [type, n] of Object.entries(PLAN)) {
      for (let i = 0; i < n; i++) {
        const level2 = r() < 0.7 ? my : 'mid';
        const q = { id: 'q' + id++, type, level: level2, b: LV[level2] + 0.5 * gauss(r) };
        const ok = r() < P(thetaOf(th, type), q.b, cOf(type));
        st.attempts.push({ kind: 'question', date, type, level: level2, correct: ok, timeMs: 15000, targetMs: tgt(type), targetId: q.id, mode: 'daily' });
        if (!ok) { q.due = srs.addDays(date, 1); pool.push(q); }
      }
    }
  }
  return st;
}
function truth(th) {
  const r = rnd(99);
  const st = { attempts: [], mocks: [], settings: { level: 'mid' } };
  const date = srs.addDays(T0, 29);
  for (const type of Object.keys(SK))
    for (let i = 0; i < 3000; i++) {
      const lv = ['basic', 'mid', 'adv'][i % 3];
      st.attempts.push({ kind: 'question', date, type, level: lv, correct: r() < P(thetaOf(th, type), LV[lv] + 0.5 * gauss(r), cOf(type)), timeMs: 15000, targetMs: tgt(type), targetId: type + i });
    }
  return E.estimate(st, date, { range: false });
}

const USERS = [
  ['400점대', 'low', { vocab: -1.1, grammar: -1, reading: -1.2, lc_photo: -0.6, lc_qr: -0.8, lc_conv: -1, lc_talk: -1.1 }],
  ['600점대', 'mid', { vocab: -0.1, grammar: 0, reading: -0.2, lc_photo: 0.2, lc_qr: 0, lc_conv: -0.1, lc_talk: -0.2 }],
  ['RC 강·LC 약', 'mid', { vocab: 0.8, grammar: 0.9, reading: 0.5, lc_photo: -0.5, lc_qr: -0.8, lc_conv: -0.9, lc_talk: -1 }],
];

test('30일 공부한 가상 사용자: 예상 점수 오차 평균 60점 이내, 범위 안에 진짜 점수', () => {
  for (const [name, level, th] of USERS) {
    const tr = truth(th);
    const ests = [1, 2, 3, 4].map((s) => E.estimate(study(th, level, 30, s), srs.addDays(T0, 29)));
    const meanErr = ests.reduce((a, e) => a + e.total - tr.total, 0) / ests.length;
    assert.ok(Math.abs(meanErr) <= 60, `${name}: 평균 오차 ${meanErr.toFixed(0)}점 (진짜 ${tr.total})`);
    const inside = ests.filter((e) => e.low <= tr.total && tr.total <= e.high).length;
    assert.ok(inside >= 3, `${name}: 범위 적중 ${inside}/4`);
  }
});
