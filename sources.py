import calendar
import re
import time
from functools import lru_cache
from urllib.parse import urlsplit, parse_qsl, urlencode, quote
from urllib.robotparser import RobotFileParser

import feedparser
import requests
from bs4 import BeautifulSoup

FEEDS = {
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google AI": "https://blog.google/innovation-and-ai/technology/ai/rss/",
    "TechCrunch": "https://techcrunch.com/category/artificial-intelligence/feed/",
    "The Verge": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    "AI타임스": "https://www.aitimes.com/rss/allArticle.xml",
}
AGENT = "MorningBrief"


def get(url):
    r = requests.get(url, headers={"User-Agent": AGENT}, timeout=12, allow_redirects=False)
    if r.status_code != 200:
        raise ValueError(f"HTTP {r.status_code}")
    return r.content


def rss(name, url):
    feed = feedparser.parse(get(url))
    if not feed.entries:
        raise ValueError("빈 피드")
    for entry in feed.entries:
        link = urlsplit(entry.get("link", ""))
        date = entry.get("published_parsed") or entry.get("updated_parsed")
        if not date or link.scheme != "https" or link.netloc != urlsplit(url).netloc:
            continue
        params = [(k,v) for k,v in parse_qsl(link.query) if not k.lower().startswith("utm_")]
        address = link._replace(query=urlencode(params), fragment="").geturl()
        html = next((c.value for c in entry.get("content", []) if c.get("value")), entry.get("summary",""))
        text = BeautifulSoup(html, "html.parser").get_text(" ", strip=True)
        yield dict(source=name, title=entry.get("title"), url=address, at=calendar.timegm(date),
                   text=text[:1800], kind="피드")


def papers():
    import json
    from datetime import datetime
    for row in json.loads(get("https://huggingface.co/api/daily_papers")):
        p = row["paper"]
        if (p.get("upvotes") or 0) >= 10:
            yield dict(source="HF Papers", title=row.get("title") or p["title"],
                       at=datetime.fromisoformat(row["publishedAt"]).timestamp(),
                       url="https://huggingface.co/papers/"+quote(p["id"],safe=""),
                       text=row.get("summary") or p.get("summary") or "", kind="초록")


def collect(hours=24):
    now, unique, working = time.time(), {}, 0
    for name, stream in [(n,rss(n,u)) for n,u in FEEDS.items()] + [("HF Papers",papers())]:
        try:
            for item in stream:
                if item["title"] and 0 <= now-item["at"] <= hours*3600:
                    unique[item["url"]] = item
            working += 1
        except Exception as exc:
            print(name, "수집 실패", type(exc).__name__)
    if not working:
        raise RuntimeError("전체 수집 실패")
    return list(unique.values())


@lru_cache(maxsize=16)
def policy(origin):
    rules = RobotFileParser()
    rules.parse(get(origin+"/robots.txt").decode("utf-8","replace").splitlines())
    return rules


def extract(html):
    doc = BeautifulSoup(html, "html.parser")
    for tag in doc.select("aside,nav,script,style,footer,form,[hidden],.related,.advertisement"):
        tag.decompose()
    bodies = (doc.select('#article-view-content-div,[itemprop="articleBody"],.entry-content,.wp-block-post-content')
              or doc.select("article") or doc.select("main"))
    return max(("\n".join(re.sub(r"\s+", " ", p.get_text()).strip() for p in body.select("p"))
                for body in bodies), key=len, default="")


def enrich(item):
    if item["kind"] != "피드":
        return item
    url = item["url"]
    try:
        if policy("https://"+urlsplit(url).netloc).can_fetch(AGENT,url):
            text = extract(get(url))
            if len(text) >= max(300,len(item["text"])):
                return dict(item, text=text[:10000], kind="원문")
    except Exception as exc:
        print(item["source"], type(exc).__name__)
    print(item["source"], "피드 사용")
    return item
