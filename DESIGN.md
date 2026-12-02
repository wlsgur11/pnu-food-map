---
name: 부산대 밥지도
description: 부산대역에서 장전역까지, 둘이 같이 채우는 맛집 지도
colors:
  line1-orange: "#f06a00"
  line1-orange-press: "#e26300"
  tint: "#c25000"
  tint-press: "#b04800"
  tint-ink: "#8f3d00"
  tint-wash: "rgba(240, 106, 0, .12)"
  ink: "#1c1c1e"
  ink-2: "#3a3a3c"
  mute: "#636369"
  gray-mark: "rgba(60, 60, 67, .3)"
  star-empty: "rgba(60, 60, 67, .18)"
  line: "rgba(60, 60, 67, .14)"
  fill: "rgba(118, 118, 128, .12)"
  fill-2: "rgba(118, 118, 128, .2)"
  glass: "rgba(255, 255, 255, .5)"
  glass-row: "rgba(255, 255, 255, .62)"
  glass-thick: "rgba(255, 255, 255, .82)"
  glass-dark: "rgba(28, 28, 30, .8)"
  surface-solid: "#ffffff"
  page: "#eceee9"
  stamp-red: "#d1342b"
  live-green: "#1f9d55"
  nearby-gray: "#6f7580"
  nearby-gray-3d: "#7a818c"
  map-paper: "#f0f0eb"
  map-building: "#e2e1da"
  map-campus: "#e3e8ef"
  map-park: "#dde7d4"
  map-water: "#c3d6e2"
typography:
  numeral:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "48px"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.045em"
    fontFeature: "tnum"
  display:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "32px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.12
    letterSpacing: "-0.03em"
  stat:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  kpi:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  cta:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "19px"
    fontWeight: 700
  title:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  button:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "15px"
    fontWeight: 600
  body:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label-lg:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "13.5px"
    fontWeight: 600
  label:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "13px"
    fontWeight: 600
  caption:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
  micro:
    fontFamily: "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif"
    fontSize: "11.5px"
    fontWeight: 500
  mono:
    fontFamily: "ui-monospace, 'SF Mono', Consolas, monospace"
    fontSize: "12.5px"
    fontWeight: 500
rounded:
  capsule: "999px"
  sheet: "28px"
  card: "20px"
  group: "16px"
  inset: "14px"
  field: "12px"
  stamp: "8px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "22px"
components:
  sheet:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.sheet}"
    width: "440px"
  sheet-phone-max:
    backgroundColor: "{colors.glass-thick}"
  button:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.tint}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    height: "44px"
    padding: "0 20px"
  button-hover:
    backgroundColor: "{colors.fill-2}"
  button-primary:
    backgroundColor: "{colors.tint}"
    textColor: "{colors.surface-solid}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    height: "44px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.tint-press}"
  button-cta:
    backgroundColor: "{colors.line1-orange}"
    textColor: "{colors.surface-solid}"
    typography: "{typography.cta}"
    rounded: "{rounded.capsule}"
    height: "44px"
  button-cta-hover:
    backgroundColor: "{colors.line1-orange-press}"
  button-danger:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.stamp-red}"
  button-danger-armed:
    backgroundColor: "{colors.stamp-red}"
    textColor: "{colors.surface-solid}"
  button-back:
    backgroundColor: "{colors.glass-thick}"
    textColor: "{colors.tint}"
    rounded: "{rounded.capsule}"
    height: "40px"
    padding: "0 16px 0 12px"
  button-back-hover:
    backgroundColor: "{colors.surface-solid}"
  segmented:
    backgroundColor: "{colors.fill}"
    rounded: "{rounded.capsule}"
    padding: "3px"
  segmented-item:
    textColor: "{colors.ink-2}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.capsule}"
    height: "32px"
  segmented-item-selected:
    backgroundColor: "{colors.surface-solid}"
    textColor: "{colors.ink}"
  chip:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.capsule}"
    height: "30px"
    padding: "0 12px"
  chip-hover:
    backgroundColor: "{colors.fill-2}"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface-solid}"
  search-capsule:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.ink}"
    rounded: "{rounded.capsule}"
    height: "48px"
    padding: "0 18px 0 46px"
  search-capsule-focus:
    backgroundColor: "{colors.glass-thick}"
  input-field:
    backgroundColor: "{colors.glass-row}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    height: "44px"
    padding: "0 14px"
  input-field-focus:
    backgroundColor: "{colors.surface-solid}"
  list-group:
    backgroundColor: "{colors.glass-row}"
    rounded: "{rounded.group}"
  list-row:
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "11px 16px"
  list-row-selected:
    backgroundColor: "{colors.tint-wash}"
  rank-visited:
    backgroundColor: "{colors.line1-orange}"
    textColor: "{colors.surface-solid}"
    rounded: "{rounded.capsule}"
    size: "26px"
  rank-wish:
    textColor: "{colors.tint}"
    rounded: "{rounded.capsule}"
    size: "26px"
  badge:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.capsule}"
    height: "28px"
    padding: "0 11px"
  notice:
    backgroundColor: "{colors.tint-wash}"
    textColor: "{colors.tint-ink}"
    rounded: "{rounded.inset}"
    padding: "12px 14px"
  stamp:
    textColor: "{colors.stamp-red}"
    rounded: "{rounded.stamp}"
    width: "48px"
    height: "30px"
  stamp-button:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.stamp-red}"
    rounded: "{rounded.capsule}"
    height: "32px"
    padding: "0 12px"
  hover-card:
    backgroundColor: "{colors.glass-thick}"
    rounded: "18px"
    padding: "12px 14px"
    width: "260px"
  toast:
    backgroundColor: "{colors.glass-dark}"
    textColor: "{colors.surface-solid}"
    rounded: "{rounded.capsule}"
    padding: "12px 20px"
  toast-error:
    backgroundColor: "rgba(209, 52, 43, .9)"
  map-pin:
    backgroundColor: "{colors.line1-orange}"
    textColor: "{colors.surface-solid}"
    rounded: "{rounded.capsule}"
    size: "30px"
  map-pin-wish:
    backgroundColor: "{colors.surface-solid}"
    rounded: "{rounded.capsule}"
    size: "16px"
  course-pin:
    backgroundColor: "{colors.surface-solid}"
    textColor: "{colors.tint}"
    rounded: "{rounded.capsule}"
    size: "26px"
  course-pin-visited:
    backgroundColor: "{colors.line1-orange}"
    textColor: "{colors.surface-solid}"
  nearby-dot:
    backgroundColor: "{colors.nearby-gray}"
    rounded: "{rounded.capsule}"
  station-label:
    backgroundColor: "rgba(255, 255, 255, .78)"
    textColor: "{colors.ink}"
    rounded: "{rounded.capsule}"
    padding: "3px 11px 3px 3px"
  map-control-group:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.group}"
  kakao-panel:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.sheet}"
    width: "440px"
