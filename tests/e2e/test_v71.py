"""v7.1: 토익 정기시험 날짜 고르기, 남은 기간에 맞춘 단계·할 일, 접수 마감 알림, 시험 뒤 안내"""
import asyncio, sys, datetime
from playwright.async_api import async_playwright
from common import open_app, Check, today
from idb import GET
from test_v24 import seed


def days_between(a, b):
    return (datetime.date.fromisoformat(b) - datetime.date.fromisoformat(a)).days


async def main():
    c = Check()
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, "v71")
        exams = (await pg.evaluate("fetch('data/exam-dates.json').then(r=>r.json())"))["exams"]
        t = today()
        up = [e for e in exams if e["date"] >= t]
        await seed(pg, lambda st: st["settings"].update({"examDate": "", "dailyMinutes": 25}))

        c(await pg.locator(".dday.add").count() == 1, "홈: 시험일 없으면 점수 카드에 '시험일 고르기'")
        await pg.click(".dday.add")
        await pg.wait_for_selector("#mePick")
        await pg.wait_for_selector("#mePick")
        opts = await pg.locator("#mePick option").all_inner_texts()
        c(any(f"제{up[0]['round']}회" in o for o in opts), f"다가오는 정기시험 목록 ({len(opts)}개 보기)")
        c(any("직접 입력" in o for o in opts), "직접 입력 보기")

        far = next(e for e in up if days_between(t, e["date"]) > 60)
        await pg.select_option("#mePick", far["date"])
        await pg.wait_for_selector(".phase-steps")
        steps = await pg.locator(".phase-steps li b").all_inner_texts()
        c(steps == ["기초 다지기", "실전 연습", "마무리", "시험 직전"], f"단계 표시 {steps}")
        c(await pg.locator(".phase-steps li.on", has_text="기초 다지기").count() == 1, "지금 단계 = 기초 다지기")
        c(await pg.locator(".pace").count() == 1, "목표 속도 판단 표시")
        st = await pg.evaluate(GET)
        c(st["settings"]["examDate"] == far["date"], "시험일 저장")

        # 직접 입력: 10일 뒤 → 마무리
        d10 = (datetime.date.fromisoformat(t) + datetime.timedelta(days=10)).isoformat()
        await pg.select_option("#mePick", "custom")
        await pg.fill("#mePick-date", d10)
        await pg.dispatch_event("#mePick-date", "change")
        await pg.wait_for_timeout(300)
        await pg.click("[data-tab=home]")
        await pg.wait_for_selector(".phase-line")
        pl = await pg.inner_text(".phase-line")
        c("D-10" in pl and "마무리" in pl, f"홈 오늘 할 일 단계: {pl[:24]}")

        # 접수 마감 알림: 시계를 12/30으로 → 제587회(1/16) 정기접수 마감 1/4가 5일 남음
        await pg.clock.set_fixed_time("2026-12-30T10:00:00+09:00")
        await pg.reload()
        await seed(pg, lambda st: st["settings"].update({"examDate": "2027-01-16", "examRegistered": ""}))
        await pg.wait_for_selector(".exam-notice")
        c("제587회 정기접수 마감 D-5" in await pg.inner_text(".exam-notice"), "접수 마감 알림 (7일 안)")
        await pg.click("#exam-registered")
        await pg.wait_for_timeout(300)
        c(await pg.locator(".exam-notice").count() == 0, "'접수했어요' → 알림 사라짐")
        await b.close()
        b, pg, errs = await open_app(p, "v71b")

        # 시험이 지난 뒤
        d_past = (datetime.date.fromisoformat(t) - datetime.timedelta(days=3)).isoformat()
        await seed(pg, lambda st: st["settings"].update({"examDate": d_past}))
        c("시험 수고했어요" in await pg.inner_text("#view"), "시험 뒤: 성적 넣기·다음 시험 안내")
        c(not errs, "콘솔 오류 없음 " + "; ".join(errs[:3]))
        await b.close()
    if c.fails:
        sys.exit(1)


asyncio.run(main())
