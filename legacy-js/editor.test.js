import test from 'node:test'
import assert from 'node:assert/strict'
import {edit} from './editor.js'
import {parseFeed,enrich} from './sources.js'
import {items,demo} from './demo.js'

test('같은 사건 병합, 출처 연결 및 빈 입력',async()=>{
  const stories=await edit(items,demo)
  assert.deepEqual(stories.map(s=>s.sources.length),[2,1])
  assert.deepEqual(await edit([]),[])
})
test('거짓 인용은 두 번 실패하면 제외',async()=>{
  let count=0
  await assert.rejects(edit(items,async(task,input)=>{
    const out=await demo(task,input)
    if(task==='write'){count++;out.facts[0].index=9999}
    return out
  }),/검수 통과/)
  assert.equal(count,4)
})
test('후보가 부족하면 남은 기사에서 추가 선별',async()=>{
  const stories=await edit(items,(task,input)=>task==='select'
    ?{groups:[[input.candidates[0].id]]}:demo(task,input))
  assert.deepEqual(stories.map(s=>s.sources[0].id),[0,1,2])
})
test('관련 기사보다 본문 전용 영역 우선',async()=>{
  const a=await enrich({kind:'피드',url:'https://example.net/news',text:'소개'},
    async url=>url.endsWith('robots.txt')?'User-agent: *\nAllow: /':'<article>광고</article><div id="article-view-content-div"><p>'+'뉴스'.repeat(200)+'</p></div>')
  assert.equal(a.kind,'원문')
  assert.equal(a.text,'뉴스'.repeat(200))
})
test('검수 거절 후 재작성',async()=>{
  let n=0
  const stories=await edit(items,(task,input)=>task==='verify'?{ok:++n>1}:demo(task,input))
  assert.equal(n,3)
  assert.equal(stories.length,2)
})
test('Atom 링크 및 본문 추출, 접근 제한 시 피드 유지',async()=>{
  const [a]=parseFeed('<feed><entry><title>시험</title><link href="https://example.org/story?utm_id=1"/><summary>요약</summary></entry></feed>','시험','https://example.org/rss')
  assert.equal(a.url,'https://example.org/story')
  const get=async url=>url.endsWith('robots.txt')?'User-agent: *\nDisallow: /private':'<article><p>'+'본문'.repeat(200)+'</p></article>'
  assert.equal((await enrich(a,get)).kind,'원문')
  assert.equal((await enrich({...a,url:'https://example.org/private'},get)).kind,'피드')
})
