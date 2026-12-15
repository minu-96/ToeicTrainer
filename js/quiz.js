// 단어 문제 만들기: 뜻 고르기 / 단어 고르기 / 예문 빈칸

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 예문 속 단어 위치 찾기 (scheduled, supplies처럼 형태가 바뀐 것도 찾음)
export function findWordInSentence(word, sentence) {
  if (!sentence || !word) return null;
  const w = word.toLowerCase().trim();
  if (w.includes(' ')) {
    const i = sentence.toLowerCase().indexOf(w);
    return i >= 0 ? { start: i, end: i + w.length } : null;
  }
  const stems = [w];
  if (w.endsWith('e')) stems.push(w.slice(0, -1));
  if (w.endsWith('y')) stems.push(w.slice(0, -1) + 'i');
  const re = /[A-Za-zÀ-ÿ'-]+/g;
  let m;
  while ((m = re.exec(sentence))) {
    const tok = m[0].toLowerCase().replace(/'s$/, '');
    if (tok === w || stems.some((s) => tok.startsWith(s) && tok.length - s.length <= 4)) {
      return { start: m.index, end: m.index + m[0].length };
    }
  }
  return null;
}

export function canCloze(w) {
  return !!findWordInSentence(w.word, w.example);
}

function posKey(w) {
  return (w.pos || '').charAt(0);
}

// 오답 보기 3개: 같은 품사 우선, 뜻이 겹치지 않게
function distractors(target, pool, field, n = 3) {
  const seen = new Set([target[field]]);
  const same = shuffle(pool.filter((w) => w.id !== target.id && posKey(w) === posKey(target)));
  const other = shuffle(pool.filter((w) => w.id !== target.id && posKey(w) !== posKey(target)));
  const out = [];
  for (const w of [...same, ...other]) {
    if (out.length >= n) break;
    if (seen.has(w[field])) continue;
    seen.add(w[field]);
    out.push(w[field]);
  }
  return out;
}

function choicesWith(answer, wrong) {
  const choices = shuffle([answer, ...wrong]);
  return { choices, answer: choices.indexOf(answer) };
}

// 영어 단어 → 뜻 고르기
export function meaningQuestion(w, pool) {
  return { type: 'meaning', ...choicesWith(w.meaning, distractors(w, pool, 'meaning')) };
}

// 뜻 → 영어 단어 고르기
export function wordQuestion(w, pool) {
  return { type: 'word', ...choicesWith(w.word, distractors(w, pool, 'word')) };
}

// ---------- 다른 예문 (문제·지문·듣기 대본에서 그 단어가 나온 문장) ----------
let corpus = [];
const altCache = new Map();
export function setCorpus(list) {
  corpus = list.filter((x) => x && x.en && x.en.split(/\s+/).length >= 6 && x.en.split(/\s+/).length <= 32);
  altCache.clear();
}
// 다른 예문 찾기는 엄격하게: 단어 그대로이거나 규칙 변화형만 (care가 career에 걸리지 않게)
export function strictFind(word, sentence) {
  const w = word.toLowerCase().trim();
  if (!w || !sentence) return null;
  if (w.includes(' ')) {
    const m = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').exec(sentence);
    return m ? { start: m.index, end: m.index + m[0].length } : null;
  }
  const forms = new Set([w, w + 's', w + 'es', w + 'ed', w + 'd', w + 'ing', w + 'ly']);
  if (w.endsWith('e')) forms.add(w.slice(0, -1) + 'ing');
  if (w.endsWith('y')) ['ies', 'ied'].forEach((x) => forms.add(w.slice(0, -1) + x));
  const re = /[A-Za-z'-]+/g;
  let m;
  while ((m = re.exec(sentence))) if (forms.has(m[0].toLowerCase())) return { start: m.index, end: m.index + m[0].length };
  return null;
}
export function examplesFor(w, max = 3) {
  if (!w || !w.word) return [];
  const key = w.word.toLowerCase();
  if (!altCache.has(key)) {
    const seen = new Set([(w.example || '').trim()]);
    const out = [];
    for (const x of corpus) {
      if (seen.has(x.en) || !strictFind(w.word, x.en)) continue;
      seen.add(x.en);
      out.push(x);
      if (out.length >= 8) break;
    }
    altCache.set(key, out);
  }
  return altCache.get(key).slice(0, max);
}

// 예문 빈칸에 들어갈 단어 고르기 (예문이 없으면 단어 고르기로 대체)
// 복습 단계(익숙함 이상)에서는 다른 예문도 섞어 써서, 같은 문장을 외워 맞히지 않게
export function clozeQuestion(w, pool) {
  const alts = w.srs && w.srs.box >= 2 ? examplesFor(w) : [];
  const own = w.example && findWordInSentence(w.word, w.example) ? [{ en: w.example, ko: w.exampleKo }] : [];
  const options = [...own, ...alts]; // alts는 이미 strictFind로 확인한 문장
  if (!options.length) return wordQuestion(w, pool);
  const pick = options[Math.floor(Math.random() * options.length)];
  const pos = own.includes(pick) ? findWordInSentence(w.word, pick.en) : strictFind(w.word, pick.en);
  return {
    type: 'cloze',
    before: pick.en.slice(0, pos.start),
    after: pick.en.slice(pos.end),
    sentence: pick.en,
    sentenceKo: pick.ko || '',
    alt: pick.en !== w.example,
    ...choicesWith(w.word, distractors(w, pool, 'word')),
  };
}

export function makeQuestion(step, w, pool) {
  if (step === 'meaning') return meaningQuestion(w, pool);
  if (step === 'cloze') return clozeQuestion(w, pool);
  if (step === 'word') return wordQuestion(w, pool);
  return { type: step }; // intro, recall은 보기 없음
}

// 예문 속 단어에 <mark> 표시 (escape 함수를 받아서 사용)
export function highlight(sentence, word, esc) {
  const pos = findWordInSentence(word, sentence);
  if (!pos) return esc(sentence);
  return esc(sentence.slice(0, pos.start)) + '<mark>' + esc(sentence.slice(pos.start, pos.end)) + '</mark>' + esc(sentence.slice(pos.end));
}
