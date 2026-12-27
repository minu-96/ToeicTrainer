// 화면에서 잘리거나 겹치거나 넘친 글자를 찾아 문장 목록으로 돌려줘요. (test_v81.py 가 화면마다 실행)
(() => {
  const out = [];
  const W = innerWidth;
  const H = innerHeight;
  const css = (e) => getComputedStyle(e);
  const visible = (e) => {
    const c = css(e);
    const r = e.getBoundingClientRect();
    return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0 && r.width > 1 && r.height > 1;
  };
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim();
  const name = (e) => `${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : e.tagName} "${(e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 20)}"`;
  const range = (e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return r;
  };
  const scrollsX = (e) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (['auto', 'scroll'].includes(css(p).overflowX)) return true;
    return false;
  };

  if (document.documentElement.scrollWidth > W) out.push(`가로 넘침 ${document.documentElement.scrollWidth - W}px`);
  const all = [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg, .sr, #toast, option, input') && visible(e));
  for (const e of all) {
    if (e.matches('select')) {
      const c = css(e);
      const pen = document.createElement('canvas').getContext('2d');
      pen.font = c.font;
      const need = pen.measureText(e.options[e.selectedIndex]?.text || '').width;
      const has = e.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
      if (need > has + 1) out.push(`고른 값이 잘림 "${e.options[e.selectedIndex].text}" ${Math.round(need)} > ${Math.round(has)}`);
      continue;
    }
    if (!own(e)) continue;
    const c = css(e);
    if (c.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && !scrollsX(e) && !['auto', 'scroll'].includes(c.overflowX)) out.push(`글자 잘림 ${name(e)}`);
    const t = range(e).getBoundingClientRect();
    const box = (e.closest('button, .btn, li, .tile, .goal-row > div, .today-grid > div, td, th, .card, .score-card') || e).getBoundingClientRect();
    if (t.width && !scrollsX(e) && (t.right > Math.min(box.right, W) + 1 || t.left < Math.max(box.left, 0) - 1)) out.push(`상자 밖 글자 ${name(e)}`);
  }
  // 한 줄이어야 하는 짧은 이름이 두 줄로
  for (const e of all.filter((x) => x.matches('.btn:not(.lc-play), .seg button, .mini-chip, .minutes-seg button, .dday, .tag, .tabbar span, .today-meta span, .status span, .rel'))) {
    if (e.querySelector('b, small, input')) continue;
    const lh = parseFloat(css(e).lineHeight) || 20;
    if (range(e).getBoundingClientRect().height > lh * 1.7) out.push(`두 줄 ${name(e)}`);
  }
  // 목록 위에 떠서 글자를 가리는 것 (아래 고정 막대는 제외)
  for (const f of all.filter((e) => css(e).position === 'sticky' && e.getBoundingClientRect().bottom > H / 2)) {
    const b = f.getBoundingClientRect();
    const hit = all.find((e) => {
      const r = e.getBoundingClientRect();
      return own(e) && !f.contains(e) && !e.contains(f) && !e.closest('.tabbar, .vq-bar') && r.bottom > b.top + 2 && r.top < b.bottom - 2 && r.right > b.left && r.left < b.right;
    });
    if (hit) out.push(`가려짐 ${name(hit)} ← ${name(f)}`);
  }
  // 아래 고정 버튼은 통째로 화면 안에
  for (const e of document.querySelectorAll('.vq-bar .btn, .vq-bar button')) if (e.getBoundingClientRect().bottom > H + 1) out.push(`화면 밖 버튼 ${name(e)}`);
  return [...new Set(out)];
})();
