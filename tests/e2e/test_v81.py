"""v8.1: 모든 화면의 글자 잘림·겹침(주소창이 있는 아이폰 높이, 작은 아이폰, 큰 글자), 답한 뒤 다음 버튼과 해설 노출, 뒤로 버튼, 지문 전체 보기"""
import asyncio, os, sys, time
from playwright.async_api import async_playwright
from common import BASE, CHROME, today, Check
from test_v24 import seed

LAYOUT = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "layout.js"), encoding="utf8").read()


def month(st):
    """약 한 달 쓴 기록: 유형별 정답률, 단어 단계, 오답, 성적, 교재 오답이 모두 있게"""
    now = int(time.time() * 1000)
    kinds = [("form", "vocab", 5), ("confuse", "vocab", 5), ("tense", "grammar", 5), ("agreement", "grammar", 5), ("p6vocab", "part6", 6), ("detail", "part7", 7), ("lc2", "listening", 2)]
    st["settings"].update({"level": "mid", "startLevel": "mid", "targetScore": 800, "dailyMinutes": 25, "lastBackup": today(12), "examDate": ""})
    st["attempts"] = [
        {"id": f"m{i}", "date": today(i % 28), "at": now - i * 3600000, "kind": "question", "type": kinds[i % 7][0], "module": kinds[i % 7][1], "part": kinds[i % 7][2],
         "level": "mid", "correct": i % 3 != 0, "timeMs": 18000, "targetMs": 20000, "targetId": f"m{i % 40}", "mode": "daily"}
        for i in range(220)]
    st["studyDays"] = sorted({today(i) for i in range(28) if i % 5})
    st["mocks"] = [{"id": "o1", "date": today(10), "source": "official", "lc": 285, "rc": 250}]
    st["books"] = [{"id": "b1", "book": "기출 1000제 3회", "part": 5, "no": "112", "reason": "grammar", "memo": "", "date": today(2), "resolved": False}]
    for i, w in enumerate(st["words"][:60]):
        w["srs"] = {"box": i % 5 + 1, "due": today(i % 4 - 1)}
        w["lapses"] = i % 3


