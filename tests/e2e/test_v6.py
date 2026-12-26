"""v6: 약점 분석(성장 기록·홈), 교재 오답 기록(오답 탭)"""
import asyncio, sys, time
from playwright.async_api import async_playwright
from common import open_app, Check
from idb import GET
from test_v24 import seed, today


async def main():
    c = Check()
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, "v6")
        now = int(time.time() * 1000)

        def att(i, typ, module, ok, **kw):
            return {"id": f"a{typ}{i}", "date": today(), "at": now - 100000 + i, "kind": "question", "type": typ, "module": module,
                    "part": kw.get("part", 5), "level": "basic", "correct": ok, "timeMs": kw.get("ms", 12000), "targetMs": kw.get("target", 20000),
                    "slow": kw.get("ms", 12000) > kw.get("target", 20000), "targetId": f"x-{typ}{i}", "mode": "daily", **({"reasonTag": kw["r"]} if "r" in kw else {})}

        def m(st):
            st["attempts"] = (
                [att(i, "participle", "grammar", i < 3, r="grammar") for i in range(10)]  # 30%
                + [att(i, "colloc", "vocab", i < 8, ms=25000) for i in range(10)]  # 80%, 느림
                + [att(i, "form", "vocab", i < 2) for i in range(3)]  # 3문제뿐
            )
        await seed(pg, m)

        # 홈: 약점 집중 한 줄
        hv = await pg.inner_text("#view")
        c("약점 집중: 분사" in hv, "홈: 약점 집중 링크 (분사)")

        # 성장 기록: 약점 분석 카드
        await pg.click("[data-tab=stats]")
        await pg.wait_for_selector(".weak-card")
        wv = await pg.inner_text(".weak-card")
        c("오늘 집중할 유형" in wv and "분사" in wv, "약점 분석: 오늘 집중할 유형 = 분사")
        names = await pg.locator(".weak-list li b:not(.rate)").all_inner_texts()
        c(names[:2] == ["분사", "어울리는 단어"], f"약한 유형 순서 {names}")
        c("5문제 미만으로 푼 유형 1개" in wv, "5문제 미만 유형은 판단 보류 안내")
        c("품사·문법이 헷갈려서" in wv, "틀린 이유 TOP")
        c("Part 5" not in wv, "교재 오답이 없으면 파트별 칸은 숨김(아래 파트별 예상 정답과 중복)")
        await pg.click(".focus-box [data-vq=type]")
        await pg.wait_for_selector("[data-choice], .concept-card, .concept")
        txt = await pg.inner_text("#view")
        c("분사" in txt, "버튼 → 분사 연습(또는 개념 카드)으로 이동")

        # 오답 탭: 교재 오답 기록
        await pg.goto(pg.url.split("?")[0] + "?v6b")
        await pg.wait_for_selector(".score-card")
        await pg.click("[data-tab=notes]")
        c("v6에서 추가" not in await pg.inner_text("#view"), "'v6에서 추가' 안내 사라짐")
        await pg.click("[data-ntab=book]")
        await pg.fill("#bk-book", "기출 1000제 3회")
        await pg.select_option("#bk-part", "2")
        await pg.fill("#bk-no", "12")
        await pg.click("[data-breason=trap]")
        await pg.fill("#bk-memo", "Where 질문에 When 답 고름")
        await pg.click("#bk-add")
        await pg.wait_for_selector(".book-item")
        await pg.fill("#bk-no", "15")
        await pg.click("[data-breason=listen]")
        await pg.click("#bk-add")
        await pg.wait_for_function("document.querySelectorAll('.book-item').length === 2")
        c(await pg.input_value("#bk-book") == "기출 1000제 3회", "교재 이름 기억")
        c(await pg.input_value("#bk-part") == "2", "파트 기억")
        bl = await pg.inner_text(".book-list")
        c("Part 2 · 15번" in bl and "함정에 걸려서" in bl and "Where 질문에" in bl, "교재 오답 목록 (최근 것이 위)")
        c("교재 2" in " ".join((await pg.inner_text(".notes-seg")).split()), "탭에 교재 오답 개수")
        await pg.click("[data-bdone]")
        await pg.wait_for_function("document.querySelectorAll('.book-list .book-item').length === 1 || document.querySelector('details.more-charts')")
        c("해결한 교재 오답 1개" in await pg.inner_text("#view"), "해결 → 접힌 목록으로")
        await pg.click(".book-list [data-bdel]")
        await pg.click(".book-list [data-bdel]")
        await pg.wait_for_timeout(300)
        st = await pg.evaluate(GET)
        c(len(st["books"]) == 1 and st["books"][0]["resolved"], "삭제는 두 번 눌러야, 저장 반영")

        # 교재 오답 이유가 약점 분석에 반영
        await pg.click("[data-tab=stats]")
        await pg.wait_for_selector(".weak-card")
        c("교재 오답 1" in await pg.inner_text(".weak-card"), "파트별 정답률에 교재 오답 수")
        c(not errs, "콘솔 오류 없음 " + "; ".join(errs[:3]))
        await b.close()
    if c.fails:
        sys.exit(1)


asyncio.run(main())
