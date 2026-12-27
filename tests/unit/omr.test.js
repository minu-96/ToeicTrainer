import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Omr from '../../js/omr.js';

const cells = (html) => [...html.matchAll(/<i class="(.*?)"/g)].map((m) => m[1]);

test('점수 칸: 20칸 가운데 점수만큼 칠하고 목표 칸을 표시', () => {
  const c = cells(Omr.scale(575, 800));
  assert.equal(c.length, 20);
  assert.equal(c.filter((x) => x.includes('on')).length, 12);
  assert.equal(c.findIndex((x) => x.includes('goal')), 15); // 16번째 칸 = 약 800점
  assert.equal(cells(Omr.scale(990, 990)).filter((x) => x.includes('on')).length, 20);
});

test('점수가 목표를 넘으면 목표 칸도 칠해지고, 목표가 없으면 표시 없음', () => {
  assert.ok(cells(Omr.scale(800, 700)).includes('on goal'));
  assert.ok(!cells(Omr.scale(500)).some((x) => x.includes('goal')));
});

test('문제 표시 줄: 맞음·틀림·지금 문제', () => {
  const html = Omr.marks(5, [true, false], 2);
  assert.deepEqual([...html.matchAll(/<i class="(.*?)">/g)].map((m) => m[1]), ['ok', 'ng', 'cur', '', '']);
});

test('오늘 목표 칸은 목표를 넘겨 풀어도 목표만큼만', () => {
  assert.equal((Omr.count(5, 9).match(/class="ok"/g) || []).length, 5);
});

test('단어 단계 표시', () => {
  assert.equal((Omr.meter(3).match(/class="on"/g) || []).length, 3);
});
