import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as Vocab from '../../js/vocab.js';
import * as E from '../../js/engine.js';
import * as srs from '../../js/srs.js';

const gbank = JSON.parse(readFileSync('data/grammar-questions.json', 'utf8'));
const vbank = JSON.parse(readFileSync('data/vocab-questions.json', 'utf8'));
const concepts = JSON.parse(readFileSync('data/grammar-concepts.json', 'utf8'));
const T = srs.today();

test('문법 문제: 10개 유형 × 수준 3개, 칸마다 4개 이상, 형식 검사', () => {
  for (const type of Object.keys(Vocab.GRAMMAR_TYPES))
    for (const level of ['basic', 'mid', 'adv']) assert.ok(gbank.filter((q) => !q.test && q.type === type && q.level === level).length >= 4, `${type}/${level}`);
  assert.equal(gbank.filter((q) => q.test).length, 6, '진단 전용 6문제');
  for (const q of gbank) {
    assert.equal(q.module, 'grammar');
    assert.equal(new Set(q.choices).size, 4, q.id);
    assert.ok(q.stem.includes('____') && q.answer >= 0 && q.answer < 4, q.id);
    assert.deepEqual(Object.keys(q.meanings).sort(), [...q.choices].sort(), q.id);
  }
  assert.equal(new Set(gbank.map((q) => q.id)).size, gbank.length);
});

test('개념 카드: 기초 3장 + 유형마다 1장', () => {
  assert.equal(concepts.filter((c) => c.basic).length, 3);
  for (const type of Object.keys(Vocab.GRAMMAR_TYPES)) assert.ok(concepts.some((c) => c.id === type && c.points.length >= 3), type);
});

test('오늘의 문법 문제는 문법만, 오늘의 어휘 문제는 어휘만', () => {
  const st = { attempts: [], qprog: {}, reports: [] };
  const all = vbank.concat(gbank);
  const g = Vocab.buildDaily(st, all, { startLevel: 'basic' }, T, 10, 'grammar');
  const v = Vocab.buildDaily(st, all, { startLevel: 'basic' }, T, 10);
  assert.equal(g.length, 10);
  assert.ok(g.every((q) => Vocab.areaOf(q) === 'grammar'));
  assert.ok(v.every((q) => Vocab.areaOf(q) === 'vocab'));
  assert.ok(new Set(g.map((q) => q.type)).size >= 5, '여러 유형을 섞음');
});

test('문법 풀이는 문법 영역에만 반영되고 단어장에 추가되지 않는다', () => {
  const st = { attempts: [], qprog: {}, reports: [], studyDays: [], words: [], mocks: [], settings: { level: 'low' } };
  for (const q of gbank.slice(0, 40)) Vocab.record(st, q, true, 12000, T, 'type');
  assert.ok(st.attempts.every((a) => a.module === 'grammar'));
  assert.equal(Vocab.addAnswerWord(st, gbank[0]), null);
  const base = E.estimate({ attempts: [], mocks: [], settings: { level: 'low' } }, null, { range: false });
  const e = E.estimate(st, null, { range: false });
  assert.ok(e.skills.grammar.mean > base.skills.grammar.mean + 0.3);
  assert.ok(Math.abs(e.skills.vocab.mean - base.skills.vocab.mean) < 0.05);
});

test('문항 품질: 수준별 문장 길이가 점점 길어지고, 실제로 없는 형태의 보기가 없다', () => {
  const vbank2 = JSON.parse(readFileSync('data/vocab-questions.json', 'utf8'));
  const all = vbank2.concat(gbank);
  const avg = (lv) => {
    const l = all.filter((q) => q.level === lv).map((q) => q.stem.split(/\s+/).length);
    return l.reduce((a, b) => a + b, 0) / l.length;
  };
  assert.ok(avg('basic') >= 9 && avg('basic') < avg('mid') && avg('mid') < avg('adv') && avg('adv') >= 15, `${avg('basic')} ${avg('mid')} ${avg('adv')}`);
  const min = { basic: 8, mid: 11, adv: 15 };
  for (const q of all) assert.ok(q.stem.split(/\s+/).length >= min[q.level], `${q.id} 문장이 짧음`);
  for (const q of all) for (const m of Object.values(q.meanings)) assert.ok(!m.includes('틀린 형태') && !m.includes('틀린 짝'), `${q.id} 실제로 없는 형태`);
  // 정답이 유독 가장 긴 보기인 비율 (35% 이하)
  const longest = all.filter((q) => q.choices.every((c, i) => i === q.answer || c.length < q.choices[q.answer].length)).length;
  assert.ok(longest / all.length <= 0.35, `정답 최장 비율 ${Math.round((longest / all.length) * 100)}%`);
});

test('오늘의 문법: 실제 Part 5 출제 비중대로 (자주 나오는 유형 위주)', () => {
  const st = { attempts: [], qprog: {}, reports: [], studyDays: [] };
  const bank = JSON.parse(readFileSync('data/grammar-questions.json', 'utf8'));
  const items = Vocab.buildDaily(st, bank, { startLevel: 'mid' }, srs.today(), 10, 'grammar');
  const n = (types) => items.filter((q) => types.includes(q.type)).length;
  assert.equal(items.length, 10);
  assert.ok(n(['tense', 'conj', 'voice', 'agree', 'pronoun']) >= 6, '시제·접속사·태·수일치·대명사가 절반 넘게');
  assert.equal(n(['compare', 'cond']), 0, '비교·가정법은 처음 10문제에 안 나옴');
});
