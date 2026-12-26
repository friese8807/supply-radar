# 수급 레이더

외국인·기관·개인이 사고 있는지 팔고 있는지 보는 웹앱입니다.
주소: https://friese8807.github.io/supply-radar/

| 파일 | 역할 |
| --- | --- |
| `index.html` | 웹앱 화면 (홈 화면에 추가해서 사용) |
| `icon-180-v2.png`, `icon-512-v2.png`, `manifest.json` | 홈 화면 아이콘 |
| `widget.js` | 아이폰 Scriptable 위젯 로더 (처음 한 번만 붙여 넣기) |
| `widget-core.js` | 위젯 본체 — 로더가 실행될 때마다 새로 받아 씀 (작은·중간·큰·잠금 화면) |
| `fetch.cjs`, `watchlist.json` | GitHub Actions가 장중 1분마다 `data` 브랜치의 `data.json`(수급)·`map.json`(시장 지도)을 갱신, 업종 목록 `sectors.json`은 하루 한 번 |
| `detail.cjs` | 시장 지도 종목의 상세 자료(지표·1년 차트·실적·수급·리포트·뉴스·동종업계)를 `detail` 브랜치 `d/코드.json`으로 — 장중 30분마다·마감 뒤 |
| `nas/` | 위 두 가지를 NAS에서 대신 하는 Docker 구성 (NAS가 멈추면 GitHub Actions가 이어받음) |
| `Code.gs` | (선택) Apps Script 데이터 서버 — 연결하면 모든 종목, 15초 간격 |

- 기본 동작: 서버 주소 없이 `watchlist.json`의 종목(삼성전자, SK하이닉스)과 코스피·코스닥을 약 5분 간격으로 표시합니다.
- 종목을 바꾸려면 `watchlist.json`을 고칩니다.
- 실시간에 가깝게 보려면 `Code.gs`를 Apps Script 웹 앱(액세스: 모든 사용자)으로 배포하고, 앱 메뉴의 "데이터 서버 주소"에 붙여 넣습니다.
- 시장 지도: 코스피·코스닥 시가총액 상위 약 300종목, 미국(나스닥·뉴욕) 시총 상위 300종목(업종은 TRBC 경제 부문, 미국 장 시간엔 5분마다 갱신). 업종 칩으로 거르고, 시가총액·거래대금·상승률·하락률 순 Top 30/50/100을 지도나 목록으로 봅니다. 상자 크기는 시총(또는 거래대금)의 제곱근, 색은 그날 등락률(±5%에서 가장 진함)입니다.
- 지도 상자를 누르면 종목 상세가 열립니다: 시세·차트(1일·1개월·3개월·1년), 지표·수급·실적·뉴스·업종 탭.
- 시장 전체 수급은 장중 값, 종목별 수급은 거래일 단위 집계입니다. 금액은 수량 × 종가 추정치입니다.
- 데이터 출처: 네이버 증권. 투자 판단의 참고용입니다.

## NAS에서 수집하기

GitHub Actions 대신 NAS가 자료를 받아 같은 `data`·`detail` 브랜치에 올립니다. 앱 주소와 사용법은 그대로입니다.

1. NAS의 `docker/supply-radar` 폴더에 `nas/`의 파일을 넣고 빈 `data` 폴더를 만듭니다.
2. GitHub → Settings → Developer settings → **Fine-grained tokens**: 저장소는 `supply-radar` 하나만, 권한은 **Contents: Read and write**만.
3. `nas.env.example`을 `nas.env`로 복사해 `GH_TOKEN`을 채웁니다.
4. Container Manager → 프로젝트 → 생성 → 그 폴더 선택. SSH는 `docker compose up -d`.
5. 로그에 `자료 올림`과 `종목 상세 ○○개 올림`이 나오면 끝입니다.

- 받는 간격은 GitHub Actions와 같습니다: 한국 장중 1분, 미국 장중 5분, 종목 상세 30분, 마감 뒤 확정치.
- NAS가 올리는 동안 GitHub Actions는 켜졌다가 바로 끝납니다. NAS가 25분 넘게 멈추면 다음 예약 실행부터 GitHub가 이어받고, NAS가 돌아오면 다시 쉽니다. 예약은 한국 평일 낮과 저녁에만 있어, 밤에 멈추면 다음 날 아침에 이어받습니다.
- `watchlist.json`이나 수집 코드를 GitHub에서 고치면 한 시간 안에 NAS에도 반영됩니다. `nas/run.cjs`를 고쳤을 때만 NAS에 다시 올립니다.
- 토큰이 만료되면 로그에 `올리기` 실패가 나옵니다. `nas.env`를 고치고 프로젝트를 다시 만듭니다(재시작만으로는 새 값이 안 들어감).

## 새 버전 반영

`index.html`을 고쳐 올릴 때는 `index.html`의 `BUILD` 숫자와 `version.txt` 숫자를 같은 새 숫자로 함께 올립니다. 앱이 열리거나 화면으로 돌아올 때 `version.txt`를 확인해 숫자가 다르면 새 버전으로 다시 엽니다.

## 데스크톱 미리보기 (Claude 데스크톱 오른쪽 패널)

```bash
node tools/preview.cjs index.html --out /tmp/preview.html   # 아이폰 틀 · ☀️주간/🌙야간 · 마우스로 끌어서 스크롤 · 서버 없으면 예시 모드
```

자료 파일로 보기는 `--data 자료.json`(서버 응답 흉내), 시각 고정은 `--now 2026-12-03T07:40`. 미리보기 파일은 저장소 밖에 만든다.
도구는 friese-mobile-webapp-kit 스킬의 `scripts/preview.cjs` 와 같다.

## 관심종목 연속 순매수 알림

데이터 서버(Code.gs)가 장 마감 뒤(15:31~16:30, 하루 한 번) 앱이 마지막으로 본 관심종목을 확인해, 외국인이나 기관이 오늘로 3거래일째 연속 순매수가 된 종목을 휴대폰 알림으로 보냅니다(이미 4일째 이상인 종목은 다시 알리지 않음). 일수는 `STREAK_N`. 시험: `node tests/streak.test.cjs`.