async def main():
    c = Check()
    opts = {"executable_path": CHROME} if CHROME else {}
    async with async_playwright() as p:
        b = await p.chromium.launch(**opts)
        for w, h, zoom in [(390, 664, 1), (320, 568, 1), (390, 664, 1.15)]:
            size = f"{w}x{h}" + (f" 글자 {round(zoom * 100)}%" if zoom != 1 else "")
            ctx = await b.new_context(viewport={"width": round(w / zoom), "height": round(h / zoom)}, is_mobile=True, has_touch=True, reduced_motion="reduce")
            pg = await ctx.new_page()
            errs, bad = [], []
            vh = round(h / zoom)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))

            async def look(label):
                await pg.wait_for_timeout(150)
                bad.extend(f"{label}: {x}" for x in await pg.evaluate(LAYOUT))

            async def tab(t):
                await pg.click(f"[data-tab={t}]")

            await pg.goto(BASE + "?v81")
            await pg.wait_for_selector(".welcome")
            await look("시작")
            await pg.click("[data-level=high]")
            await look("시작-고름")
            r = await pg.locator("#begin").bounding_box()
            c(r["y"] + r["height"] <= vh, f"{size}: 시작하기 버튼이 늘 보임")
            await pg.click("#begin")
            await pg.wait_for_selector(".score-card")
            await look("홈-처음")

            # 새 단어 → 틀린 답
            await pg.click(".todo-list li:first-child button")
            for _ in range(12):
                if await pg.locator("[data-choice]").count():
                    break
                await look("새 단어")
                await pg.click("[data-act=seen]")
            await look("단어 문제")
            await pg.click("[data-act=dontknow]")
            await look("단어 문제-틀림")
            r = await pg.locator("[data-act=next]").bounding_box()
            c(r["y"] + r["height"] <= vh, f"{size}: 틀린 뒤 '다음'이 스크롤 없이 보임")
            r = await pg.locator(".option.correct").bounding_box()
            c(r["y"] + r["height"] <= vh, f"{size}: 틀린 뒤 정답이 스크롤 없이 보임")
            await pg.click("#quit")

            await seed(pg, month)
            await look("홈")
            await tab("words")
            await look("단어")
            await pg.click("#prog-toggle")
            await pg.click("#add-toggle")
            await pg.click("#word-list li:first-child .row")
            await look("단어-펼침")
            await tab("quiz")
            for t in ["vocab", "grammar", "part6", "part7", "lc"]:
                await pg.click(f"[data-qtab={t}]")
                await look("문제-" + t)
            await tab("notes")
            for t in ["questions", "lc", "words", "book", "done"]:
                await pg.click(f"[data-ntab={t}]")
                await look("오답-" + t)

            # 분석 → 내 목표 → 설정, 뒤로 버튼으로 되돌아오기
            await tab("stats")
            await pg.evaluate("document.querySelector('.more-charts').open=true")
            await look("분석")
            await pg.click("[data-go=me]")
            far = await pg.evaluate("[...document.querySelectorAll('#mePick option')].map(o=>o.value).filter(v=>/^\\d/.test(v)).pop()")
            await pg.select_option("#mePick", far)
            await look("내 목표")
            await pg.click("#btn-settings")
            await look("설정")
            near = await pg.evaluate("[...document.querySelectorAll('#examDate option')].map(o=>o.value).filter(v=>/^\\d/.test(v))[0]")
            await pg.select_option("#examDate", near)  # 접수가 끝난 회차는 이름이 가장 김
            await look("설정-가까운 시험")
            await pg.click("[data-go=scores]")
            await look("성적")
            heads = []
            for _ in range(3):
                await pg.click("#btn-back")
                heads.append(await pg.inner_text("#title"))
            c(heads == ["설정", "내 목표·리포트", "성장 기록"], f"{size}: 뒤로 버튼 {heads}")
            c(await pg.locator("#btn-back.hidden").count() == 1, f"{size}: 탭 화면에는 뒤로 버튼 없음")

            # 문제 풀이: 답한 뒤 해설 첫머리와 정답이 화면 안에
            for t, q in [("vocab", "daily"), ("part6", "p6"), ("part7", "p7")]:
                await tab("quiz")
                await pg.click(f"[data-qtab={t}]")
                await pg.click(f"[data-vq={q}]")
                if await pg.locator(".concept").count():
                    await pg.click(".btn.primary[data-vq]")
                await pg.wait_for_selector("[data-choice]")
                await look("풀이-" + t)
                if t == "part7":
                    c(await pg.locator(".passage.long .passage-more").count() == 1, f"{size}: 긴 지문에 '전체 보기'")
                    await pg.click(".passage-more")
                    full = await pg.evaluate("(()=>{const e=document.querySelector('.p7-passage');return e.scrollHeight-e.clientHeight})()")
                    c(full <= 1, f"{size}: 전체 보기에서 지문이 잘리지 않음")
                    await look("풀이-지문 전체")
                    await pg.click(".passage-more")
                await pg.click("[data-act=dontknow]")
                await pg.wait_for_selector(".vq-bar")
                await pg.wait_for_timeout(500)
                await look("해설-" + t)
                pos = await pg.evaluate("[document.querySelector('.explain-head').getBoundingClientRect().bottom, document.querySelector('.vq-bar').getBoundingClientRect().top, document.querySelector('.study-top').getBoundingClientRect().bottom, document.querySelector('.explain-head').getBoundingClientRect().top]")
                c(pos[0] <= pos[1] and pos[3] >= pos[2] - 1, f"{size}: {t} 답한 뒤 해설 첫머리가 화면 안에")
                if t == "part7":
                    ev = await pg.locator(".explain .clue p").all_inner_texts()
                    c(ev and all(len(x) > 5 for x in ev), f"{size}: 근거 문장을 해설에 바로 보여 줌")
                await pg.click("#quit")

            for q in ["lc1", "lc3"]:
                await tab("quiz")
                await pg.click("[data-qtab=lc]")
                await pg.click(f"[data-lc={q}]")
                await look("듣기-" + q)
                if q == "lc1":
                    await pg.click("[data-lchoice='0']")
                    await pg.wait_for_selector(".explain")
                else:
                    await pg.click("#lc-start")
                    await look("듣기-고르기")
                    for n in (1, 2, 3):
                        await pg.click(f"[data-lq='{n}'][data-c='0']")
                    await pg.click("#lc-grade")
                await look("듣기 해설-" + q)
                await pg.click("#quit")

            c(not bad, f"{size}: 잘리거나 겹친 글자 {bad[:6] or '없음'}")
            c(not errs, f"{size}: 오류 없음 {errs[:2] or ''}")
            await ctx.close()
        await b.close()
    print("실패:", c.fails or "없음")
    sys.exit(1 if c.fails else 0)


asyncio.run(main())
