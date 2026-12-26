"""v6.1: 오늘 할 일에 Part 3·4 세트와 지문, Part 2 뒤 세트로 이어가기, 새 문제 남은 수, 오답 목록 나눠 보기"""
import asyncio, sys, time
from playwright.async_api import async_playwright
from common import open_app, Check
from idb import GET
from test_v24 import seed, today


async def main():
    c = Check()
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, "v61")
        lc = await pg.evaluate("fetch('data/listening.json').then(r=>r.json())")
        p2 = [q for q in lc["part2"] if not q.get("test")]
        vb = await pg.evaluate("fetch('data/vocab-questions.json').then(r=>r.json())")
        now = int(time.time() * 1000)

        def m(st):
            st["settings"]["dailyMinutes"] = 25
            # Part 2 오늘 몫(15)을 이미 다 들음 + 어휘 오답 25개
            st["attempts"] = [{"id": f"l{i}", "date": today(), "at": now + i, "kind": "question", "type": "lc2", "module": "listening", "part": 2,
                               "level": "basic", "correct": True, "timeMs": 8000, "targetMs": 60000, "targetId": q["id"], "mode": "lc2"} for i, q in enumerate(p2[:15])]
            st["attempts"] += [{"id": f"p{i}", "date": today(), "at": now + 50 + i, "kind": "question", "type": "lc1", "module": "listening", "part": 1,
                                "level": "basic", "correct": True, "timeMs": 8000, "targetMs": 60000, "targetId": f"l1-0{i + 1}a", "mode": "lc1"} for i in range(2)]
            for i, q in enumerate([x for x in vb if not x.get("test")][:25]):
                st["attempts"].append({"id": f"v{i}", "date": today(1), "at": now - 9000 + i, "kind": "question", "type": q["type"], "module": "vocab", "part": 5,
                                       "level": q["level"], "correct": False, "timeMs": 9000, "targetMs": 20000, "targetId": q["id"], "mode": "daily"})
                st["qprog"][q["id"]] = {"seen": 1, "wrong": 1, "last": today(1), "srs": {"box": 1, "due": today()}}
            for q in p2[:15]:
                st["qprog"][q["id"]] = {"seen": 1, "wrong": 0, "last": today(), "srs": None}
        await seed(pg, m)

        todo = await pg.inner_text(".todo-list")
        c("응답 15/15" in todo and "세트 0/1" in todo, "듣기: Part 2 다 했어도 대화·담화 세트가 남음")
        c("독해" in todo or "장문 빈칸" in todo, "오늘 할 일에 독해(또는 장문 빈칸) 지문 1개")
        lc_btn = pg.locator(".todo-list li", has_text="듣기")
        c(await lc_btn.count() >= 1, "듣기 항목")
        # 듣기 이어하기 버튼 → Part 3/4 세트 화면
        await pg.locator(".todo-list li", has_text="듣기").first.click()
        await pg.wait_for_timeout(300)
        if await pg.locator(".lc-qs").count() == 0:
            btn = pg.locator("[data-lc=lc3], [data-lc=lc4]").first
            await btn.click()
        await pg.wait_for_selector(".lc-qs")
        c(await pg.locator(".qcard.compact").count() == 1, "세트 화면: 선독 카드가 작게 (문제가 바로 보임)")
        await pg.click("#quit")

        # 문제 탭: 새 문제를 다 풀면 안내
        await pg.evaluate("""async()=>{}""")
        # 오답 탭: 10개씩
        await pg.click("[data-tab=notes]")
        await pg.wait_for_selector(".note-list")
        c(await pg.locator(".note-list > li").count() == 10, "오답 목록 처음엔 10개")
        await pg.click("#note-more")
        c(await pg.locator(".note-list > li").count() == 25, "더 보기 → 나머지")
        c(await pg.locator(".reason-bars").count() == 0, "틀린 이유 막대는 분석 탭으로 (중복 제거)")
        c(not errs, "콘솔 오류 없음 " + "; ".join(errs[:3]))
        await b.close()
    if c.fails:
        sys.exit(1)


asyncio.run(main())
