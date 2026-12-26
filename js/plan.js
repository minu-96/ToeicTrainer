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
// 25분 이상이면 대화·담화 1세트와 지문 1개를 매일 넣는다 (15분은 가볍게: Part 1·2·5만)
export function quotas({ minutes, totalReviews = 0, group = 'mid', maxNew = 999, base }) {
  if (!minutes) return { lcSet: 1, passage: 1, photo: 2, ...base };
  const sets = minutes >= 25 ? 1 : 0;
  const photo = sets ? 2 : 1; // Part 1은 100문항 중 6문항이라 조금만
  const left = Math.max(minutes * 60 * 0.4, minutes * 60 - totalReviews * COST.review - photo * COST.lc - sets * (COST.set + COST.passage));
  const W = SHARE[group] || SHARE.mid;
  const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  return {
    newWords: Math.min(maxNew || 999, Math.max(5, Math.round((left * W.fresh) / COST.fresh))),
    lc: r5((left * W.lc) / COST.lc),
    vocab: r5((left * W.vocab) / COST.q),
    grammar: r5((left * W.grammar) / COST.q),
    photo,
    lcSet: sets,
    passage: sets,
  };
}

export const totalSeconds = (q, reviews = 0) =>
  reviews * COST.review + q.newWords * COST.fresh + (q.lc + (q.photo || 0)) * COST.lc + (q.vocab + q.grammar) * COST.q + (q.lcSet || 0) * COST.set + (q.passage || 0) * COST.passage;

// 오늘 풀 세트 종류: 날짜마다 돌아가며 (Part 3 ↔ 4, Part 7 두 번에 Part 6 한 번 — 시험 비중대로)
export function rotation(t) {
  const n = Math.floor(Date.parse(t + 'T00:00:00Z') / 86400000);
  return { lcPart: n % 2 ? 4 : 3, readPart: n % 3 === 2 ? 6 : 7 };
}

// ---------- 시험일까지 남은 기간에 맞춘 단계 ----------
// base   57일 이상: 기초 다지기 (기본 비율)
// practice 15~56일: 실전 연습 (시간이 짧아도 세트·지문은 매일, 새 단어는 70%)
// final  2~14일: 마무리 (새 단어 절반, 마지막 7일은 새 단어 없이 복습만, 오답 다시 풀기 추가)
// eve    0~1일: 시험 직전 (가볍게: 복습과 Part 2·5 몇 개만)
export const PHASES = {
  base: { name: '기초 다지기', tip: '단어와 Part 5 기본기를 쌓는 시기예요.' },
  practice: { name: '실전 연습', tip: '매일 대화·담화 세트와 지문을 풀어 실전 감각을 익혀요.' },
  final: { name: '마무리', tip: '새로 외우기보다 틀린 문제와 약한 유형을 다시 보는 시기예요.' },
  eve: { name: '시험 직전', tip: '새 공부는 쉬고 가볍게 복습한 뒤 일찍 쉬어요.' },
};

export function phaseOf(t, examDate) {
  if (!examDate) return null;
  const days = Math.round((Date.parse(examDate + 'T00:00:00Z') - Date.parse(t + 'T00:00:00Z')) / 86400000);
  if (days < 0) return { key: 'after', days, name: '시험 끝', tip: '점수가 나오면 성적 기록에 넣고 다음 시험을 골라요.' };
  const key = days <= 1 ? 'eve' : days <= 14 ? 'final' : days <= 56 ? 'practice' : 'base';
  return { key, days, ...PHASES[key] };
}

// 단계에 맞춰 하루 분량 조정
export function applyPhase(q, phase) {
  if (!phase || phase.key === 'base' || phase.key === 'after') return { ...q, wrongReview: 0 };
  const out = { ...q };
  if (phase.key === 'practice') {
    out.newWords = Math.round(q.newWords * 0.7);
    out.lcSet = Math.max(1, q.lcSet || 0);
    out.passage = Math.max(1, q.passage || 0);
    out.wrongReview = 0;
  } else if (phase.key === 'final') {
    out.newWords = phase.days <= 7 ? 0 : Math.round(q.newWords * 0.5);
    out.lcSet = Math.max(1, q.lcSet || 0);
    out.passage = Math.max(1, q.passage || 0);
    out.wrongReview = 10; // 오답 다시 풀기 (있을 때만 할 일에 나옴)
  } else if (phase.key === 'eve') {
    out.newWords = 0;
    out.lc = Math.min(q.lc, 5);
    out.vocab = Math.min(q.vocab, 5);
    out.grammar = Math.min(q.grammar, 5);
    out.lcSet = 0;
    out.passage = 0;
    out.wrongReview = 0;
  }
  return out;
}

// 목표까지 속도 판단: 주당 필요 점수 → 무리 여부
export function paceAdvice(perWeek) {
  if (perWeek == null) return null;
  if (perWeek <= 0) return { level: 'ok', text: '목표 점수에 이미 닿았어요.' };
  if (perWeek <= 15) return { level: 'ok', text: '지금 계획으로 충분히 가능한 속도예요.' };
  if (perWeek <= 30) return { level: 'tight', text: '빠듯해요. 하루 학습 시간을 늘리면 좋아요.' };
  return { level: 'hard', text: '이 날짜에는 무리일 수 있어요. 다음 회차를 고르거나 목표를 나눠 잡아 보세요.' };
}
