import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Ana from '../../js/analysis.js';
import * as srs from '../../js/srs.js';
import { normalize } from '../../js/storage.js';

const T = srs.today();
const att = (type, module, correct, extra = {}) => ({
  kind: 'question', date: T, type, module, correct, part: extra.part || 5,
  timeMs: extra.timeMs ?? 15000, targetMs: extra.targetMs ?? 20000,
  slow: (extra.timeMs ?? 15000) > (extra.targetMs ?? 20000), mode: extra.mode || 'daily', ...extra,
});
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('유형별 표: 정답률·평균 시간·시간 초과, 진단·대본 보고 푼 기록·오래된 기록 제외', () => {
  const st = {
    attempts: [
      ...many(6, (i) => att('form', 'vocab', i < 3)),
      att('form', 'vocab', false, { mode: 'test' }),
      att('lc3', 'listening', false, { scripted: true }),
      { ...att('form', 'vocab', false), date: srs.addDays(T, -40) },
    ],
  };
  const t = Ana.typeTable(st, T);
  assert.equal(t.length, 1);
  assert.equal(t[0].n, 6);
  assert.equal(t[0].acc, 0.5);
  assert.equal(t[0].avgMs, 15000);
  assert.equal(t[0].name, '품사 자리');
});

test('약점 순위: 5문제 이상만, 오답률이 먼저이고 시간 초과는 덜 반영', () => {
  const st = {
    attempts: [
      ...many(10, (i) => att('participle', 'grammar', i < 4)), // 40%
      ...many(10, (i) => att('colloc', 'vocab', i < 7, { timeMs: 30000 })), // 70%, 전부 느림
      ...many(10, (i) => att('lc2', 'listening', i < 9, { targetMs: 60000, timeMs: 10000, part: 2 })), // 90%
      ...many(3, () => att('tense', 'grammar', false)), // 3문제뿐
    ],
  };
  const w = Ana.weakTypes(st, T);
  assert.deepEqual(w.map((r) => r.type), ['participle', 'colloc', 'lc2']);
  const f = Ana.focus(st, T);
  assert.equal(f.kind, 'weak');
  assert.equal(f.type, 'participle');
  assert.deepEqual(f.action, { vq: 'type', type: 'participle' });
  assert.deepEqual(Ana.actionFor(w[2]), { lc: 'lc2' });
  assert.deepEqual(Ana.actionFor({ area: 'part7', type: 'p7infer' }), { vq: 'p7' });
});

test('오늘 집중: 기록이 없으면 안 해 본 영역부터, 다 잘하면 good', () => {
  assert.equal(Ana.focus({ attempts: [] }, T).area, 'vocab');
  const st = { attempts: many(6, () => att('form', 'vocab', true)) };
  assert.equal(Ana.focus(st, T).area, 'grammar');
  const all = { attempts: ['form', 'tense', 'lc2', 'p6vocab', 'p7main'].flatMap((ty, k) => many(6, () => att(ty, ['vocab', 'grammar', 'listening', 'part6', 'part7'][k], true))) };
  assert.equal(Ana.focus(all, T).kind, 'good');
});

test('틀린 이유 TOP 3: 문제·듣기·교재 오답을 합침', () => {
  const st = {
    attempts: [
      ...many(3, () => att('form', 'vocab', false, { reasonTag: 'meaning' })),
      ...many(2, () => att('lc2', 'listening', false, { lcReason: 'listen' })),
      att('form', 'vocab', false),
      att('form', 'vocab', true, { reasonTag: 'time' }),
    ],
    books: [],
  };
  Ana.addBookNote(st, { book: 'A', part: 2, reason: 'listen' }, T);
  Ana.addBookNote(st, { book: 'A', part: 2, reason: 'listen' }, T);
  Ana.addBookNote(st, { book: 'A', part: 5, reason: 'grammar' }, T);
  const r = Ana.reasonTop(st, T);
  assert.deepEqual(r.top.map((x) => x.key), ['listen', 'meaning', 'grammar']);
  assert.equal(r.top[0].n, 4);
  assert.equal(r.untagged, 1);
  assert.equal(r.total, 8);
});

test('교재 오답: 입력 정리, 파트별 요약, 파트 표에 반영, 저장 형식 유지', () => {
  const st = { attempts: [att('para', 'vocab', true, { part: 7 }), att('p7main', 'part7', false, { part: 7 })], books: [] };
  const n = Ana.addBookNote(st, { book: '  기출 1000제 3회 ', part: '9', no: 135, reason: 'xx', memo: 'a' }, T);
  assert.equal(n.book, '기출 1000제 3회');
  assert.equal(n.part, 7);
  assert.equal(n.no, '135');
  assert.equal(n.reason, '');
  Ana.addBookNote(st, { book: '', part: 5 }, T);
  assert.equal(st.books[1].book, '교재');
  st.books[1].resolved = true;
  const s = Ana.bookSummary(st);
  assert.equal(s.open, 1);
  assert.deepEqual(s.topPart, { part: 7, n: 1 });
  assert.deepEqual(Ana.bookNames(st), ['교재', '기출 1000제 3회']);
  const parts = Ana.partTable(st, T);
  assert.equal(parts.find((p) => p.part === 5).n, 1, '바꿔 쓰는 표현은 Part 5로');
  assert.equal(parts.find((p) => p.part === 7).book, 1);
  const back = normalize(JSON.parse(JSON.stringify(st)));
  assert.equal(back.books.length, 2);
  assert.deepEqual(normalize({}).books, []);
});
