import { XMLParser } from 'fast-xml-parser'
import { load } from 'cheerio'
import robots from 'robots-parser'

const feeds = [
  ['OpenAI','https://openai.com/news/rss.xml'],
  ['Google AI','https://blog.google/innovation-and-ai/technology/ai/rss/'],
  ['TechCrunch','https://techcrunch.com/category/artificial-intelligence/feed/'],
  ['The Verge','https://www.theverge.com/rss/ai-artificial-intelligence/index.xml'],
  ['AI타임스','https://www.aitimes.com/rss/allArticle.xml']
]
const agent = 'MorningBrief'
async function read(url) {
  const r = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{'User-Agent':agent}})
  if (!r.ok) throw Error('HTTP '+r.status)
  return r.text()
}
const clean = value => load(String(value ?? '')).text().replace(/\s+/g,' ').trim()
const list = v => Array.isArray(v) ? v : v ? [v] : []
export function parseFeed(xml,source,feed) {
  const tree = new XMLParser({ignoreAttributes:false,parseTagValue:false, processEntities:false}).parse(xml)
  const items = tree.rss?.channel?.item ?? tree.feed?.entry
  if (!items) throw Error('피드 항목 없음')
  return list(items).flatMap(x=>{
    const link = list(x.link).find(l=>!l['@_rel'] || l['@_rel']==='alternate')
    let u
    try { u = new URL(link?.['@_href'] ?? link) } catch { return [] }
    if (u.protocol!=='https:' || u.host!==new URL(feed).host || u.username || u.password) return []
    u.hash=''
    for(const k of [...u.searchParams.keys()]) if(/^utm_/i.test(k)) u.searchParams.delete(k)
    const content = x['content:encoded'] || x.content || x.summary || x.description
    return [{source,url:u.href,title:clean(x.title?.['#text'] ?? x.title),
      at:Date.parse(x.pubDate || x.published || x.updated), text:clean(content?.['#text'] ?? content).slice(0,1800),kind:'피드'}]
  })
}
export async function collect(now=Date.now()) {
  const results = await Promise.allSettled([
    ...feeds.map(async ([name,url])=>parseFeed(await read(url),name,url)),
    read('https://huggingface.co/api/daily_papers').then(raw=>JSON.parse(raw)
      .filter(x=>x.paper?.upvotes>=10).map(x=>({source:'HF Papers',kind:'초록',
        url:'https://huggingface.co/papers/'+encodeURIComponent(x.paper.id),
        at:Date.parse(x.publishedAt),title:x.title||x.paper.title,text:x.summary||x.paper.summary||''})))
  ])
  const unique = new Map()
  let total=0
  results.forEach((result,i)=>{
    if(result.status==='rejected') return console.warn(feeds[i]?.[0]||'HF Papers',result.reason.message)
    total+=result.value.length
    console.log(feeds[i]?.[0]||'HF Papers','기간 필터 전',result.value.length)
    for(const a of result.value) if(a.title && a.at<=now && now-a.at<=86400000) unique.set(a.url,a)
  })
  if(!total) throw Error('수집 실패 또는 빈 피드')
  return [...unique.values()]
}
const policies = new Map()
export async function enrich(a,get=read) {
  if(a.kind!=='피드') return a
  const policy = new URL('/robots.txt',a.url).href
  try {
    if(!policies.has(policy)) policies.set(policy,robots(policy,await get(policy)))
    if(!policies.get(policy).isAllowed(a.url,agent)) throw Error('원문 접근 제한')
    const $=load(await get(a.url))
    $('aside,nav,script,style,footer,form,[hidden],.related,.advertisement').remove()
    const specific=$('#article-view-content-div,[itemprop="articleBody"],.entry-content,.wp-block-post-content')
    const bodies=specific.length?specific:$('article').length?$('article'):$('main')
    const text=bodies.toArray().map(body=>$(body).find('p').toArray()
      .map(p=>$(p).text().replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'))
      .sort((a,b)=>b.length-a.length)[0]||''
    if(text.length<Math.max(300,a.text.length)) throw Error('본문 부족')
    return {...a,kind:'원문',text:text.slice(0,10000)}
  } catch(e) {
    console.warn(a.source,e.message,'→ 피드 사용')
    return a
  }
}