---

# Design System: 부산대 밥지도

## Overview

**Creative North Star: "지도 위의 유리판"**

지도가 화면 전체. 조작은 전부 그 위에 뜬 반투명 유리판. 왼쪽 시트, 위 가운데 검색 캡슐, 오른쪽 위 지도 컨트롤, 호버 카드, 토스트까지 뒤 지도가 흐리게 비친다. iOS Liquid Glass 재료(흰 유리, 위쪽 빛 반사 테두리, 부드러운 그림자, 회색 채움 세그먼트)를 웹으로 옮김.

밀도는 조작 화면 기준. 목록 한 줄은 15px 이름 + 12.5px 보조 줄. 누르는 것은 30~48px 캡슐. 바탕은 잉크, 회색, 흰 유리. 색은 뜻이 있을 때만: 주황은 우리 기록, 회색은 주변 가게, 빨강은 도장. 시트와 지도가 같은 뜻으로 칠함. 분류(한식, 중식...)는 색으로 나누지 않고 핀 안 글자와 칩으로.

움직임은 짧고 조용함. 몇 px 미끄러지며 나타나고, 누르면 살짝 줄었다 바로 멈춤. 튕김 없음. 라이트 전용.

거부한 것: 불투명 사이드바 + 카드 목록 배치, 두 번째 포인트 색, 각진 모서리.

**Key Characteristics:**
- 지도 전체 화면, 그 위에 뜬 유리판
- 흰 유리 세 단(.5, .62, .82) + blur 16px + 채도 180%
- 시트 28, 묶음 목록 16, 조작은 전부 캡슐
- 색은 뜻: 주황 우리 기록, 회색 주변 가게, 빨강 도장
- 시스템 글꼴 한 벌, 굵기와 크기로만 위계
- 3~10px 짧은 이동, 빠르게 멈추는 감속
- 라이트 전용

## Colors

중성 iOS 잉크와 흰 유리 위에 1호선 주황 하나. 색은 뜻이 있을 때만 씀.

### 색의 뜻 (시트와 지도 공통)
| 뜻 | 색 | 모양 | 어디 |
|---|---|---|---|
| 우리 기록, 가봄 | `line1-orange` 채움 | 꽉 찬 원 | 우리 기록 핀 `.pin`, 순번 원 `.rank`, 코스 핀 `.cpin.done`, 코스 도장 칸 `.c-stamps i.on` |
| 우리 기록, 가볼 곳 | `line1-orange` 테두리 | 빈 원 | 가볼 곳 핀 `.pin.want`(3.5px), 순번 `.rank.hollow`(1.5px, 숫자 `tint`), 코스 핀 `.cpin`(2.5px) |
| 주변 가게(공공데이터) | `nearby-gray`, 3D 는 `nearby-gray-3d` | 작은 점, 회색 블록 | 지도 점 레이어, 3D 가게 블록, 목록 점 `.sq`(`gray-mark`) |
| 도장 | `stamp-red` | 도장, 체크 배지 | `.stamp`, `.cleared`, 핀 체크 `.ck`, 가본 코스 핀 바깥 고리 |

- 범례는 시트 머리 숫자 줄 `.kpis` 가 겸함: 가봄 앞 주황 점, 가볼 곳 앞 주황 빈 원(1.5px), 주변 가게 앞 회색 점(`nearby-gray` 60%). 숫자 넷째 칸 동기화는 범례 없음.
- 분류는 색으로 안 나눔. 핀 안 분류 첫 글자, 칩, 보조 줄 글자로.

