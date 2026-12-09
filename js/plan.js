// 하루 학습 시간(분)에 맞춰 오늘 분량 나누기 (화면과 상관없는 계산만)
export const COST = { review: 8, fresh: 25, lc: 25, q: 30, set: 150, passage: 180 }; // 한 개당 걸리는 시간(초), set = Part 3·4 한 세트, passage = 장문·독해 지문 하나
export const MINUTE_OPTIONS = [
  [15, '15분 · 가볍게'],
  [25, '25분 · 보통'],
  [40, '40분 · 충분히'],
  [60, '60분 · 집중'],
];
// 수준별 나눔 비율: 저득점은 듣기·새 단어, 고득점은 문법·어휘 비중을 높임
const SHARE = {
  low: { fresh: 0.3, lc: 0.3, vocab: 0.2, grammar: 0.2 },
  mid: { fresh: 0.3, lc: 0.25, vocab: 0.22, grammar: 0.23 },
  high: { fresh: 0.25, lc: 0.2, vocab: 0.25, grammar: 0.3 },
};

// totalReviews: 오늘 복습할(했던) 단어 수. 복습 시간을 먼저 빼되, 남은 시간이 40%보다 적어지지 않게
// 실제 시험은 LC 100문항 중 Part 3·4가 69문항, RC 100문항 중 Part 6·7이 70문항이라
// 25분 이상이면 대화·담화 1세트와 지문 1개를 매일 넣는다 (15분은 가볍게: Part 2·5만)
export function quotas({ minutes, totalReviews = 0, group = 'mid', maxNew = 999, base }) {
  if (!minutes) return { lcSet: 1, passage: 1, ...base };
  const sets = minutes >= 25 ? 1 : 0;
  const left = Math.max(minutes * 60 * 0.4, minutes * 60 - totalReviews * COST.review - sets * (COST.set + COST.passage));
  const W = SHARE[group] || SHARE.mid;
  const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  return {
    newWords: Math.min(maxNew || 999, Math.max(5, Math.round((left * W.fresh) / COST.fresh))),
    lc: r5((left * W.lc) / COST.lc),
    vocab: r5((left * W.vocab) / COST.q),
    grammar: r5((left * W.grammar) / COST.q),
    lcSet: sets,
    passage: sets,
  };
}

export const totalSeconds = (q, reviews = 0) =>
  reviews * COST.review + q.newWords * COST.fresh + q.lc * COST.lc + (q.vocab + q.grammar) * COST.q + (q.lcSet || 0) * COST.set + (q.passage || 0) * COST.passage;

// 오늘 풀 세트 종류: 날짜마다 돌아가며 (Part 3 ↔ 4, Part 7 두 번에 Part 6 한 번 — 시험 비중대로)
export function rotation(t) {
  const n = Math.floor(Date.parse(t + 'T00:00:00Z') / 86400000);
  return { lcPart: n % 2 ? 4 : 3, readPart: n % 3 === 2 ? 6 : 7 };
}
