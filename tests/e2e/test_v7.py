"""v7: 내 목표·주간 리포트·배지, 독해 해석(지문 다 푼 뒤), 단어 다른 예문, 늘어난 문제"""
import asyncio, sys, time
from playwright.async_api import async_playwright
from common import open_app, Check
from idb import GET
from test_v24 import seed, today


async def main():
    c = Check()
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, "v7")
        now = int(time.time() * 1000)

        def m(st):
            st["settings"]["targetScore"] = 800
            st["settings"]["examDate"] = today(-60)
            st["settings"]["startLevel"] = "mid"
            # 지난주·이번 주 기록
            st["attempts"] = [{"id": f"a{i}", "date": today(7 + i % 3), "at": now - 900000 + i, "kind": "question", "type": "tense", "module": "grammar",
                               "part": 5, "level": "mid", "correct": i % 3 == 0, "timeMs": 15000, "targetMs": 20000, "targetId": f"g{i}", "mode": "gdaily"} for i in range(15)]
            st["studyDays"] = sorted({today(7 + i % 3) for i in range(15)} | {today(1), today(2), today(3)})
        await seed(pg, m)

        # 분석 탭 → 내 목표·리포트
        await pg.click("[data-tab=stats]")
        await pg.click("[data-go=me]")
        await pg.wait_for_selector(".goal-card")
        v = await pg.inner_text("#view")
        c("800" in v and "D-60" in v, "목표 점수와 D-day")
        c("주간 리포트" in v, "주간 리포트 카드")
        c("배지" in v and "3일 연속" in v, "배지 목록")
        c(await pg.locator(".badge-grid li.got", has_text="3일 연속").count() == 1, "달성 배지 표시 (3일 연속)")
        await pg.click("[data-week='-1']")
        rv = await pg.inner_text(".report-card")
        c("아직 약한 유형" in rv and "시제" in rv, f"지난주 리포트: 약한 유형")
        c(await pg.locator(".report-card [data-vq=type]").count() == 1, "약한 유형 집중 연습 버튼")
        st = await pg.evaluate(GET)
        c(bool(st["settings"].get("reportSeen")), "지난주 리포트 본 기록 → 홈 알림 한 번만")

        # 독해: 해석은 지문의 마지막 문제 뒤에만
        await pg.click("[data-tab=quiz]")
        await pg.click("[data-qtab=part7]")
        await pg.click("[data-vq=p7]")
        await pg.wait_for_selector(".p7-passage")
        total = int((await pg.inner_text(".progress-text")).split("/")[1])
        for i in range(total):
            await pg.click("[data-choice='0']")
            await pg.wait_for_selector(".explain")
            has_ko = await pg.locator(".p7-ko").count()
            if i < total - 1:
                c(has_ko == 0, f"{i + 1}번 뒤 해석 숨김 (다음 문제 답 보호)")
                await pg.click("#vq-next")
            else:
                c(has_ko == 1, "마지막 문제 뒤 지문 해석 보기")
        c(not errs, "콘솔 오류 없음 " + "; ".join(errs[:3]))
        await b.close()
    if c.fails:
        sys.exit(1)


asyncio.run(main())
