import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Omr from '../../js/omr.js';

const on = (svg) => (svg.match(/class="on"/g) || []).length;

test('점수 숫자: 칸 수는 늘 같고, 숫자마다 칠한 칸이 다름', () => {
  const cells = (svg) => (svg.match(/<ellipse/g) || []).length;
  assert.equal(cells(Omr.number(575)), 19 * 7);
  assert.equal(cells(Omr.number(10)), 19 * 7);
  const shapes = new Set([...Array(10).keys()].map((d) => Omr.number(d)));
  assert.equal(shapes.size, 10);
  assert.ok(on(Omr.number(888)) > on(Omr.number(111)));
});

test('두 자리 점수는 앞자리를 비워 둠', () => {
  assert.equal(on(Omr.number(95)), on(Omr.number(995)) - on(Omr.number(9)));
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
