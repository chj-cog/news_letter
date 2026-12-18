import { mkdir,writeFile,readFile } from 'node:fs/promises'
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
const stories=process.argv.includes('--reviewed')?JSON.parse(await readFile('output/short.json','utf8')):sample?await edit(items,demo):await edit(await collect())
const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})
const header='## '+(sample?'[예시] ':'')+'AI 뉴스 '+stories.length+'선  ·  '+day
const cards=stories.map((s,i)=>{
  const f=s.facts[0]
  const a=s.sources.find(x=>x.id===f.id)
  return '**'+String(i+1).padStart(2,'0')+'  '+s.title+'**\n'+f.text+'  ['+a.source+'](<'+a.url+'>)'
})
const preview=stories.length?[header,...cards].join('\n\n'):day+' · 새 소식 없음'
const blocks=[preview]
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
    const message=await r.json()
    console.log('Discord POST',r.status,message.id)
    const check=await fetch(webhook+'/messages/'+message.id,{redirect:'error'})
    if(!check.ok || (await check.json()).content!==content) throw Error('발송 후 재조회 불일치. 재발송 전 확인 필요')
    console.log('Discord GET',check.status,'일치')
  }
}
