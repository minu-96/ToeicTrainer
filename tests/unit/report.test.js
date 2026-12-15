import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../js/report.js';

const att = (date, ok, extra = {}) => ({ kind: 'question', date, type: 'tense', module: 'grammar', correct: ok, timeMs: 20000, targetMs: 20000, targetId: 'q' + Math.random(), mode: 'daily', ...extra });

test('주 범위: 월요일 시작, 지난주', () => {
  assert.deepEqual(R.weekRange('2026-12-16'), { start: '2026-12-14', end: '2026-12-20' }); // 수요일
  assert.deepEqual(R.weekRange('2026-12-14', -1), { start: '2026-12-07', end: '2026-12-13' });
  assert.deepEqual(R.weekRange('2026-12-20'), { start: '2026-12-14', end: '2026-12-20' }); // 일요일
});

test('주간 리포트: 공부한 날·문제 수·정답률·전 주 비교·약한 유형·점수 변화', () => {
  const st = {
    studyDays: ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-02'],
    attempts: [
      ...Array.from({ length: 10 }, (_, i) => att('2026-12-08', i < 4)), // 지난주 40%
      ...Array.from({ length: 10 }, (_, i) => att('2026-12-02', i < 8)), // 그 전 주 80%
      att('2026-12-09', true, { mode: 'test' }),
      { kind: 'word', date: '2026-12-09', timeMs: 5000 },
    ],
  };
  const r = R.weekReport(st, '2026-12-15', -1, (d) => (d >= '2026-12-13' ? 610 : 600));
  assert.equal(r.days, 3);
  assert.equal(r.questions, 10, '진단 제외');
  assert.equal(r.words, 1);
  assert.equal(r.acc, 0.4);
  assert.equal(r.prevAcc, 0.8);
  assert.equal(r.scoreDelta, 10);
  assert.equal(r.weak.type, 'tense');
  assert.equal(R.weekReport(st, '2026-12-15', 0).empty, true);
});

test('목표 계획: 남은 점수와 주당 필요 점수', () => {
  const g = R.goalPlan({ settings: { targetScore: 800, examDate: '2027-02-09' } }, '2026-12-15', 600);
  assert.equal(g.gap, 200);
  assert.equal(g.daysLeft, 56);
  assert.equal(g.weeksLeft, 8);
  assert.equal(g.perWeek, 25);
  assert.equal(R.goalPlan({ settings: {} }, '2026-12-15', 600).perWeek, null);
});

test('배지: 기록에서 계산, 진행률', () => {
  const st = { studyDays: ['2026-12-01', '2026-12-02', '2026-12-03'], attempts: Array.from({ length: 120 }, () => att('2026-12-01', true)), words: [], books: [], settings: {} };
  const b = Object.fromEntries(R.badges(st).map((x) => [x.id, x]));
  assert.ok(b.streak3.got && !b.streak7.got);
  assert.ok(b.q100.got && !b.q1000.got);
  assert.equal(b.q1000.prog, 0.12);
  assert.ok(!b.test.got);
});
