"""v8: Part 1 사진 묘사. 오늘 할 일 순서, 사진·보기 숨김, 채점과 해석, 실전 6문제, 오답노트, 대본 보기"""
import asyncio, sys
from playwright.async_api import async_playwright
from common import open_app, Check
from idb import GET
from test_v24 import seed


async def main():
    c = Check()
    async with async_playwright() as p:
        b, pg, errs = await open_app(p, "v8")
        await seed(pg, lambda st: None)
        bank = {q["id"]: q for q in await pg.evaluate("fetch('data/part1.json').then(r=>r.json())")}

        async def current():
            src = await pg.get_attribute(".lc-photo", "src")
            return src.split("/")[-1].replace(".webp", "")

        # 문제 탭 → Part 1 실전 6문제
        await pg.click("[data-tab=quiz]")
        await pg.click("[data-qtab=lc]")
        qv = await pg.inner_text("#view")
        c("Part 1 사진" in qv and "0/48문제" in qv, "듣기 영역: Part 1 사진 타일")
        await pg.click("[data-lc=lc1]")
        await pg.wait_for_selector(".lc-photo")
        await pg.wait_for_function("document.querySelector('.lc-photo').naturalWidth>0")
        c(await pg.locator("[data-lchoice]").count() == 4, "보기 A~D 4개")
        c(not (await pg.inner_text(".lc-options")).replace("A", "").replace("B", "").replace("C", "").replace("D", "").strip(), "답하기 전에는 문장 숨김")
        box = await pg.locator("[data-lchoice='3'] .num").bounding_box()
        c(box["y"] + box["height"] < 844, "사진·재생·보기가 한 화면에 들어옴")
        photos, wrong = [], []
        for i in range(6):
            await pg.wait_for_selector("[data-lchoice]:not([disabled])")
            photos.append(await current())
            await pg.click("[data-lchoice='0']")
            await pg.wait_for_selector(".explain")
            if i == 0:
                c(await pg.locator(".lc-opt").count() == 4 and len((await pg.inner_text(".lc-opt >> nth=2")).strip()) > 8, "답한 뒤 문장이 보임")
                last = await pg.locator("[data-lchoice='3']").bounding_box()
                bar = await pg.locator(".vq-bar").bounding_box()
                c(last["y"] + last["height"] <= bar["y"] + 1, f"답한 뒤 네 문장이 한 화면에 보임 ({round(last['y'] + last['height'])}/{round(bar['y'])})")
                c("다시 듣기" in await pg.inner_text("#lc-play"), "답하면 재생이 멈추고 '다시 듣기'로 바뀜")
                c(await pg.locator(".trap").count() == 3, "오답 세 개에 함정 표시")
                c(await pg.locator(".choice-means li").count() == 4, "문장 4개 해석")
            if await pg.locator(".vq-bar [data-lreason]").count():
                wrong.append(photos[-1])
                await pg.click(".vq-bar [data-lreason=trap]")
            else:
                await pg.click("#lc-next")
        await pg.wait_for_selector(".hero.done")
        c(len(set(photos)) == 6, "여섯 사진이 모두 다름")
        st = await pg.evaluate(GET)
        rec = [a for a in st["attempts"] if a.get("type") == "lc1"]
        c(len(rec) == 6 and all(a["part"] == 1 and a["module"] == "listening" for a in rec), "Part 1 기록 6개")
        c(all((bank[a["targetId"]]["photo"] in wrong) == (not a["correct"]) for a in rec), "맞고 틀림이 기록과 같음")
        c("사진 6문제 더" in await pg.inner_text(".hero.done"), "결과: 사진 더 풀기")

        # 오답노트: 작은 사진과 정답 문장
        if wrong:
            c(await pg.locator(".photo-row img").count() == len(wrong), "결과: 틀린 사진 목록")
            await pg.click("[data-go=quiz]")
            await pg.click("[data-tab=notes]")
            await pg.click("[data-ntab=lc]")
            c(await pg.locator(".photo-row img").count() == len(wrong), "오답노트: 틀린 사진")
            await pg.click("[data-lc=lcwrong]")
            await pg.wait_for_selector(".lc-photo")
            c(True, "오답노트에서 다시 듣기")
            await pg.click("#quit")

        # 오늘 할 일: 사진은 이미 6문제 풀어서 응답부터
        await pg.click("[data-tab=home]")
        todo = await pg.inner_text(".todo-list")
        c("사진 2/2" in todo and "응답 0/10" in todo, "오늘 할 일에 사진 몫 반영")
        await pg.click(".todo-list [data-lc=lc2]")
        await pg.wait_for_selector("[data-lchoice]")
        c(await pg.locator(".lc-photo").count() == 0 and await pg.locator("[data-lchoice]").count() == 3, "사진 몫을 다 하면 Part 2부터")
        await pg.click("#quit")

        # 대본 보고 풀면 점수에서 빠짐
        await pg.click("[data-tab=quiz]")
        await pg.click("[data-qtab=lc]")
        await pg.click("[data-lc=lc1]")
        await pg.wait_for_selector("#lc-script")
        await pg.click("#lc-script")
        c(len((await pg.inner_text(".lc-opt >> nth=0")).strip()) > 8, "대본 보기")
        await pg.click("[data-lchoice='1']")
        st = await pg.evaluate(GET)
        c(st["attempts"][-1].get("scripted") is True, "대본 보고 푼 기록 표시")
        c(not errs, f"오류 없음 {errs[:2] or ''}")
        await b.close()
    print("실패:", c.fails or "없음")
    sys.exit(1 if c.fails else 0)


asyncio.run(main())
