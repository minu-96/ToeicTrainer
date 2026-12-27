"""v7.2: 화면 디자인. 가로 넘침, 문제 탭 한 줄, 시작 버튼 노출, 채점 표시, 글자 대비(밝은 화면·어두운 화면)"""
import asyncio, os, sys
from playwright.async_api import async_playwright
from common import BASE, CHROME, today, Check
from idb import GET, PUT

# 화면에 보이는 글자의 대비가 4.5:1(큰 글자 3:1) 아래인 것 찾기. 흐리게 한 보기·꺼진 버튼은 제외
LOW = """()=>{
  const lin=c=>{c/=255;return c<=.03928?c/12.92:((c+.055)/1.055)**2.4};
  const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const rgba=s=>{cv.clearRect(0,0,1,1);cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
  const L=c=>.2126*lin(c[0])+.7152*lin(c[1])+.0722*lin(c[2]);
  const out=[];
  for(const el of document.querySelectorAll('body *')){
    if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    if(el.closest('svg,.sr,option,#toast,.option.dim,[disabled],mark,.clue')||!el.checkVisibility({checkOpacity:true}))continue;
    const r=el.getBoundingClientRect(); if(r.width<2||r.height<2)continue;
    let bg=null; for(let e=el;e;e=e.parentElement){const c=rgba(getComputedStyle(e).backgroundColor);if(c[3]>.95){bg=c;break}}
    if(!bg)continue;
    const cs=getComputedStyle(el),fg=rgba(cs.color),a=L(fg),b=L(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    const big=parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.6&&+cs.fontWeight>=700);
    if(k<(big?3:4.5))out.push(el.textContent.trim().slice(0,16)+' '+k.toFixed(2));
  }
  return [...new Set(out)]}"""


async def main():
    c = Check()
    opts = {"executable_path": CHROME} if CHROME else {}
    async with async_playwright() as p:
        b = await p.chromium.launch(**opts)
        for w, h, scheme in [(390, 844, "light"), (390, 844, "dark"), (340, 640, "light")]:
            name = f"{w}x{h} {'어두운' if scheme == 'dark' else '밝은'} 화면"
            ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=True, has_touch=True, color_scheme=scheme, reduced_motion="reduce")
            pg = await ctx.new_page()
            errs, wide, low = [], [], []
            pg.on("pageerror", lambda e: errs.append(str(e)))

            async def look(label):
                await pg.wait_for_timeout(120)
                over = await pg.evaluate("document.documentElement.scrollWidth-window.innerWidth")
                if over > 0:
                    wide.append(f"{label} {over}px")
                low.extend(f"{label}: {x}" for x in await pg.evaluate(LOW))

            await pg.goto(BASE + "?v72")
            await pg.wait_for_selector(".welcome")
            await pg.wait_for_timeout(500)
            await look("시작")
            before = await pg.locator(".omr-scale .on").count()
            await pg.click("[data-level=mid]")
            c(await pg.locator(".level.on").count() == 1 and await pg.locator(".omr-scale .on").count() != before, f"{name}: 점수대를 고르면 목표 점수 칸이 바뀜")
            await look("시작-고름")
            await pg.click("#begin")
            await pg.wait_for_selector(".score-card")
            cta = await pg.locator(".hero.today > .btn.primary").bounding_box()
            bar = await pg.locator(".tabbar").bounding_box()
            c(cta["y"] + cta["height"] <= bar["y"] + 1, f"{name}: 홈 시작 버튼이 스크롤 없이 보임")
            await look("홈")
            await pg.click(".todo-list li:first-child button")
            await look("새 단어")
            await pg.click("#quit")
            for t in ["words", "notes", "stats", "quiz"]:
                await pg.click(f"[data-tab={t}]")
                await look(t)
            tops = await pg.evaluate("[...document.querySelectorAll('[data-qtab]')].map(b=>Math.round(b.getBoundingClientRect().top))")
            c(len(tops) == 5 and len(set(tops)) == 1, f"{name}: 문제 탭 5개가 한 줄")
            for t in ["grammar", "part6", "part7", "lc", "vocab"]:
                await pg.click(f"[data-qtab={t}]")
                await look(t)
            await pg.click("#btn-settings")
            await look("설정")
            await pg.click("[data-go=scores]")
            await look("성적 기록")

            # 문제 하나를 틀릴 때까지: 칸 표시와 채점 표시
            await pg.click("[data-tab=quiz]")
            await pg.click("[data-vq=daily]")
            await pg.wait_for_selector("[data-choice]")
            c(await pg.locator(".marks .cur").count() == 1, f"{name}: 지금 문제 칸 표시")
            await look("풀이")
            for _ in range(9):
                await pg.click("[data-choice='0']")
                await pg.wait_for_selector(".explain")
                await pg.wait_for_timeout(450)
                if await pg.locator(".explain.ng").count():
                    break
                await pg.click("#vq-next")
                await pg.wait_for_selector("[data-choice]:not([disabled])")
            c(await pg.locator(".marks .ng").count() == 1 and await pg.locator(".option.wrong").count() == 1 and await pg.locator(".option.correct").count() == 1, f"{name}: 틀린 칸 빗금, 정답 칸 동그라미")
            r = await pg.locator(".option.correct").bounding_box()
            c(r["y"] >= 0 and r["y"] < h, f"{name}: 답한 뒤 정답 보기가 화면 안에 있음")
            await look("해설")
            c(await pg.evaluate("document.fonts.check('18px \"Exam Serif\"')"), f"{name}: 시험지 글꼴")
            c(not wide, f"{name}: 가로 넘침 없음 {wide or ''}")
            c(not low, f"{name}: 글자 대비 {low[:8] or '통과'}")
            c(not errs, f"{name}: 오류 없음 {errs[:2] or ''}")
            await ctx.close()
        await b.close()
    print("실패:", c.fails or "없음")
    sys.exit(1 if c.fails else 0)


asyncio.run(main())
