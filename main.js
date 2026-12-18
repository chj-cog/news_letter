import { mkdir,writeFile } from 'node:fs/promises'
import { collect } from './sources.js'
import { edit } from './editor.js'
import { demo,items } from './demo.js'

const sample=process.argv.includes('--demo')
const sending=!sample && process.argv.includes('--send')
const webhook=process.env.DISCORD_WEBHOOK_URL || ''
if(sending && !/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(webhook)){
  throw Error('DISCORD_WEBHOOK_URL에 Discord에서 복사한 웹훅 URL을 입력하세요.')
}
if(!sample && !process.env.OPENAI_API_KEY) throw Error('OPENAI_API_KEY 필요. 예시는 npm run demo')
const stories=sample?await edit(items,demo):await edit(await collect())
const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
const header=(sample?'[가상 예시] ':'')+day+' · AI 모닝 브리핑'
const digest=stories.map((s,i)=>(i+1)+'. '+s.title).join('\n')||'최근 24시간 수집된 소식이 없습니다.'
function card(s){
  const facts=s.facts.map(f=>'• '+f.text+' ['+(f.id+1)+']').join('\n')
  const links=s.sources.map(a=>'['+(a.id+1)+'] '+a.source+' · '+a.kind+' '+a.url).join('\n')
  return [s.title,facts,'업무 영향  '+s.impact,'체크 포인트  '+s.action,links].join('\n\n')
}
const blocks=[header+'\n\n30초 브리핑\n'+digest,...stories.map(card)]
const preview=blocks.join('\n\n────────────────────────\n\n')
const file='output/'+(sample?'demo':day)
await mkdir('output',{recursive:true})
await writeFile(file+'.txt',preview)
await writeFile(file+'.json',JSON.stringify(stories,null,2))
console.log(preview)
if(sending){
  const url=new URL(webhook)
  url.searchParams.set('wait','true')
  if(blocks.some(b=>b.length>2000)) throw Error('메시지 길이 초과')
  for(const content of blocks){
    const r=await fetch(url,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({content,allowed_mentions:{parse:[]},flags:4})})
    if(!r.ok) throw Error('Discord 전송 실패 HTTP '+r.status)
    await new Promise(resolve=>setTimeout(resolve,1100))
  }
}
