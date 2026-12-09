// 약점 분석 (7단계) + 교재 오답 기록 (6단계)
// 화면과 상관없는 계산만 모아 둠 → 단위 테스트로 확인
import * as srs from './srs.js';
import { ALL_TYPES } from './vocab.js';
import { TYPE_NAMES as LC_NAMES } from './listening.js';

export const MIN_N = 5; // 이보다 적게 푼 유형은 판단하지 않음
export const DAYS = 30;

const AREA_OF = (a) => (a.module === 'listening' ? 'listening' : a.module || 'vocab');
export const AREA_NAMES = { vocab: '어휘', grammar: '문법', part6: '장문 빈칸', part7: '독해', listening: '듣기' };

export const typeName = (type) => LC_NAMES[type] || ALL_TYPES[type]?.name || type;

// 틀린 이유: 문제(reasonTag) · 듣기(lcReason) · 교재 오답(reason)을 한 목록으로
export const REASON_NAMES = {
  meaning: '단어 뜻을 몰라서',
  grammar: '품사·문법이 헷갈려서',
  time: '시간에 쫓겨서',
  mistake: '실수',
  listen: '못 알아들어서',
  trap: '함정에 걸려서',
  reading: '지문 이해가 안 돼서',
};
export const REASON_TIPS = {
  meaning: '단어 학습량을 늘리고 약한 단어 연습을 해 보세요',
  grammar: '문법 개념 카드를 다시 보고 그 유형을 연습해 보세요',
  time: '스피드 모드로 문제당 시간을 줄여 보세요',
  mistake: '보기를 끝까지 읽고 고르는 습관을 들여 보세요',
  listen: '받아쓰기로 안 들리는 소리를 확인해 보세요',
  trap: 'Part 2 해설의 함정 표시(비슷한 발음·같은 단어)를 다시 보세요',
  reading: '독해에서 근거 문장을 먼저 찾는 연습을 해 보세요',
};
// 교재 오답에서 고를 수 있는 이유
export const BOOK_REASONS = ['meaning', 'grammar', 'reading', 'listen', 'trap', 'time', 'mistake'];

const recent = (state, t, days) => {
  const since = srs.addDays(t, -days);
  return state.attempts.filter((a) => a.kind === 'question' && a.mode !== 'test' && !a.scripted && a.date >= since);
};

// 유형별 정답률·평균 시간·시간 초과 비율
export function typeTable(state, t = srs.today(), days = DAYS) {
  const map = new Map();
  for (const a of recent(state, t, days)) {
    const key = a.type;
    const r = map.get(key) || { type: key, area: AREA_OF(a), n: 0, ok: 0, ms: 0, slow: 0, target: a.targetMs || 20000 };
    r.n++;
    if (a.correct) r.ok++;
    r.ms += a.timeMs || 0;
    if (a.slow) r.slow++;
    map.set(key, r);
  }
  return [...map.values()].map((r) => ({
    ...r,
    name: typeName(r.type),
    acc: r.ok / r.n,
    avgMs: Math.round(r.ms / r.n),
    slowRate: r.slow / r.n,
    enough: r.n >= MIN_N,
  }));
}

// 약한 정도: 오답률이 기본, 시간 초과는 0.2배만 더함 (시간보다 정확도가 먼저)
export const needScore = (r) => 1 - r.acc + 0.2 * r.slowRate;

// 약점 순위 (충분히 푼 유형만)
export function weakTypes(state, t = srs.today(), days = DAYS) {
  return typeTable(state, t, days)
    .filter((r) => r.enough)
    .sort((a, b) => needScore(b) - needScore(a) || b.n - a.n);
}

// 틀린 이유 TOP: 앱 기록 + 교재 오답
export function reasonTop(state, t = srs.today(), days = DAYS, k = 3) {
  const since = srs.addDays(t, -days);
  const counts = {};
  let untagged = 0;
  for (const a of recent(state, t, days)) {
    if (a.correct) continue;
    const r = a.reasonTag || a.lcReason;
    if (r && REASON_NAMES[r]) counts[r] = (counts[r] || 0) + 1;
    else untagged++;
  }
  for (const b of state.books || []) {
    if (b.date >= since && REASON_NAMES[b.reason]) counts[b.reason] = (counts[b.reason] || 0) + 1;
  }
  const total = Object.values(counts).reduce((x, y) => x + y, 0);
  const top = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([key, n]) => ({ key, n, name: REASON_NAMES[key], tip: REASON_TIPS[key], share: n / total }));
  return { top, total, untagged };
}

