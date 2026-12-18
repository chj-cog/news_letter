export const items=[
  ['가상 연구소','모아 API 입력 요금 인하','모아 API의 입력 요금은 다음 달부터 절반으로 내립니다. 출력 요금은 기존 수준을 유지합니다. 적용 대상은 일반 요금제입니다.'],
  ['예시 테크','모아 API 요금 변경 범위','이번 모아 API 가격 인하 대상에서 별도 계약 고객은 제외됩니다. 개별 계약을 맺은 고객은 담당자에게 문의할 수 있습니다.'],
  ['가상 개발팀','로컬 검색 도구 시험판 공개','문서를 외부 서버로 전송하지 않고 검색하는 도구의 시험판이 공개됐습니다. 현재는 텍스트 파일만 지원하며 정식 출시 일정은 미정입니다.']
].map(([source,title,text],id)=>({source,title,text,kind:'예시',url:'https://example.org/'+id}))
export async function demo(task,{articles}){
  if(task==='select') return {groups:[[0,1],[2]]}
  if(task==='verify') return {ok:true}
  const first=articles[0].id===0
  return {
    title:first?'모아 API, 일반 요금제 입력 비용 절반으로 인하':'문서를 기기 안에서 검색하는 도구 시험판 공개',
    facts:articles.map(({id,paragraphs})=>({id,index:0,text:paragraphs[0]})),
    impact:first?'입력량이 많은 문서 분석 서비스일수록 절감 폭이 클 수 있습니다.':'사내 문서의 외부 전송을 줄이는 데 도움이 될 수 있습니다.',
    action:first?'최근 한 달의 입력 비용과 출력 비용을 나눠 절감액을 계산해 보세요.':'팀 문서 중 텍스트 파일의 비중을 확인하세요.'
  }
}