### Primary
- **1호선 주황** (`line1-orange`): 부산 도시철도 1호선 색 그대로. 위 표의 우리 기록 표시. 그 밖엔 표시와 큰 글자 전용: 1호선 원(`.l1`, 역 표시, 1호선 배지), 지도 위 1호선 노선, 선택한 가게 층(3D), 걸어서 몇 분 큰 숫자, 채운 별, 진행 막대, 새 핀 퍼지는 고리, 아래 고정 CTA 채움.
- **진한 주황** (`tint`): 같은 주황을 글자와 작은 채움용으로 진하게(흰 글자 대비 4.7:1). 버튼 글자, 채운 버튼, 링크, 정렬 선택, 캐럿, `accent-color`, "우리" 꼬리표.
- **눌린 주황** (`tint-press`, `line1-orange-press`): 채운 버튼 hover 전용.
- **주황 바탕** (`tint-wash`): 선택한 목록 줄, 검색 결과 키보드 포커스, 안내 상자 `.warn`.
- **주황 바탕 위 글자** (`tint-ink`): 안내 상자 글자.
- 선택과 포커스는 주황 고리와 투명 주황: 선택 핀 3px 고리 55%, 공공데이터 선택 고리 `.ring`(2.5px + 6px 번짐 15%), 포커스 outline 3px 55%, 입력칸 halo 3px 28%, 검색 캡슐 halo 4px 25%, `::selection` 22%. 채움이 아니라 고리라서 우리 기록 표시와 안 헷갈림.

### Neutral
- **잉크** (`ink`): 본문, 제목, 선택된 칩, 폼 선택, 지도 모양 선택, 위치 찍기 임시 핀.
- **잉크 2** (`ink-2`): 보조 본문, 한 줄 평, 꺼진 세그먼트 글자, 배지 글자, 통계 막대.
- **흐린 잉크** (`mute`): 유리 위 보조 글자. 색 비침 위에서도 4.5:1 넘는 가장 연한 값. 흐린 선택 고리 `.ring.soft`.
- **회색 표시** (`gray-mark`): 목록 안 주변 가게 점 8px, 폰 시트 손잡이.
- **빈 별** (`star-empty`): 별점 빈 칸.
- **머리카락 선** (`line`): 묶음 목록 안쪽 구분선 .5px, 지도 컨트롤 사이 선.
- **회색 채움** (`fill`, `fill-2`): iOS 회색 채움. 세그먼트 바탕, 칩, 기본 버튼, 시트 안 검색칸, 배지, 막대 빈 칸. hover 는 `fill-2`.
- **유리** (`glass`): 지도 위 판 기본. 시트, 카카오 패널, 검색 캡슐, 지도 컨트롤.
- **줄 유리** (`glass-row`): 시트 안 묶음 목록, 폼 입력칸. blur 없음.
- **두꺼운 유리** (`glass-thick`): 읽어야 하는 떠 있는 것. 호버 카드, 검색 결과, 뒤로 버튼, 폰 최대 시트, 포커스된 검색 캡슐.
- **어두운 유리** (`glass-dark`): 토스트, 코스 클리어 알림.
- **흰 판** (`surface-solid`): 선택된 세그먼트 손잡이, 포커스된 입력칸, 카카오 화면 바탕.
- **바닥** (`page`): 지도 타일 뜨기 전 body 바탕.

### 상태 색
- **도장 빨강** (`stamp-red`): 도장(`.stamp`, `.cleared`), 가본 곳 핀 체크, 가본 코스 핀 바깥 고리, 도장 찍기 글자, 삭제, 오류 토스트와 오류 글자.
- **연결 초록** (`live-green`): 실시간 연결 점(8px, 2.4s 깜빡임), 연결된 이름 앞 점(7px). 이 둘 말고 안 씀.
- **주변 회색** (`nearby-gray`, `nearby-gray-3d`): 공공데이터 가게. 지도 점(줌 따라 2.2~6.5px, 흰 테두리), 3D 가게 블록, 범례 점.