// 오늘 집중할 유형: 약점 1위. 기록이 부족하면 아직 안 해 본 영역을 권함
export function focus(state, t = srs.today()) {
  const weak = weakTypes(state, t);
  if (weak.length && weak[0].acc < 0.85) {
    const w = weak[0];
    const why = [`정답률 ${Math.round(w.acc * 100)}%`];
    if (w.slowRate >= 0.3) why.push(`${Math.round(w.slowRate * 100)}%가 목표 시간 넘음`);
    return { kind: 'weak', ...w, why: why.join(' · '), action: actionFor(w) };
  }
  const tried = new Set(recent(state, t, DAYS).map((a) => AREA_OF(a)));
  const order = ['vocab', 'grammar', 'listening', 'part6', 'part7'];
  const missing = order.find((a) => !tried.has(a));
  if (missing) return { kind: 'untried', area: missing, name: AREA_NAMES[missing], why: '최근 30일 동안 안 풀었어요', action: areaAction(missing) };
  return weak.length ? { kind: 'good', ...weak[0], why: `가장 낮은 유형도 정답률 ${Math.round(weak[0].acc * 100)}%`, action: actionFor(weak[0]) } : null;
}

// 화면의 버튼으로 바꾸기: { vq | lc, type? }
export function actionFor(r) {
  if (r.area === 'listening') return { lc: r.type };
  if (r.area === 'part6') return { vq: 'p6' };
  if (r.area === 'part7') return { vq: 'p7' };
  return { vq: 'type', type: r.type };
}
function areaAction(area) {
  return { vocab: { vq: 'daily' }, grammar: { vq: 'gdaily' }, listening: { lc: 'lc2' }, part6: { vq: 'p6' }, part7: { vq: 'p7' } }[area];
}

// 파트별 정답률 (앱 기록) + 교재 오답 개수
export function partTable(state, t = srs.today(), days = DAYS) {
  const since = srs.addDays(t, -days);
  const rows = {};
  for (let p = 1; p <= 7; p++) rows[p] = { part: p, n: 0, ok: 0, book: 0 };
  for (const a of recent(state, t, days)) {
    // 바꿔 쓰는 표현은 Part 7 대비 어휘 문제라 Part 5로 셈
    const p = a.type === 'para' ? 5 : a.part || 5;
    if (!rows[p]) continue;
    rows[p].n++;
    if (a.correct) rows[p].ok++;
  }
  for (const b of state.books || []) if (b.date >= since && rows[b.part]) rows[b.part].book++;
  return Object.values(rows).map((r) => ({ ...r, acc: r.n ? r.ok / r.n : null }));
}

// ---------- 교재 오답 ----------
export function addBookNote(state, { book, part, no, reason, memo }, t = srs.today()) {
  const note = {
    id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    date: t,
    book: String(book || '').trim().slice(0, 40) || '교재',
    part: Math.min(7, Math.max(1, Number(part) || 5)),
    no: String(no || '').trim().slice(0, 20),
    reason: BOOK_REASONS.includes(reason) ? reason : '',
    memo: String(memo || '').trim().slice(0, 300),
    resolved: false,
  };
  state.books = state.books || [];
  state.books.push(note);
  return note;
}

export const bookNames = (state) => [...new Set((state.books || []).slice().reverse().map((b) => b.book))];

export function bookSummary(state) {
  const all = state.books || [];
  const open = all.filter((b) => !b.resolved);
  const byPart = {};
  for (const b of open) byPart[b.part] = (byPart[b.part] || 0) + 1;
  const topPart = Object.entries(byPart).sort((a, b) => b[1] - a[1])[0];
  return { total: all.length, open: open.length, byPart, topPart: topPart ? { part: Number(topPart[0]), n: topPart[1] } : null };
}
