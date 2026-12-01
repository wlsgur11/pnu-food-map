# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

진혁(개발자)과 친구 해린, 둘이 같이 쓰는 맛집 지도. 부산대 주변에서 2~3명이 밥이나 술자리를 고를 때 폰과 PC로 연다. 둘 다 고치고(도장, 별점, 사진), 친구는 초대 링크로 들어온 일반 사용자.

## Product Purpose

부산대역부터 장전역까지 가게를 한눈에 보고 빨리 고르게 해준다. 가본 곳에는 도장을 찍고 별점과 사진을 쌓아서, 둘만의 기록이 점점 진짜 맛집 지도가 되는 게 성공이다.

## Positioning

우리 둘의 기록이 먼저고 공공데이터는 보조다. 상황별 코스(국물, 고기, 한잔 등)를 도장깨기처럼 하나씩 깨고, 시간은 교육원(부산대 과학기술연구동)에서 걸어서 몇 분으로 본다.

## Operating Context

- 고를 때: 지도와 목록, 검색창, 호버 카드(사진, 메뉴, 별점), 코스
- 가게 볼 때: 왼쪽 상세 + 오른쪽 카카오맵 장소 패널(별점, 후기, kanana 요약은 카카오 화면 그대로)
- 다녀와서: 도장, 별 한 번 눌러 별점, 한 줄 평, 사진 올리기
- 둘이 동시에 써도 실시간으로 반영됨

## Capabilities and Constraints

- 정적 사이트(index.html, style.css, app.js, 빌드 없음), GitHub Pages(wlsgur11.dev/pnu-food-map), DB는 Supabase(쓰기는 공유 암호 함수로만)
- 지도: MapLibre + OpenFreeMap, 3D 건물은 국토부 GIS건물통합정보, 가게는 소상공인 상가정보(1,185곳) + 위생등급 + 역주변 맛집
- 카카오: 로컬 API 결과는 장소 ID 말고 저장 금지, 검색 API 결과를 AI 에 넘기기 금지, robots.txt 가 봇 차단. 네이버는 삽입, 긁기 불가. 구글 Places 는 비구글 지도와 같이 못 씀
- 메뉴 예시 사진 38장은 CC 사진(출처 표시 필수, 가게 실제 사진 아님)

## Brand Commitments

- 이름: 부산대 밥지도
- 포인트 색: 부산 도시철도 1호선 주황
- 화면 문구는 짧은 개조식 반말 톤
- 긴 대시, 가운데 점 문자는 쓰지 않음

## Evidence on Hand

- data/public.json, data/buildings.json, data/menu-photos.json, img/menu/
- 우리 기록(Supabase): 가봄 7곳, 가볼 곳 8곳 (2026-12-01)
- 가게 실제 음식 사진은 아직 거의 없음. 지어내지 않음

## Product Principles

1. 우리 기록이 공공데이터보다 먼저 보인다.
2. 고르는 데 필요한 것(메뉴, 거리, 사진, 별점)은 누르기 전에 보인다.
3. 남의 데이터는 규정 안에서만 쓰고, 출처를 밝힌다.
4. 도장과 별점은 놀이처럼 가볍게 남긴다.
