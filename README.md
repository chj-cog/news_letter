# AI 모닝 브리핑

국내 개발팀이 최근 24시간에 나온 AI 소식을 최대 다섯 사건으로 읽도록 구성한다. Node.js 22.20 환경에서 개발했다.

## 실행

Windows PowerShell에서 다음 명령을 순서대로 실행한다.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
npm.cmd run demo
```

데모는 가상 기사 세 건과 미리 작성한 모델 응답을 사용한다. output/demo.txt는 독자용이며 demo.json에는 검수에 사용한 인용구도 남는다.

실제 기사로 미리 보려면 .env.example을 .env로 복사하고 OPENAI_API_KEY를 설정한 뒤 `npm.cmd start`를 실행한다. 모델과 대상 독자는 MODEL과 AUDIENCE로 변경한다. 수집 자료가 OpenAI에 전송되고 API 이용료가 발생한다. output 폴더의 한국 날짜별 txt와 json은 같은 날 재실행 시 교체된다.

DISCORD_WEBHOOK_URL 설정 후 `npm.cmd start -- --send`는 새로 수집하고 작성한 결과를 바로 전송한다. 이전 미리보기와 달라질 수 있으며 중복 전송 방지 기능은 없다. 중간에 실패하면 일부 메시지만 남을 수 있다.

## 처리 흐름

1. sources.js가 RSS 다섯 곳과 Hugging Face Daily Papers를 읽는다. 논문은 추천 10개 이상이 대상이다. 추적 파라미터를 지운 URL로 중복을 제거한다.
2. editor.js에서 모델이 제목과 소개글 앞 240자를 비교해 사건당 최대 세 기사를 묶는다. 매체 간 중복 판단은 모델에 의존한다.
3. 선택된 피드 기사만 같은 호스트의 HTTPS 주소에서 읽는다. robots.txt 확인 실패, 리디렉션, 접근 제한, 짧은 본문에는 피드로 대체한다. 원문은 앞 1만 자까지 쓰고 논문은 초록을 사용한다. 60자 미만 자료는 제외한다.
4. 각 사실을 한 출처의 문구와 연결하고 업무 영향과 행동 제안을 분리한다. 코드로 인용구 포함 여부를 검사하고 별도 모델 호출로 근거와 해석을 대조한다. 실패 시 한 번 다시 작성한다. 검수는 자료와의 일치 여부를 다루며 실제 사건의 진위를 보증하지 않는다.
5. main.js가 검수된 제목을 상단 30초 브리핑에 모으고 출처별 사용 자료를 표시한다. 수집된 후보가 모두 탈락하면 발송을 중단한다.

## 예약 실행

로컬 .env는 Git에서 제외한다. GitHub에서는 저장소 Settings → Secrets and variables → Actions에 따로 설정한다.

| 위치 | 이름 | 값 |
|---|---|---|
| Secrets | OPENAI_API_KEY | OpenAI API 키 |
| Secrets | DISCORD_WEBHOOK_URL | 발송할 텍스트 채널의 웹훅 URL |
| Variables | ENABLE_DAILY | true로 설정하면 매일 한국 시각 오전 7시 30분 실행 |
| Variables | ENABLE_DISCORD | true로 설정하면 예약 실행 시 실제 발송 |
| Variables | MODEL, AUDIENCE | 선택 사항. 기본값은 gpt-4.1-mini와 국내 개발팀 |

Discord 채널 편집 → 연동 → 웹후크 → 새 웹후크에서 채널을 확인하고 URL을 복사한다. URL은 비밀로 관리한다.

Actions → Morning AI → Run workflow에서 기본값으로 실행하면 Preview 로그로 확인할 수 있다. 실제 발송을 체크하면 예약 설정과 관계없이 새로 생성한 레터가 즉시 전송된다. 재실행 시 중복 발송될 수 있다. 공개 저장소에서는 실행 로그에 브리핑 내용이 공개될 수 있다.

## 운영 전 확인

실제 기사로 인용 정확성, 사건 중복, 상충 정보 누락을 확인한다. 원문 추출은 페이지 구조에 따라 불완전할 수 있다. 수집 장애가 난 매체는 로그에 남으며 다른 매체로 계속 진행한다. 발행 이력 저장과 사람의 승인 절차는 아직 포함하지 않았다.