### 지도 바탕
차분한 종이색(`map-paper`), 건물(`map-building`), 캠퍼스(`map-campus`), 녹지(`map-park`), 물(`map-water`). 길은 흰색, 길 이름 회색(#8a8e94, #6f747b). 3D 건물은 높이 따라 #ebeae4 에서 #cdd2dc 로. 1호선 노선은 흰 테두리 위 `line1-orange`.

### Named Rules
**The One Line Rule.** 포인트는 1호선 주황 하나. 두 번째 포인트 색, 파란 링크 없음.

**The Dark Tint Rule.** 19px 굵게 미만 글자, 흰 글자 얹는 작은 채움은 `tint`. `line1-orange` 는 표시, 큰 숫자, 별, 아래 CTA 에만.

**The Meaning Color Rule.** 색은 뜻이 있을 때만. 주황 = 우리 기록(꽉 찬 = 가봄, 빈 원 = 가볼 곳), 회색 = 주변 가게, 빨강 = 도장. 시트와 지도가 같은 뜻. 분류는 색으로 나누지 않고 글자와 칩으로. 그 밖의 색은 연결 초록 점뿐.

## Typography

**Display Font:** Pretendard Variable (토스, iOS 느낌의 한글 UI 글꼴, jsDelivr), 못 받으면 애플 기기 시스템 글꼴(-apple-system, Apple SD Gothic Neo), 그다음 Malgun Gothic
**Body Font:** 같은 스택
**Label/Mono Font:** 초대 링크만 ui-monospace(SF Mono, Consolas)

**Character:** 한 벌로 끝냄. 위계는 굵기(400~800), 크기, 큰 글자의 좁은 자간(-0.02em ~ -0.045em)으로만. 숫자는 body 전체 `tabular-nums`. 지도 라벨은 MapLibre 글꼴(Noto Sans), 한글 글리프는 Pretendard Variable.

### Hierarchy
- **Numeral** (800, 48px, 0.9, 폰 40px): 걸어서 몇 분. `line1-orange`. 뒤 "분" 19px 700. 화면에서 제일 큰 글자는 이 숫자.
- **Display** (800, 32px, 1.1, 폰 26px): 시트 제목 "부산대 밥지도" 하나.
- **Headline** (800, 30px, 1.12, 폰 26px, `text-wrap: balance`): 가게 이름, 코스 이름.
- **Stat** (800, 26px, 1.1): 통계 큰 숫자. 작은 묶음은 19px. 별점 평균 24px 800.
- **KPI** (700, 20px, 1.2, 폰 17px): 시트 머리 숫자 넷.
- **Title** (600, 15px, -0.01em): 목록 이름, 정보 칸 값, 검색 결과 이름. 호버 카드와 카카오 막대 이름은 700. 코스 이름 16px 700.
- **Button** (600, 15px): 캡슐 버튼. 상세 큰 버튼 16px, 뒤로 버튼 16px. 아래 CTA 19px 700.
- **Body** (400, 14px, 1.5): 한 줄 평, 안내. 요약 줄 15px 500.
- **Label** (600, 13px / 13.5px): 칩, 세그먼트, 작은 캡슐, 묶음 머리말, 폼 선택.
- **Caption** (400, 12.5px, `mute`): 보조 줄(분류 | 교육원 n분), 힌트, 사진 캡션 12px.
- **Micro** (500, 11.5px): 칩 개수, 출처, 꼬리표(11px 700).

### Named Rules
**The One Family Rule.** 글꼴은 시스템 스택 한 벌. 디스플레이 전용 서체 추가 금지. 위계는 굵기와 크기로.

**The Number First Rule.** 고르는 데 쓰는 숫자(걸어서 몇 분, 가봄 수, 별점)는 옆 이름보다 크거나 같게. 숫자는 전부 tabular-nums.

**The Pipe Rule.** 보조 줄 안 구분은 " | ". 시트 머리 줄 구분선 `.sep` 은 25% 회색 "|". 가운데 점, 긴 대시 문자는 화면에 안 씀.

## Layout

지도 `#map` 이 화면 전체(fixed, inset 0). UI 는 전부 그 위에 fixed 로 뜸. 쌓임: 시트와 카카오 패널 5, 검색 7, 호버 카드 15, 토스트 20, 코스 클리어 30.

**넓은 화면 (721px 이상)**
- 왼쪽 시트 `.panel`: 폭 440px, 위, 왼쪽, 아래 16px 띄움(safe-area 우선).
- 카카오 패널 `.kpanel`: 시트 오른쪽 12px 옆. 폭 min(440px, 100vw - 440px - 80px).
- 검색 캡슐 `.msearch`: 시트 오른쪽 24px 부터 화면 오른쪽 64px 사이 가운데. 240~460px. 카카오 패널 열리면 그 오른쪽으로 비킴(.45s).
- 지도 컨트롤: 오른쪽 위 16px. 확대 축소 묶음 아래 10px 에 지도/3D 토글 `.modes`.
- 지도 맞춤 여백: 위 80, 왼쪽 시트 폭 + 48(카카오 패널 열리면 그 폭 + 12 더), 오른쪽과 아래 40. 가게가 판 밑에 숨지 않게.
- 시트 목록 스크롤은 위아래 14px 를 마스크로 흐림. 떠 있는 탭 밑으로 글자가 사라짐.

**폰 (720px 이하)**
- 아래 시트: 꽉 찬 폭, 위 모서리만 28. 높이 셋: `min` 150px, `mid` 52dvh, `max` 100dvh - 64px - 위 safe-area. 손잡이 누르면 min, mid, max 순환. 높이 전환 .5s.
- 시트 통째로 스크롤. 손잡이와 아래 CTA 만 sticky, 두꺼운 유리 그라데이션으로 흐려짐.
- 검색 캡슐 위 10px, 왼쪽 10px, 오른쪽 56px, 높이 46px. 지도 컨트롤 위 10px, 오른쪽 10px.
- 카카오 패널 없음. 상세 안 탭(정보, 카카오맵 별점 후기)으로, iframe 72dvh.
- 칩은 가로 스크롤 한 줄. 시트 `max` 일 때 지도 컨트롤 숨김. 토스트는 시트 위(52dvh + 12px).

**시트 안 리듬**
- 머리 `.head` 22px(폰 18px). 묶음 목록 좌우 12px. 상세, 폼, 통계, 코스 좌우 16px. 거르기 줄과 개수 줄 좌우 20px.
- 간격: 상세 16, 폼 18, 통계 12, 두 칸 버튼 8, 칩, 배지, 꼬리표 6.
- 두 칸 그리드: 버튼 묶음 `.acts`, 바깥 링크 `.links` 는 1fr 1fr, gap 8. 한 줄 차지는 `.wide`.
- 모든 가장자리에 safe-area `env()`.

## Elevation & Depth

유리 + 부드러운 그림자 혼합. 층은 셋: 지도(바닥), 지도 위 유리판, 판 안 줄 유리(blur 없음).

- 재료: `backdrop-filter: blur(16px) saturate(180%)`. 방향 문서는 blur 28 이었으나 빌드는 16. 빌드 기준.
- blur 대상: `.panel`, `.kpanel`, `.msearch input`, `.msearch ul`, `.tip`, `.modes`, `.maplibregl-ctrl-group`, `.toast`, `.stn`, `.cpin-name`, `.burst p`. 전부 뒤가 지도.
- backdrop-filter 없는 브라우저: 유리 알파를 .94, .97, .9 로 올림.
- 넓은 화면 시트와 카카오 패널에 가장자리 빛: `::before` 1px 테두리, 155deg 흰 그라데이션(위 왼쪽 밝고 가운데 맑음).

### Shadow Vocabulary
- **유리 테두리** (`--edge`: `inset 0 1px 0 rgba(255,255,255,.95), inset 0 0 0 1px rgba(255,255,255,.35), inset 0 0 22px rgba(255,255,255,.4), 0 0 0 .5px rgba(0,0,0,.14)`): 모든 유리판. 위쪽 빛 + 안쪽 빛 + 바깥 머리카락 선.
- **떠오름** (`--lift`: `0 18px 50px -12px rgba(18,24,40,.28), 0 4px 14px -4px rgba(18,24,40,.12)`): 시트, 카카오 패널, 검색 캡슐, 검색 결과, 호버 카드, 토스트.
- **작은 떠오름** (`--lift-sm`: `0 6px 18px -6px rgba(18,24,40,.3), 0 1px 3px rgba(18,24,40,.1)`): 뒤로 버튼, 지도 컨트롤, 역 표시, 코스 핀, 상세 사진.
- **폰 시트** (`0 -12px 40px -10px rgba(18,24,40,.3)`): 위로 드리움.
- **묶음 선** (`0 0 0 .5px rgba(0,0,0,.06)`): 묶음 목록, 정보 칸, 별점 칸. 폼 입력칸 .08.
- **세그먼트 손잡이** (`0 3px 8px rgba(0,0,0,.12), 0 1px 1px rgba(0,0,0,.04)`): 선택된 탭.
- **채운 버튼** (`0 6px 16px -6px rgba(194,80,0,.6), inset 0 1px 0 rgba(255,255,255,.25)`): 주황 채움의 같은 색 그림자 + 위쪽 빛.
- **핀** (`0 6px 14px -4px rgba(18,24,40,.45), 0 1px 2px rgba(18,24,40,.2)`): 우리 기록 핀. 선택하면 3px 주황 고리(55%) 추가.

### Named Rules
**The Glass Over Map Rule.** blur 유리는 바로 뒤가 지도인 판에만. 시트 안 요소(목록, 버튼, 입력칸)는 `glass-row`, `fill` 같은 반투명 바탕만 쓰고 blur 를 겹치지 않음.

**The Soft Shadow Rule.** 그림자는 크고 흐리고 퍼짐이 음수. 색은 차가운 남색 rgba(18, 24, 40). 흐림 0 오프셋 그림자 금지.

**The Edge Pairing Rule.** 지도 위 유리판은 `--edge` 와 떠오름 그림자를 짝으로. 테두리 선(border) 대신 안쪽 빛.

## Shapes

- 누르는 것은 전부 캡슐(999px): 버튼, 칩, 세그먼트와 손잡이, 검색 캡슐, 배지, 꼬리표, 토스트, 정렬 선택, 역 표시, 카카오 막대 버튼.
- 담는 것은 중첩 따라 작아짐: 시트 28, 사진과 카카오 화면 20, 묶음 목록과 지도 컨트롤 16, 안쪽 줄과 안내 상자 14, 입력칸과 썸네일 12. 떠 있는 카드는 호버 카드 18, 검색 결과 22, 코스 클리어 알림 26.
- 묶음 목록은 첫 줄 위, 마지막 줄 아래만 둥글게(`:first-child`, `:last-child`, `:only-child`).
- 구분선 .5px, 왼쪽을 띄우고 오른쪽 끝까지. 목록 44px, 순번 목록 56px, 정보 칸과 코스 16px.
- 원: 공공데이터 점 8px, 순번 26px(가볼 곳은 1.5px 테두리 빈 원), 1호선 표시 20px.
- 우리 기록 핀: 30px 원 머리 + 2.5px 흰 테두리 + 7px 흰 꼬리 삼각형. 가볼 곳은 16px 빈 원.
- 별: `--star` clip-path 다각형. 글자 별 아님.
- 도장: 8px 모서리, 2px 빨간 테두리, -6deg ~ -8deg 기울임. 기울어진 모양은 이것뿐.
- 카카오 패널 접으면 폭 48px 세로 캡슐(24), 글씨 세로.

### Named Rules
**The Capsule Control Rule.** 누르는 것은 캡슐. 담는 것은 28, 20, 16, 12 로 중첩 따라 작아짐. 각진 모서리 없음.

## Components

움직임 공통: 이동 곡선 `--ease` cubic-bezier(.32, .72, 0, 1), 누름 곡선 `--settle` cubic-bezier(.22, 1, .36, 1). 누르면 scale .94~.97, .25s `--settle`. `prefers-reduced-motion` 이면 애니메이션과 전환 전부 끄고 지도 이동 0ms.

### 유리 시트 `.panel`
- 성격: 지도 위 왼쪽에 뜬 큰 유리 한 장.
- 모양: 28 모서리, `glass`, `--edge` + `--lift`, 가장자리 빛.
- 머리 `.head`(목록 화면만): 제목, 1호선 줄 `.sub-line`(`.l1` 주황 원 + 흐린 "|" 구분), 연결 캡슐 `.me`(오른쪽 위, 주황 글자, `.on` 이면 잉크 글자 + 초록 점), 숫자 넷 `.kpis`. 숫자 줄이 지도 범례: 가봄 앞 주황 점 8px, 가볼 곳 앞 주황 빈 원, 주변 가게 앞 회색 점. 동기화 칸은 `.live.on` 이면 초록 점 깜빡임.
- 상태: `data-view`(list, detail, form, settings, course). 폰은 `data-sheet`(min, mid, max).
- 등장: 왼쪽 10px 에서 fade, .6s `--ease`, .05s 지연. 폰은 아래 28px 에서.
- 뷰 전환: 패널에만 거는 View Transition(`panel.startViewTransition`, app.js `nav()`). 지도는 그동안에도 계속 움직임. `.view` 가 `pane`.
  - 앞으로(목록 > 상세, 코스 목록 > 코스): 새 화면이 오른쪽 36% 에서, 이전 화면은 왼쪽 24% 로 물러나며 fade. .46s `--ease`.
  - 뒤로: 반대 방향. 같은 화면끼리(상세 > 다른 상세): fade 만.
  - 누른 줄의 이름(`.nm`, `.c-t`)이 상세 제목 `h2` 로 이어짐(`hero`). 끝나면 이름표 지우고 포커스를 제목(앞으로) 또는 원래 줄(뒤로)로.
  - 패널 범위 전환을 못 하는 브라우저: 바로 바뀌고 `.pane` 이 아래 4px 에서 fade, .32s.
- 아래 `.foot`: 맛집 추가 CTA 하나.

### 버튼 `.btn`
- 성격: iOS 캡슐. 누르면 살짝 줄고 바로 멈춤.
- 모양: 캡슐, 높이 44(상세 50, 사진 40, 안내 상자 안 36).
- 기본: `fill` 바탕 + `tint` 글자. hover `fill-2`. 누름 .96.
- `.primary`: `tint` 채움 + 흰 글자 + 같은 색 그림자. hover `tint-press`.
- 아래 CTA `.foot .btn.primary`: `line1-orange` 채움, 19px 700. hover `line1-orange-press`. 화면에 하나.
- `.danger`: 빨강 글자. `.armed`(한 번 더 누르면 삭제, 3초): 빨강 채움.
- `.wide`: 두 칸 차지. `:disabled`: 45% 투명, 안 눌림.
- 아이콘 `.icon` 16px, 마스크.
- 같은 계열 캡슐: `.back`(두꺼운 유리 + `--edge` + `--lift-sm`, 40px, 주황 16px 글자, hover 흰 바탕 + 화살표 3px 왼쪽), `.stamp-btn`(빨강 "도장 찍기", hover 빨강 12% 바탕), `.links a`(잉크 글자 + 오른쪽 바깥 화살표 아이콘), `.kbar a`, `.kbar button`(34px), `.me`(32px), `#sort`(30px, 주황 글자 + 다음 화살표).

### 세그먼트 `.tabs`
- iOS 세그먼트 컨트롤. `fill` 캡슐 안 3px 여백, 32px 칸, 13.5px 600 `ink-2`.
- 선택(`aria-selected="true"`): 흰 손잡이 + 잉크 글자 + 손잡이 그림자. .25s `--ease`.
- 목록 탭 넷 `.tabs.four`(코스, 우리, 주변, 통계). 폰 상세는 둘(정보, 카카오맵 별점 후기).
- 지도 모양 토글 `.modes`: 세로 유리 묶음(16), 38x32 칸(12). 선택(`aria-pressed="true"`)은 잉크 채움 + 흰 글자.
- 폼 선택 `.seg`: 34px 캡슐, 체크되면 잉크 채움. 별점 칸 `.seg.stars` 38px 원.

### 칩 `.chip`
- 분류 거르기. 30px 캡슐, `fill`, 13px 600. 글자 + 개수 `em`(11.5px 흐림). 색 점 없음.
- `.on`: 잉크 채움 + 흰 글자, 개수 65% 흰색. hover `fill-2`, 누름 .94.
- "전체" 칩은 아무 분류도 안 골랐을 때 `.on`.

### 입력칸
- 시트 안 검색 `.search input`: 38px, 12 모서리, `fill`. 포커스면 흰 바탕 + 3px 주황 halo.
- 폼 `.form input`: 44px, 12, `glass-row` + .5px 선. 포커스 같음. 머리말 `legend`, `.lbl` 13px 500 흐림, 위에.
- 지도 검색 캡슐 `.msearch input`: 48px(폰 46), `glass` + `--edge` + `--lift`, 왼쪽 18px 돋보기 마스크 아이콘. 포커스면 두꺼운 유리 + 4px 주황 halo.
- 검색 결과 `.msearch ul`: 두꺼운 유리 22, 안쪽 6px, 줄 14 모서리. 이름 15px 600 + 보조 줄. 우리 기록은 이름 뒤 "우리" 주황 꼬리표. hover 5% 어둡게, 키보드 포커스 주황 바탕 + 2px 안쪽 주황 선. 아래 3px 에서 fade .2s.
- 오류 `.err`: 빨강 13px.

### 묶음 목록 `.list`
- iOS 묶음 목록. `glass-row`, 16 모서리, .5px 묶음 선, 안쪽 .5px 구분선.
- 줄 `.item`: 점 칸 + 이름 + 오른쪽. 11px 16px 여백. hover 3.5% 어둡게, 누름 6%, 선택 `.on` 주황 바탕.
- 공공데이터 줄: 8px 회색 점 `.sq`, 보조 줄 "분류 | 교육원 n분", 오른쪽 꼬리표 `.flag`(역 추천, 위생, 11px 700 `ink-2`).
- 우리 기록 줄 `.item.ours`: 26px 순번 원 `.rank`(가본 곳 주황 채움 + 흰 숫자, 가볼 곳 `.hollow` 주황 1.5px 빈 원 + `tint` 숫자), 이름 두 줄 허용, 한 줄 평 `.sum` 두 줄 자름, 오른쪽 평균 + 8px 별.
- 묶음 머리말: 목록 위 13px 흐린 글자(`.stats h3`, `.clist li.sec`). iOS 묶음 머리말 그대로.
- 같은 재료: 정보 칸 `.facts`(78px 이름 칸 + 값, `.soft` 주황 안내 + 다음 화살표), 별점 칸 `.rates`, 통계 `.stats .big`(세로 구분선), `.rows`(8px 막대 `ink-2`, .7s 자람), 상위 다섯 `.top`, 연결 카드 `.who-card`.
- 빈 상태 `.empty`: 16px 굵은 한 줄 + 흐린 안내 줄 + 필요하면 버튼.

### 상세 머리 `.dhead`
- 이름(Headline) 아래 분류 줄 `.cat`(13px 600 흐림, 색 점 없음), 그 아래 요약 `.sumline`. `.cat` 은 DOM 에서 앞이어도 grid-row 2 로 제목 아래.
- 오른쪽 `.walkbig`: 48px 주황 숫자 + "분" + "교육원에서 걸어서".
- 배지 `.badges`: `.badge`(위생등급 지정, `fill` 바탕 `ink-2` 글자), `.badge.metro`(같은 바탕 + 18px 주황 "1" 원). 28px 캡슐.
- 가봤으면 이름 옆 도장 `.cleared`.
- 위 막대 `.topbar`: 왼쪽 뒤로 캡슐, 오른쪽 상태 글자(공공데이터, 가볼 곳, 가봄).
- 안내 상자 `.warn`: `tint-wash` 바탕, 14 모서리, 핀 옮기기 버튼(흰 70%).

### 코스 `.course`
- 상황별 도장깨기. 묶음 목록처럼 붙은 줄(첫 줄 위, 마지막 줄 아래 16).
- 제목 16px 700, 오른쪽 진행 "2/5"(14px 700 흐림), 설명 13px, 아래 도장 칸 `.c-stamps`(6px 캡슐 칸, 가본 곳 `.on` 은 주황).
- hover 흰 85%, 누름 6% 어둡게.
- `.clear`: 연한 주황에서 흰색으로 가는 바탕, 진행 글자 "클리어" `tint`.
- 코스 안: 진행 막대 `.meter`(8px, 주황, .9s 자람), 가본 곳 `.stamp`(+ 별 매기기), 아직이면 `.stamp-btn`. 방금 찍으면 `.just` 로 도장 쾅(thud .55s, 2.4배에서 내려앉음).
- 다 깨면 `.burst`: 어두운 유리 알림(24px 800, 위 "코스 클리어" 연한 주황 #ff9a4d), 조각 18개 퍼짐(주황, 연한 주황 #ffc08a, 도장 빨강 셋만), 2.6s 뒤 사라짐.

### 별점
- 보기 `.sqs`: 13px 별 다섯(목록 8px). 채움 `.f` 는 `line1-orange`, 빈 별 `star-empty`.
- 매기기 `.pick`: 22px(내 별점 칸 `.mine` 28px, 도장 옆 17px). hover 하면 커서까지 주황, 커서 별 1.18배, 누름 .85배. 키보드 포커스 주황.

### 떠 있는 카드 `.tip`
- 지도 호버 카드(마우스 있는 화면만). 두꺼운 유리, 18 모서리, 최대 260px.
- 위에 사진 150px 꽉 채움 + 캡션("우리 사진" 또는 "메뉴 예시 사진"). 이름 15px 700, 분류 + 메뉴, 별 + 평균 + 리뷰 수, 한 줄 평, 출처 줄.
- 위치는 `left`, `top` 으로만. 등장은 아래 3px 에서 fade .18s ease-out.

### 지도 표시
- 우리 기록 핀 `.pin`: 주황 원 + 흰 분류 첫 글자 + 2.5px 흰 테두리 + 흰 꼬리. 가본 곳은 오른쪽 위 15px 빨간 체크 `.ck`(마스크 체크). 가볼 곳 `.want` 는 16px 흰 원 + 안쪽 3.5px 주황 테두리, 글자와 체크 없음.
- 핀 상태: hover 위로 3px + 1.12배, 선택 `.on` 위로 3px + 1.18배 + 주황 고리, 새로 추가 `.fresh` 주황 고리가 세 번 퍼짐, 걸러짐 `.pin-wrap.off` 0배 + 투명. 등장은 위 6px 에서 fade .45s, 55ms 간격.
- 누르는 범위: `.pin-wrap::after` 로 사방 10px 넓힘.
- 주변 가게: 지도 레이어 회색 점(`nearby-gray`, 줌 따라 2.2~6.5px, 흰 테두리, 700ms fade). 3D 에선 그 층 높이의 회색 블록(`nearby-gray-3d`). 선택 고리 `.ring`(26px 주황 테두리 + 6px 주황 15% 번짐, 1.4배에서 fade .4s). `.soft` 는 흐린 회색 테두리.
- 코스 핀 `.cpin`: 흰 바탕 + 2.5px 주황 테두리 + `tint` 번호(26px). 가본 곳 `.done` 은 주황 채움 + 흰 테두리 + 2px 빨간 바깥 고리. 옆에 유리 이름표 `.cpin-name`.
- 역, 교육원 `.stn`: 흰 78% 유리 캡슐 + 20px 원(1호선 주황 "1", 교육원 `.lab` 은 잉크 "교").
- 위치 찍기 임시 핀 `.draft`: 잉크 핀 + 더하기 아이콘. 찍는 동안 지도 커서 십자.

### 카카오 패널 `.kpanel`
- 시트 오른쪽 두 번째 유리 시트. 위 막대 `.kbar` 56px(이름 15px 700 + 새 창, 접기, 닫기 캡슐). 안에 흰 카드 `.kbody`(20 모서리, 8px 띄움) + iframe.
- 카카오 화면은 540px 로 그린 뒤 패널 폭에 맞게 줄임.
- `.folded`: 48px 세로 캡슐 하나("카카오맵 펼치기").

### 토스트 `.toast`
- 아래 가운데 어두운 유리 캡슐, 흰 14px 600.
- `.show` 로 아래 10px 에서 올라옴 .4s `--ease`, 3.2s 뒤 사라짐. 크기 변화 없음. `.bad` 는 빨강 90%.

### 사진 `.dphoto`
- 상세 맨 위. 16:10, 20 모서리, 작은 떠오름. 캡션 12px 흐림 + 출처 링크(`ink-2`).
- 가게 실제 사진이 아니면 캡션에 "메뉴 예시 (이 가게 사진 아님)" + 작가, 라이선스. 참고 사진 줄 `.refrow` 는 56px 썸네일(12) + 출처.

## Do's and Don'ts

### Do:
- **Do** 지도 바로 위에 뜨는 판만 유리로: `glass` 계열 + blur(16px) saturate(180%) + `--edge` + 떠오름 그림자.
- **Do** 누르는 것은 캡슐(999px). 담는 것은 시트 28, 사진 20, 묶음 16, 입력칸 12.
- **Do** 아이콘은 한 굵기 SVG 를 `--i` 변수에 넣고 `mask` + `currentColor` 로 칠함(`.icon`, `.back span`, `.links a::after`, `.msearch::before`).
- **Do** 별은 `--star` clip-path, 체크는 마스크 SVG.
- **Do** 선택 상태는 잉크 채움(칩, 폼 선택, 지도 모양), 흰 손잡이(세그먼트), 주황 바탕(목록 줄) 중 하나.
- **Do** 색은 뜻으로만: 주황 = 우리 기록, 회색 = 주변 가게, 빨강 = 도장. 가봄은 꽉 찬 원, 가볼 곳은 빈 원. 시트와 지도에서 같게.
- **Do** 새 표시를 넣으면 범례(`.kpis` 숫자 줄)와 같은 모양, 같은 색을 씀.
- **Do** 이동은 3~10px, .18~.6s. 누름은 scale .94~.97, `--settle` .25s. 시트와 뷰 이동은 `--ease`.
- **Do** 보조 줄 구분은 " | ". 화면 문구는 짧은 개조식 반말.
- **Do** 분류 줄은 제목 아래. 묶음 목록 위 작은 회색 머리말은 iOS 그대로 둠.
- **Do** `prefers-reduced-motion` 이면 애니메이션, 전환, 지도 이동 전부 끔.
- **Do** 모든 가장자리에 safe-area `env()`.
- **Do** 사진 아래 출처 캡션. 예시 사진은 예시라고 씀.

### Don't:
- **Don't** 흐림 0 오프셋 그림자를 쓰지 않음. 그림자는 흐리고 퍼짐이 음수.
- **Don't** 제목(h1, h2) 위에 작은 꼬리표(eyebrow)를 달지 않음.
- **Don't** 글자 기호(화살표, 별, 체크)를 아이콘 대신 쓰지 않음. 긴 대시, 가운데 점 문자도 화면에 안 씀.
- **Don't** 시트 안 요소에 blur 를 겹치지 않음.
- **Don't** 불투명 사이드바, 카드 그리드 목록으로 바꾸지 않음. 지도가 화면 전체.
- **Don't** 두 번째 포인트 색, 파란 링크를 넣지 않음.
- **Don't** 분류(한식, 중식...)마다 색을 주지 않음. 분류는 핀 안 글자와 칩으로.
- **Don't** 주황, 회색, 빨강에 새 뜻을 얹지 않음. 주변 가게를 주황으로, 우리 기록을 회색으로 칠하지 않음.
- **Don't** `line1-orange` 를 19px 굵게 미만 글자나 흰 글자 얹는 작은 채움에 쓰지 않음. 그건 `tint`.
- **Don't** `mute` 보다 연한 글자색을 쓰지 않음.
- **Don't** 튕기는 곡선, 크게 확대되며 나타나는 등장을 쓰지 않음. 도장 쾅(thud)만 예외.
- **Don't** 호버 카드를 transform 으로 옮기지 않음. 위치는 `left`, `top`.
- **Don't** MapLibre 마커 바깥 요소에 transform 애니메이션을 걸지 않음. 움직임은 안쪽 요소에만.
- **Don't** 담는 상자에 테두리 선(border)을 두르지 않음. 구분은 .5px 선과 바탕 차이.
- **Don't** 다크 모드를 만들지 않음. 라이트 전용.
