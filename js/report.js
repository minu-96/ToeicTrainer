// 내 목표 · 주간 리포트 · 배지 — 화면과 상관없는 계산
import * as srs from './srs.js';
import { longestStreak, masteredCount } from './stats.js';
import { typeTable } from './analysis.js';

// 월요일 시작 주. offset 0 = 이번 주, -1 = 지난주
export function weekRange(t, offset = 0) {
  const d = new Date(t + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // 월 0 … 일 6
  const start = srs.addDays(t, -dow + offset * 7);
  return { start, end: srs.addDays(start, 6) };
}

const inRange = (a, r) => a.date >= r.start && a.date <= r.end;

// 한 주 요약: estimateAt(date)는 그 날짜까지의 기록으로 계산한 예상 점수를 돌려주는 함수
export function weekReport(state, t, offset, estimateAt) {
  const r = weekRange(t, offset);
  const prev = weekRange(t, offset - 1);
  const atts = state.attempts.filter((a) => inRange(a, r));
  const qs = atts.filter((a) => a.kind === 'question' && a.mode !== 'test');
  const words = atts.filter((a) => a.kind === 'word');
  const days = new Set((state.studyDays || []).filter((d) => d >= r.start && d <= r.end)).size;
  const minutes = Math.round(atts.reduce((s, a) => s + Math.min(a.timeMs || 0, 120000), 0) / 60000);
  const acc = qs.length ? qs.filter((a) => a.correct).length / qs.length : null;
  const pq = state.attempts.filter((a) => inRange(a, prev) && a.kind === 'question' && a.mode !== 'test');
  const prevAcc = pq.length ? pq.filter((a) => a.correct).length / pq.length : null;
  const end = r.end < t ? r.end : t;
  const scoreNow = estimateAt ? estimateAt(end) : null;
  const scoreBefore = estimateAt ? estimateAt(srs.addDays(r.start, -1)) : null;
  // 유형별: 이번 주 vs 이전 4주
  const now = typeTable({ attempts: qs }, end, 7);
  const before = typeTable({ attempts: state.attempts.filter((a) => a.date < r.start && a.kind === 'question' && a.mode !== 'test') }, srs.addDays(r.start, -1), 28);
  const changes = now
    .filter((x) => x.n >= 4)
    .map((x) => {
      const b = before.find((y) => y.type === x.type && y.n >= 4);
      return b ? { ...x, delta: x.acc - b.acc } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.delta - a.delta);
  const up = changes.find((x) => x.delta >= 0.1) || null;
  const weak = now.filter((x) => x.n >= 4).sort((a, b) => a.acc - b.acc)[0] || null;
  return {
    ...r,
    days,
    minutes,
    questions: qs.length,
    words: words.length,
    acc,
    prevAcc,
    score: scoreNow,
    scoreDelta: scoreNow != null && scoreBefore != null ? scoreNow - scoreBefore : null,
    up,
    weak: weak && weak.acc < 0.8 ? weak : null,
    empty: atts.length === 0,
  };
}

// 목표까지: 남은 점수, 남은 주, 주당 올려야 할 점수
export function goalPlan(state, t, score) {
  const target = Number(state.settings.targetScore) || null;
  const exam = state.settings.examDate || null;
  const daysLeft = exam ? srs.diffDays(t, exam) : null;
  const gap = target && score != null ? target - score : null;
  const weeksLeft = daysLeft != null && daysLeft > 0 ? Math.max(1, Math.round(daysLeft / 7)) : null;
  return { target, exam, daysLeft, gap, weeksLeft, perWeek: gap != null && weeksLeft ? Math.ceil(gap / weeksLeft) : null };
}

// ---------- 배지 ----------
// 기록에서 매번 계산 (따로 저장하지 않음). got: 달성 여부, prog: 진행(0~1), hint: 남은 것
export function badges(state) {
  const streakBest = longestStreak(state.studyDays || []);
  const qs = state.attempts.filter((a) => a.kind === 'question' && a.mode !== 'test');
  const mastered = masteredCount(state.words || []);
  const has = (f) => state.attempts.some(f);
  const p7sets = new Set(qs.filter((a) => a.module === 'part7').map((a) => (a.targetId || '').replace(/-\d+$/, ''))).size;
  const lcN = qs.filter((a) => a.module === 'listening').length;
  const speed = state.settings.speedBest;
  const list = [
    { id: 'streak3', name: '3일 연속', desc: '3일 연속 공부', n: streakBest, goal: 3 },
    { id: 'streak7', name: '일주일 연속', desc: '7일 연속 공부', n: streakBest, goal: 7 },
    { id: 'streak30', name: '한 달 연속', desc: '30일 연속 공부', n: streakBest, goal: 30 },
    { id: 'words50', name: '단어 50', desc: '익숙함 이상 단어 50개', n: mastered, goal: 50 },
    { id: 'words200', name: '단어 200', desc: '익숙함 이상 단어 200개', n: mastered, goal: 200 },
    { id: 'q100', name: '문제 100', desc: '문제 100개 풀기', n: qs.length, goal: 100 },
    { id: 'q1000', name: '문제 1000', desc: '문제 1,000개 풀기', n: qs.length, goal: 1000 },
    { id: 'lc200', name: '귀가 트임', desc: '듣기 문제 200개', n: lcN, goal: 200 },
    { id: 'p7x10', name: '지문 10개', desc: '독해 지문 10개 풀기', n: p7sets, goal: 10 },
    { id: 'test', name: '첫 진단', desc: '3분 수준 진단 보기', n: has((a) => a.mode === 'test') ? 1 : 0, goal: 1 },
    { id: 'speed', name: '스피드 10/10', desc: '스피드 모드 10문제 다 맞히기', n: speed && speed.correct >= 10 ? 1 : 0, goal: 1 },
    { id: 'book', name: '교재 오답 20', desc: '교재 오답 20개 기록', n: (state.books || []).length, goal: 20 },
  ];
  return list.map((b) => ({ ...b, got: b.n >= b.goal, prog: Math.min(1, b.n / b.goal) }));
}
