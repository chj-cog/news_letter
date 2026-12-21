import argparse
import json
import os
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path

import requests
from dotenv import load_dotenv

from editor import build


def render(stories, day, demo=False):
    if not stories:
        return day+" · 새 소식 없음"
    blocks = [f"## {'[예시] ' if demo else ''}AI 뉴스 {len(stories)}선  ·  {day}"]
    for n, story in enumerate(stories,1):
        fact = story["facts"][0]
        a = next(x for x in story["sources"] if x["id"]==fact["id"])
        blocks.append(f"**{n:02}  {story['title']}**\n{fact['text']}  [{a['source']}](<{a['url']}>)")
        if story.get("impact"):
            blocks[-1] += "\n↳ **팀에 미칠 영향** "+story["impact"]
    return "\n\n".join(blocks)


def deliver(url,content):
    if len(content)>2000:
        raise ValueError("Discord 메시지 길이 초과")
    try:
        response = requests.post(url,params={"wait":"true"},timeout=20,allow_redirects=False,
            json={"content":content,"allowed_mentions":{"parse":[]},"flags":4})
        if response.status_code!=200:
            raise RuntimeError(f"Discord 전송 실패 HTTP {response.status_code}")
        mid = response.json()["id"]
        check = requests.get(url+"/messages/"+mid,timeout=20,allow_redirects=False)
        if check.status_code!=200 or check.json()["content"]!=content:
            raise RuntimeError("전송 후 확인 실패. 재발송 전 채널 확인 필요")
        print("Discord 확인 완료",mid)
    except (requests.RequestException,ValueError,KeyError):
        raise RuntimeError("Discord 통신 오류. 재발송 전 채널 확인 필요") from None


def main():
    load_dotenv()
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--demo",action="store_true")
    mode.add_argument("--reviewed",action="store_true")
    parser.add_argument("--send",action="store_true")
    args = parser.parse_args()
    webhook = os.getenv("DISCORD_WEBHOOK_URL","")
    if args.send and (args.demo or not re.fullmatch(r"https://discord\.com/api/webhooks/\d+/[\w-]+",webhook)):
        parser.error("데모 발송 불가 또는 웹훅 설정 오류")
    day = datetime.now(timezone(timedelta(hours=9))).date().isoformat()
    out = Path("output")
    out.mkdir(exist_ok=True)

    def publish(state):
        stories = state.get("verified",[])
        preview = render(stories,day,args.demo)
        path = out/("demo" if args.demo else day)
        if "audit" in state:
            path.with_suffix(".audit.json").write_text(json.dumps(state["audit"],ensure_ascii=False,indent=2),encoding="utf-8")
        path.with_suffix(".txt").write_text(preview,encoding="utf-8")
        path.with_suffix(".json").write_text(json.dumps(stories,ensure_ascii=False,indent=2),encoding="utf-8")
        print(preview)
        if args.send:
            deliver(webhook,preview)
        return {"preview":preview}

    if args.reviewed:
        publish({"verified":json.loads((out/"short.json").read_text(encoding="utf-8"))})
    elif args.demo:
        from demo import model, items
        build(publish,model,items).invoke({})
    else:
        if not os.getenv("OPENAI_API_KEY"):
            parser.error("OPENAI_API_KEY 필요")
        build(publish).invoke({})


if __name__=="__main__":
    main()
