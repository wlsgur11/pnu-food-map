# 부산대 밥지도

부산대역 ~ 장전역 맛집 지도. 둘이 기록하고, 공공데이터는 보조로 깔림.

- 지도: MapLibre + OpenFreeMap (키 필요 없음)
- 우리 기록: `data/places.json`. 페이지에서 저장하면 GitHub API 로 바로 커밋됨
- 실시간: 연결한 상태면 20초마다 다시 읽어서 친구가 저장한 것 반영
- 주변 가게: `data/public.json`. 소상공인시장진흥공단 상가(상권)정보 (공공데이터포털, 2026.09 기준)

## 처음 한 번

1. 레포 Settings > Pages > Branch `main` / `/ (root)` 저장
2. 친구를 Settings > Collaborators 에 초대
3. 각자 토큰 만들기: https://github.com/settings/personal-access-tokens/new
   - Resource owner: 레포 주인 계정
   - Repository access: Only select repositories > 이 레포
   - Permissions: Contents > Read and write
4. 사이트 열고 `연결` 버튼에 토큰 붙여넣기 (토큰은 각자 브라우저에만 저장)

## 분류

한식, 중식, 일식, 양식, 아시안, 분식, 간식(치킨, 버거, 토스트), 디저트(카페, 빵, 떡, 빙수), 술집

## 공공데이터 새로 받기 (분기마다)

1. https://www.data.go.kr/data/15083033/fileData.do 에서 zip 받기
2. `python tools/build_public.py 받은파일.zip`
3. 커밋, 푸시

## 로컬에서 보기

```
python -m http.server 8795
```
