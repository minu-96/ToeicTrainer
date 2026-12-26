import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Plan from '../../js/plan.js';
import { readFileSync } from 'node:fs';

const base = { newWords: 10, lc: 10, vocab: 10, grammar: 10 };

test('하루 학습 시간을 안 정하면 기존 숫자 그대로 + 세트·지문 1개씩', () => {
  assert.deepEqual(Plan.quotas({ minutes: null, base }), { photo: 2, ...base, lcSet: 1, passage: 1 });
});

test('25분 이상이면 Part 3·4 세트와 지문을 매일 1개, 15분은 빼고', () => {
  for (const m of [25, 40, 60]) {
    const q = Plan.quotas({ minutes: m, group: 'mid', maxNew: 20, base });
    assert.equal(q.lcSet, 1);
    assert.equal(q.passage, 1);
    assert.ok(Plan.totalSeconds(q) <= m * 60 * 1.1, `${m}분 안에`);
  }
  const light = Plan.quotas({ minutes: 15, group: 'mid', maxNew: 20, base });
  assert.equal(light.lcSet + light.passage, 0);
});

test('세트 종류 돌아가기: Part 3·4 번갈아, Part 7 두 번에 Part 6 한 번', () => {
  const days = Array.from({ length: 6 }, (_, i) => Plan.rotation(`2026-12-0${i + 1}`));
  assert.deepEqual(new Set(days.map((d) => d.lcPart)), new Set([3, 4]));
  assert.equal(days.filter((d) => d.readPart === 7).length, 4);
  assert.equal(days.filter((d) => d.readPart === 6).length, 2);
});

test('정한 시간 안에 들어오도록 나눔 (복습 없음)', () => {
  for (const m of [15, 25, 40, 60]) {
    const q = Plan.quotas({ minutes: m, group: 'low', maxNew: 20, base });
    const sec = Plan.totalSeconds(q);
    assert.ok(sec <= m * 60 * 1.15, `${m}분 → ${Math.round(sec / 60)}분`);
    assert.ok(sec >= m * 60 * 0.6, `${m}분인데 너무 적음 ${Math.round(sec / 60)}분`);
    assert.ok(q.lc >= 5 && q.vocab >= 5 && q.grammar >= 5 && q.newWords >= 5);
  }
});

test('시간이 길수록 분량이 늘고, 새 단어는 설정한 최대를 넘지 않음', () => {
  const a = Plan.quotas({ minutes: 15, group: 'mid', maxNew: 15, base });
  const b = Plan.quotas({ minutes: 60, group: 'mid', maxNew: 15, base });
  assert.ok(b.lc > a.lc && b.vocab > a.vocab);
  assert.ok(b.newWords <= 15);
});

test('복습이 많으면 다른 학습이 줄지만 40%는 남김', () => {
  const none = Plan.quotas({ minutes: 25, totalReviews: 0, group: 'mid', base });
  const many = Plan.quotas({ minutes: 25, totalReviews: 150, group: 'mid', base });
  assert.ok(many.vocab < none.vocab);
  assert.ok(many.vocab >= 5);
});

test('저득점은 듣기 비중이 고득점보다 큼', () => {
  const low = Plan.quotas({ minutes: 40, group: 'low', base });
  const high = Plan.quotas({ minutes: 40, group: 'high', base });
  assert.ok(low.lc > high.lc);
  assert.ok(high.grammar > low.grammar);
});

test('시험일까지 단계: 57일 이상 기초 · 15~56일 실전 · 2~14일 마무리 · 0~1일 직전', () => {
  const t = '2026-12-16';
  const at = (d) => Plan.phaseOf(t, d);
  assert.equal(Plan.phaseOf(t, ''), null);
  assert.equal(at('2027-02-14').key, 'base'); // 60일
  assert.equal(at('2027-01-31').key, 'practice'); // 46일
  assert.equal(at('2026-12-27').key, 'final'); // 11일
  assert.equal(at('2026-12-17').key, 'eve');
  assert.equal(at('2026-12-10').key, 'after');
});

test('단계별 분량: 실전은 세트·지문 매일, 마무리 마지막 주는 새 단어 0 + 오답, 직전은 가볍게', () => {
  const q = { newWords: 20, lc: 15, vocab: 10, grammar: 10, lcSet: 0, passage: 0 };
  const t = '2026-12-16';
  const p = Plan.applyPhase(q, Plan.phaseOf(t, '2027-01-31'));
  assert.equal(p.newWords, 14);
  assert.equal(p.lcSet, 1);
  assert.equal(p.passage, 1);
  const f = Plan.applyPhase(q, Plan.phaseOf(t, '2026-12-22')); // 6일
  assert.equal(f.newWords, 0);
  assert.equal(f.wrongReview, 10);
  const f2 = Plan.applyPhase(q, Plan.phaseOf(t, '2026-12-27')); // 11일
  assert.equal(f2.newWords, 10);
  const e = Plan.applyPhase(q, Plan.phaseOf(t, '2026-12-17'));
  assert.deepEqual([e.newWords, e.lc, e.vocab, e.grammar, e.lcSet, e.passage], [0, 5, 5, 5, 0, 0]);
  assert.deepEqual(Plan.applyPhase(q, null), { ...q, wrongReview: 0 });
});

test('목표 속도 판단', () => {
  assert.equal(Plan.paceAdvice(null), null);
  assert.equal(Plan.paceAdvice(10).level, 'ok');
  assert.equal(Plan.paceAdvice(25).level, 'tight');
  assert.equal(Plan.paceAdvice(50).level, 'hard');
});

test('토익 정기시험 일정 데이터: 주말, 접수 마감이 시험보다 앞, 날짜순, 회차 연속', () => {
  const { exams } = JSON.parse(readFileSync('data/exam-dates.json', 'utf8'));
  assert.ok(exams.length >= 26);
  exams.forEach((e, i) => {
    const wd = new Date(e.date + 'T00:00:00Z').getUTCDay();
    assert.ok(wd === 0 || wd === 6, e.date + ' 주말');
    assert.ok(e.deadline < e.date && e.date < e.result, e.round + ' 날짜 순서');
    if (i) {
      assert.ok(exams[i - 1].date < e.date);
      assert.equal(e.round, exams[i - 1].round + 1);
    }
  });
});
