def items(count=2):
    return [dict(title=f"가상 모델 {i+1} 공개",source="예시",kind="예시",
                 url=f"https://example.org/{i}",
                 text=f"가상 모델 {i+1}은 기기에서 문서를 검색합니다. 시험판은 텍스트 파일을 지원하며 정식 출시일은 아직 정해지지 않았습니다.")
            for i in range(count)]


def model(task, **data):
    if task=="rank":
        return {"picks":[dict(id=a["id"],event=a["title"],reason="예시",related=[])
                         for a in data["candidates"][:data["n"]]]}
    if task=="verify":
        return dict(ok=True,reason="예시")
    a = data["articles"][0]
    return dict(id=a["id"],title=a["title"],text="기기에서 텍스트 문서를 검색합니다.",
                index=0,impact="외부 전송 감소",action="지원 파일 확인")
