# 부산대 밥지도

부산대역 ~ 장전역 맛집 지도. 둘이 기록하고, 공공데이터는 보조로 깔림.

- 지도: MapLibre + OpenFreeMap (키 필요 없음)
- 우리 기록: Supabase. 보기는 누구나, 추가/수정은 관리자 암호 또는 초대 링크. 친구가 저장하면 바로 반영(실시간 구독)
- 가게 상세: 카카오맵 장소 페이지(별점, 후기, 사진)를 패널 안에 띄움. 네이버지도는 외부 삽입을 막아서 링크만
- 코스: 상황별 10곳씩(국물, 고기, 빠른 한 끼, 일식, 중식, 한잔, 디저트, 위생등급, 1호선 추천, 역 앞). 도장 찍으면 지도에 표시, 다 깨면 클리어
- 대표 메뉴 요약: 카카오 분류를 열 때마다 실시간으로 받아 이름 옆에 붙임. 카카오 규정상 검색 결과는 저장하지 않음(장소 ID 만 저장)
- 시간 기준: 교육원(부산대 과학기술연구동)에서 OSM 도보 길로 걸어서 몇 분 (`tools/walk_times.py`)
- 3D 건물: 국토교통부 GIS건물통합정보의 실제 높이, 지상층수로 세움 (`data/buildings.json`, 11,049동). 가게를 고르면 상가정보의 층을 주황으로 칠함
  - OSM 건물은 이 근처 92%가 높이 정보가 없어서(5m 기본값) 안 씀. 범위 밖은 OSM 평면 건물
- 주변 가게: `data/public.json` (공공데이터포털)
  - 소상공인시장진흥공단 상가(상권)정보 2026.09
  - 부산광역시 음식점 위생등급 지정업소 2026.06
  - 부산교통공사 역주변 음식점 2022 (출구 번호, 대표 메뉴)

## 처음 한 번

### Supabase
1. https://supabase.com 에서 새 프로젝트 (Region: Northeast Asia (Seoul))
2. SQL Editor 에 `supabase/schema.sql` 붙여넣기, 맨 아래 `여기에-공유-암호` 를 바꾸고 Run
3. Project Settings > API 에서 Project URL, anon(publishable) key 복사해서 `app.js` 맨 위 `SUPABASE_URL`, `SUPABASE_KEY` 에 넣기
4. 사이트 `연결` > 이름 + 관리자 암호 > `친구 초대 링크 복사` > 친구한테 보내기
   - 친구는 링크 누르고 이름만 입력하면 끝 (Supabase 가입 필요 없음)

암호 바꾸기: SQL Editor 에서 맨 아래 insert 문만 새 암호로 다시 실행. 예전 초대 링크는 막히니 새로 보내기

### 카카오
1. https://developers.kakao.com > 내 애플리케이션 > 애플리케이션 추가
2. 앱 설정 > 플랫폼 > Web 사이트 도메인: `https://wlsgur11.dev`, `http://localhost:8795`
3. 제품 설정 > 카카오맵 사용 설정 ON
4. 앱 키 > JavaScript 키를 `app.js` 맨 위 `KAKAO_KEY` 에 넣기

## 분류

한식, 중식, 일식, 양식, 아시안, 분식, 간식(치킨, 버거, 토스트), 디저트(카페, 빵, 떡, 빙수), 술집

## 공공데이터 새로 받기 (분기마다)

1. 공공데이터포털에서 받기
   - 상가정보 zip: https://www.data.go.kr/data/15083033/fileData.do
   - 위생등급 csv: https://www.data.go.kr/data/15077429/fileData.do
   - 역주변 음식점 csv: https://www.data.go.kr/data/15052631/fileData.do
2. `python tools/build_public.py 상가정보.zip 위생등급.csv 역주변음식점.csv`
3. 커밋, 푸시

## 사진 (한 번만)

호버 카드와 상세 맨 위에 사진. 우리가 올린 사진이 먼저, 없으면 메뉴 종류별 예시 사진(가게 실제 사진 아님).
상세에는 카카오 이미지 검색 썸네일을 "이 가게 참고 사진"으로 작게 같이 띄움.

- 메뉴 예시 사진: `img/menu/*.jpg` 38장 (Openverse 에서 고른 CC BY, CC BY-SA, CC0 사진을 640px 로 줄임)
  - 사진가, 라이선스, 원본 링크는 `data/menu-photos.json`, 상세 사진 아래에도 표시
  - 가게를 어느 사진에 붙일지는 `app.js` 의 `MENU_RULES` (가게 이름, 카카오 분류, 상가정보 업종으로 찾음)

1. 우리 사진: SQL Editor 에 `supabase/photos.sql` 붙여넣고 Run (암호 줄 없음)
2. 참고 사진: Supabase > Edge Functions > Deploy a new function > Via Editor
   - 이름 `photo-search`, 내용은 `supabase/functions/photo-search/index.ts`
   - 함수 설정에서 Verify JWT(Enforce JWT verification) 끄기
   - Edge Functions > Secrets 에 `KAKAO_REST_KEY` = 카카오 앱 REST API 키
3. 카카오 검색 결과는 저장하지 않고, AI 로 고르지 않음(카카오 정책). 규칙으로 고른 썸네일을 그때그때 띄우고 출처를 같이 표시

## 실제 건물 높이, 층수 (한 번만)

3D 지도는 `data/buildings.json`(국토교통부 GIS건물통합정보)이 있으면 그 높이로 세우고, 가게를 고르면 그 층을 주황으로 칠함. 없으면 OSM 건물로 그림.

1. https://www.vworld.kr 가입 > 오픈API > 인증키 발급 (서비스 URL `https://wlsgur11.dev`, 활용 API 에 WFS, 데이터 API 체크)
2. 키를 `tools/.vworld_key` 에 저장 (`.gitignore` 에 있어서 안 올라감)
3. `python tools/buildings.py --peek` 로 필드 확인 뒤 `python tools/buildings.py`
4. 커밋, 푸시

## 로컬에서 보기

```
python -m http.server 8795
```
