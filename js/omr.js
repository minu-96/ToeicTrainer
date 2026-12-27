// 답안지(OMR) 모양 부품: 점수 칸, 문제별 표시 줄, 단어 단계 표시
// 색과 크기는 css/style.css 의 .omr-scale · .marks · .meter 에서 정해요.

const CELLS = 20;

// 990점 만점을 20칸으로 (한 칸에 약 50점). 칠한 칸 = 지금 점수, goal 칸 = 목표
export function scale(score, goal = 0) {
  const on = Math.round((Math.max(0, score) / 990) * CELLS);
  const g = goal ? Math.min(CELLS, Math.max(1, Math.round((goal / 990) * CELLS))) - 1 : -1;
  let out = '';
  for (let i = 0; i < CELLS; i++) out += `<i class="${[i < on ? 'on' : '', i === g ? 'goal' : ''].filter(Boolean).join(' ')}" style="--c:${i}"></i>`;
  return `<span class="omr-scale" aria-hidden="true">${out}</span>`;
}

// 문제 하나가 칸 하나. results: [true|false], cur: 지금 푸는 문제 (0부터)
export function marks(total, results = [], cur = -1) {
  let out = '';
  for (let i = 0; i < total; i++) out += `<i class="${i < results.length ? (results[i] ? 'ok' : 'ng') : i === cur ? 'cur' : ''}"></i>`;
  return `<span class="marks" aria-hidden="true">${out}</span>`;
}

// 오늘 목표처럼 '몇 개 중 몇 개'
export const count = (total, done) => marks(total, Array(Math.min(done, total)).fill(true));

// 단어 단계 1~5
export function meter(level) {
  return `<span class="meter" aria-hidden="true">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= level ? 'on' : ''}"></i>`).join('')}</span>`;
}
