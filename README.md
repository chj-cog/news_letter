# AI 모닝 브리핑

[프로젝트 보고서와 실제 Discord 발행 화면](REPORT.md)

실행 시 output 폴더의 날짜별 .audit.json에 선별 단계별 후보와 선정 사유, 검수 판정과 재작성 이력을 저장한다. 공개 저장소에는 보고서용 발췌본만 올린다.

Python 3.12와 LangGraph로 최근 24시간의 AI 소식을 최대 다섯 건까지 정리한다. 기존 JavaScript 파일은 legacy-js에 보관했다.

## 로컬 실행

기존 .env는 그대로 사용한다. 새 환경에서는 .env.example을 .env로 복사하고 OPENAI_API_KEY를 입력한다. MODEL과 AUDIENCE의 기본값은 gpt-4.1-mini와 국내 개발팀이다. SKIP_TOPICS에 제외 주제를 적을 수 있다.

Windows에서 처음 설치할 때는 다음 명령을 실행한다.

~~~powershell
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
~~~

| 명령 | 동작 |
|---|---|
| .venv\Scripts\python.exe -X utf8 -m unittest -v | 외부 호출 없는 테스트 |
| .venv\Scripts\python.exe -X utf8 main.py --demo | 가상 기사로 실행 |
| .venv\Scripts\python.exe -X utf8 main.py | 실제 기사 미리보기 |
| .venv\Scripts\python.exe -X utf8 main.py --send | 새로 생성해 Discord에 실제 발송 |
| .venv\Scripts\python.exe -X utf8 main.py --reviewed --send | output/short.json에 따로 저장한 검토본 발송 |

실제 생성은 OpenAI에 수집 자료를 보내며 비용이 발생한다. output 폴더에 날짜별 txt와 json을 저장한다. 같은 날 재실행하면 교체되며 중복 발송 방지 기능은 없다.

## LangGraph 노드

1. collect는 RSS 다섯 곳과 Hugging Face Daily Papers에서 최근 24시간 소식을 모은다. 논문은 추천 10개 이상으로 제한하고 추적 변수를 제거한 URL로 중복을 거른다.
2. select는 최대 40건씩 비교해 묶음마다 최대 8건을 남긴다. 본선에서 예선 통과 기사만 비교해 최대 5개 사건을 선정한다. 각 선택에는 기사 번호, 사건명, 선정 이유, 관련 기사 번호가 포함된다.
3. report는 robots.txt 확인 후 대표 기사와 관련 기사 원문을 읽는다. 추출 실패 시 피드로 대체한다. 모델은 제목, 핵심 문장, 근거 문단 번호, 업무 영향, 행동 제안을 반환한다.
4. verify는 인용 문단을 코드로 가져오고 별도 모델 호출로 내용과 중복을 확인한다. 실패 시 report로 돌아가 한 번 재작성한다. 빈자리는 본선 잔여 후보로 최대 네 차례 보충한다. 모두 탈락하면 발송을 중단한다.
5. publish는 번호, 제목, 핵심 한 문장, 매체 링크와 팀에 미칠 영향을 한 메시지에 담는다. 발송 후 메시지를 재조회한다. 수집 기사가 없으면 모델을 호출하지 않고 소식 없음으로 처리한다.

## GitHub Actions

Settings → Secrets and variables → Actions에서 OPENAI_API_KEY와 DISCORD_WEBHOOK_URL을 Secrets에 등록한다. 로컬 .env는 전송되지 않는다.

- main 푸시 시 테스트와 데모만 실행한다.
- Actions → Morning AI → Run workflow는 기본 미리보기다. 발송 옵션을 선택하면 실제 전송한다.
- Variables의 ENABLE_DAILY가 true이면 매일 한국 시각 오전 7시 30분에 예약 실행한다. ENABLE_DISCORD도 true이면 발송한다.
- 공개 저장소에서는 실행 로그의 미리보기가 공개될 수 있다.
