// 답안지(OMR) 모양 부품: 점수 숫자, 문제별 표시 줄, 단어 단계 표시
// 색과 크기는 css/style.css 의 .omr-num · .marks · .meter 에서 정해요.

const DIGITS = {
  0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
};

const STEP = 7; // 숫자 5칸 + 사이 2칸
const COLS = STEP * 3 - 2;

// 세 자리 숫자를 답안지 칸을 칠한 모양으로. 화면 읽기용 숫자는 부르는 쪽에서 따로 넣어요.
export function number(value) {
  const text = String(value).padStart(3, ' ').slice(-3);
  let cells = '';
  for (let r = 0; r < 7; r++)
    for (let c = 0; c < COLS; c++) {
      const d = DIGITS[text[Math.floor(c / STEP)]];
      const on = d && d[r][c % STEP] === '1';
      cells += `<ellipse class="${on ? 'on' : ''}" style="--c:${c}" cx="${c * 10 + 5}" cy="${r * 11 + 5.5}" rx="3.5" ry="4.4"/>`;
    }
  return `<svg class="omr-num" viewBox="0 0 ${COLS * 10} 77" aria-hidden="true">${cells}</svg>`;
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
