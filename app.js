'use strict';
/* 부산대 밥지도
   - data/public.json : 공공데이터(소상공인 상가정보 + 위생등급 + 역주변 맛집). 보조로 흐리게 표시
   - Supabase : 우리 둘 기록. 읽기는 누구나, 쓰기는 공유 암호(DB 함수가 확인). 실시간 구독
   - 카카오 : 가게 상세에서 카카오맵 장소 페이지(별점, 후기, 사진)를 패널 안에 띄움 */

// 셋 다 공개돼도 되는 키. Supabase 쓰기는 암호 함수로만, 카카오 키는 등록한 도메인에서만 동작
const SUPABASE_URL = 'https://yxjznlqwkvsmmmuecpns.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MHlSRAh9GN-5mJju-QmnYw_uTJ6H09u';
const KAKAO_KEY = '708da03c33f8017e205e4429d2b50492';

const CATS = [
  { k: '한식' }, { k: '중식' }, { k: '일식' }, { k: '양식' }, { k: '아시안' },
  { k: '분식' }, { k: '간식' }, { k: '디저트' }, { k: '술집' },
];
const STATIONS = [
  { name: '부산대역', lng: 129.08936, lat: 35.22964 },
  { name: '장전역', lng: 129.08810, lat: 35.23821 },
];
const LAB = { name: '교육원', lng: 129.0769375, lat: 35.2358358 }; // 교육원 (부산대 과학기술연구동). 시간 기준점
const PRICES = ['~8천', '8천~1.2만', '1.2만~2만', '2만+'];
const PARTY = ['2인', '3인', '둘 다 좋음'];
const TAGS = ['2인분부터', '웨이팅', '좌석 넉넉', '가성비', '늦게까지', '포장'];
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 작은 도구 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('ko-KR');
const day = iso => (iso ? iso.slice(0, 10).replaceAll('-', '.') : '');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 저장 불가 브라우저 */ } },
};

function meters(a1, o1, a2, o2) {
  const r = Math.PI / 180;
  const x = Math.sin((a2 - a1) * r / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin((o2 - o1) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}
// 교육원에서 걸어서 몇 분: OSM 도보 길로 미리 계산한 값(tools/walk_times.py).
// 공공데이터에 없는 곳은 같은 건물 좌표의 값을 쓰고, 그것도 없으면 직선거리 x1.4 / 분속 75m 어림
function labMin(p) {
  const w = pubOf(p)?.extra?.w ?? S.wByCoord.get(`${p.lat},${p.lng}`);
  return w || Math.max(1, Math.round(meters(p.lat, p.lng, LAB.lat, LAB.lng) * 1.4 / 75));
}
const walk = p => `교육원 ${labMin(p)}분`;
const avg = p => {
  const v = Object.values(p.ratings || {}).map(r => r.score).filter(Boolean);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};
const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const keyOf = p => (p.pub ? 'pub:' + p.id : p.id);
const squares = n => `<span class="sqs" aria-label="${n}점">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
const kakaoSearch = p => `https://map.kakao.com/?q=${encodeURIComponent('장전동 ' + p.name)}`;
const naver = p => `https://map.naver.com/p/search/${encodeURIComponent('장전동 ' + p.name)}`;
const normName = s => String(s).replace(/\(.*?\)|\[.*?\]/g, '').replace(/[\s\-_.,&]/g, '').toLowerCase();

/* ---------- 상태 ---------- */
const S = {
  places: [],
  pub: [],
  pubById: new Map(),
  links: new Map(), // 가게 ref -> 카카오 장소 id
  wByCoord: new Map(), // 좌표 -> 교육원 도보 분 (같은 건물에 있는 우리 기록용)
  bld: null, // 실제 건물 (data/buildings.json). 없으면 OSM 건물로
  menuPhotos: null, // 메뉴 종류 -> 예시 사진 출처 (data/menu-photos.json)
  kk: new Map(), // 공공데이터 id -> { leaf: 카카오 분류(대표 메뉴), id }. 메모리에만 (카카오 규정: 검색 결과 저장 금지)
  kkState: 'idle', // idle | loading | done | off
  course: null, // 보고 있는 코스 id
  justStamped: null,
  asOf: '',
  cats: new Set(),
  tab: 'course',
  q: '',
  view: 'list',
  sub: 'info',
  sel: null,
  draft: null,
  pass: store.get('pass'),
  who: store.get('who'),
  invite: null, // 초대 링크로 들어왔을 때 키
  live: 'off',
  sort: store.get('sort') || 'score',
  mode: 'flat', // flat | 3d
};
const claimed = () => new Set(S.places.map(p => p.publicId).filter(Boolean));
const find = key => (key?.startsWith('pub:') ? S.pubById.get(key.slice(4)) : S.places.find(p => p.id === key));
const match = p =>
  (!S.cats.size || S.cats.has(p.cat)) &&
  (!S.q || `${p.name} ${p.menu || ''} ${p.sub || ''}`.toLowerCase().includes(S.q.toLowerCase()));
const byRank = (a, b) =>
  (a.status === 'want') - (b.status === 'want') || (avg(b) ?? 0) - (avg(a) ?? 0) || (a.createdAt || '').localeCompare(b.createdAt || ''); // 평점 같으면 넣은 순서
const canWrite = () => !!(db && S.pass && S.who);
const nRev = p => Object.keys(p.ratings || {}).length;
const SORTS = [['score', '평점순'], ['reviews', '리뷰 많은 순'], ['near', '가까운 순'], ['recent', '최근 추가순'], ['name', '이름순']];

/* ---------- DB (Supabase) ---------- */
const db = SUPABASE_URL && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

async function load() {
  if (!db) return;
  const [p, r, l, ph] = await Promise.all([
    db.from('places').select('*'),
    db.from('ratings').select('*'),
    db.from('kakao_links').select('*'),
    db.from('photos').select('place_id, who, updated_at'), // 사진 글자는 무거워서 볼 때 따로 받음
  ]);
  const err = p.error || r.error || l.error;
  if (err) throw new Error(`DB 읽기 실패: ${err.message}`);
  const rs = {};
  for (const x of r.data) (rs[x.place_id] ??= {})[x.who] = { score: x.score, note: x.note, at: x.updated_at };
  const photos = new Map((ph.error ? [] : ph.data).map(x => [x.place_id, x])); // 표가 아직 없으면(photos.sql 전) 사진 없이
  const list = p.data.map(x => ({
    id: x.id, name: x.name, cat: x.cat, status: x.status, lat: x.lat, lng: x.lng,
    addr: x.addr, menu: x.menu, price: x.price, party: x.party, tags: x.tags || [],
    publicId: x.public_id, addedBy: x.added_by, updatedBy: x.updated_by, updatedAt: x.updated_at, createdAt: x.created_at,
    ratings: rs[x.id] || {},
    photo: photos.get(x.id)?.updated_at || null, photoBy: photos.get(x.id)?.who || '',
  }));
  for (const x of l.data) S.links.set(x.ref, x.kakao_id);
  if (JSON.stringify(list) === JSON.stringify(S.places)) return;
  announce(S.places, list);
  S.places = list;
  refresh();
}

// 친구가 바꾼 것만 알림 (내 이름으로 저장된 건 조용히)
let booted = false;
function announce(before, after) {
  if (!booted) return;
  const old = new Map(before.map(p => [p.id, p]));
  for (const p of after) {
    const o = old.get(p.id);
    if (!o && p.addedBy !== S.who) { toast(`${p.addedBy || '누군가'} 추가: ${p.name}`); freshIds.add(p.id); }
    else if (o && o.updatedAt !== p.updatedAt && p.updatedBy !== S.who) toast(`${p.updatedBy || '누군가'} 수정: ${p.name}`);
  }
}

let reloadTimer;
function subscribe() {
  if (!db) return;
  db.channel('matjip')
    .on('postgres_changes', { event: '*', schema: 'public' }, () => {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => load().catch(x => toast(x.message, true)), 250);
    })
    .subscribe(st => {
      S.live = st === 'SUBSCRIBED' ? 'on' : 'off';
      setLive();
      if (st === 'SUBSCRIBED') load().catch(() => {}); // 끊겼다 붙으면 그사이 바뀐 것 다시 읽기
    });
}

async function rpc(fn, args) {
  const { error } = await db.rpc(fn, { pass: S.pass, ...args });
  if (!error) return;
  if (error.code === '28P01' || /wrong password/.test(error.message)) {
    S.pass = null; store.set('pass', null);
    throw new Error('암호가 바뀌었거나 틀림. 연결 다시');
  }
  throw new Error(`저장 실패: ${error.message}`);
}

/* ---------- 사진 ---------- */
// 우리 사진: 가게마다 한 장(photos 표). 없으면 카카오 이미지 검색 썸네일을 '참고 사진'으로 (저장 안 함, Edge Function)
const PHOTO_FN = `${SUPABASE_URL}/functions/v1/photo-search`;
const photoData = new Map();
const refData = new Map();
function ourPhoto(p) {
  if (p.pub || !p.photo || !db) return Promise.resolve(null);
  const k = `${p.id}|${p.photo}`; // 바꾸면 updated_at 이 달라져 새로 받음
  if (!photoData.has(k)) photoData.set(k, db.from('photos').select('data').eq('place_id', p.id).maybeSingle().then(r => r.data?.data || null, () => null));
  return photoData.get(k);
}
function refPhoto(p) {
  const menu = summary(p).split(/[,+/]/)[0].trim();
  const q = `부산대 ${p.name} ${menu}`.trim();
  if (!refData.has(q)) refData.set(q, fetch(`${PHOTO_FN}?q=${encodeURIComponent(q)}`).then(r => (r.ok ? r.json() : []), () => []).then(a => a[0] || null));
  return refData.get(q);
}
// 메뉴 종류별 예시 사진 (가게 실제 사진 아님). 가게 이름, 카카오 분류, 우리 메뉴로 먼저 찾고, 없으면 상가정보 업종, 분류로
const MENU_RULES = [
  ['malatang', /마라|훠궈/], ['izakaya', /하이볼|이자카야/], ['ramen', /라멘|라면/], ['udon', /우동|소바|메밀/], ['tonkatsu', /돈까스|돈가스|카츠|가츠|경양식/],
  ['sushi', /초밥|스시|오마카세/], ['sashimi', /횟집|사시미|활어|생선회|연어|(^|[\s,/|])회($|[\s,/|])/], ['donburi', /덮밥|돈부리|규동|사케동|텐동|일식 가정식|일본 가정식/],
  ['curry', /카레|커리/], ['chinese', /짜장|짬뽕|탕수육|중식|중국|딤섬|양꼬치/], ['pho', /쌀국수|베트남|분짜|반미|팟타이|태국|동남아|아시안/],
  ['gukbap', /국밥|순대국|순댓국|수육|설렁탕|곰탕/], ['gopchang', /곱창|막창|대창/], ['jokbal', /족발|보쌈/], ['naengmyeon', /냉면|밀면/],
  ['kalguksu', /칼국수|국수|수제비|면옥/], ['jjigae', /찌개|전골|해장|감자탕|부대|국\/탕|탕$/], ['kimbap', /김밥/], ['mandu', /만두/],
  ['tteokbokki', /떡볶이|분식/], ['chicken', /치킨|통닭|닭강정/], ['pizza', /피자/], ['burger', /버거/], ['steak', /스테이크/],
  ['sandwich', /샌드위치|토스트|샐러드|포케|브런치/], ['pasta', /파스타|스파게티|이탈리|양식/], ['dak', /닭갈비|찜닭|닭|오리고기|오리구이|훈제오리|백숙/],
  ['samgyeopsal', /삼겹|고기|구이|갈비|목살|숯불|돼지|뒷고기|소고기|한우|육류/], ['seafood', /해산물|조개|해물|아구|아귀|낙지|쭈꾸미|주꾸미|복 요리|장어|생선/],
  ['beer', /호프|맥주|비어|펍/], ['makgeolli', /막걸리|전집|파전|민속주점/], ['izakaya', /이자카야|주점|포차|술집|사케|꼬치|와인|바$/],
  ['coffee', /카페|커피|에스프레소/], ['bread', /빵|베이커리|도넛|제과|크로플|와플|베이글/], ['cake', /케이크|디저트|마카롱|타르트|쿠키|푸딩/],
  ['bingsu', /빙수|아이스크림|젤라또|요거/], ['tteok', /떡|한과/], ['bibimbap', /비빔밥/], ['baekban', /백반|한정식|정식|한식|밥|뷔페|도시락/],
];
const MENU_BY_CAT = { 한식: 'baekban', 중식: 'chinese', 일식: 'sushi', 양식: 'pasta', 아시안: 'pho', 분식: 'tteokbokki', 간식: 'sandwich', 디저트: 'cake', 술집: 'izakaya' };
function menuKey(p) {
  const pub = pubOf(p);
  const first = `${p.name} ${(pub && S.kk.get(pub.id)?.leaf) || ''} ${p.menu || ''} ${pub?.extra?.metro?.menu || ''}`;
  for (const [k, re] of MENU_RULES) if (re.test(first)) return k;
  if (!p.pub && MENU_BY_CAT[p.cat]) return MENU_BY_CAT[p.cat]; // 우리 기록은 우리가 고른 분류가 상가정보 업종보다 먼저
  for (const [k, re] of MENU_RULES) if (re.test(pub?.sub || '')) return k;
  return MENU_BY_CAT[p.cat] || 'baekban';
}
const menuPhoto = p => {
  const k = menuKey(p);
  return S.menuPhotos?.[k] && { src: `img/menu/${k}.jpg`, credit: S.menuPhotos[k] };
};
// 사진 순서: 우리 사진 > 메뉴 예시. 카카오 검색 참고 사진은 상세에서만 작게
async function photoFor(p) {
  const mine = await ourPhoto(p);
  if (mine) return { src: mine, ours: true, by: p.photoBy };
  return menuPhoto(p);
}
// 폰 사진을 긴 쪽 720px JPEG 로 줄여서 올림 (100KB 안팎)
async function uploadPhoto(id, file) {
  if (!canWrite()) { toast('사진 올리려면 먼저 연결 (공유 암호)'); go('settings'); return; }
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    toast('사진 올리는 중');
    await rpc('save_photo', { _place_id: id, _who: S.who, _data: c.toDataURL('image/jpeg', .8) });
    await load();
    toast('사진 올림');
  } catch (x) { toast(/photos|save_photo/.test(x.message) ? '사진 표가 아직 없음 (photos.sql 실행 전)' : x.message, true); }
}

/* ---------- 카카오 ---------- */
let kakaoReady = null;
function kakaoPlaces() {
  if (!KAKAO_KEY) return Promise.resolve(null);
  kakaoReady ??= new Promise(res => {
    const s = document.createElement('script');
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_KEY)}&libraries=services&autoload=false`;
    s.onload = () => window.kakao.maps.load(() => res(new window.kakao.maps.services.Places()));
    s.onerror = () => res(null);
    document.head.append(s);
  });
  return kakaoReady;
}

// 이름이 겹치고 250m 안에 있는 카카오 장소 중 가장 가까운 곳
function pickKakao(p, list) {
  const n = normName(p.name);
  return list
    .map(k => ({ k, d: Number(k.distance) || meters(p.lat, p.lng, +k.y, +k.x), nm: normName(k.place_name) }))
    .filter(x => x.d <= 250 && (x.nm.includes(n) || n.includes(x.nm) || (n.length >= 3 && x.nm.startsWith(n.slice(0, 3)))))
    .sort((a, b) => a.d - b.d)[0]?.k || null;
}

async function kakaoIdFor(p) {
  const refs = p.pub ? [p.id] : [p.id, p.publicId].filter(Boolean);
  for (const r of refs) if (S.links.has(r)) return S.links.get(r);
  const ps = await kakaoPlaces();
  if (!ps) return null;
  const { Status, SortBy } = window.kakao.maps.services;
  const list = await new Promise(res =>
    ps.keywordSearch(p.name, (d, st) => res(st === Status.OK ? d : []), { x: p.lng, y: p.lat, radius: 500, sort: SortBy.DISTANCE }));
  const hit = pickKakao(p, list);
  if (!hit) return null;
  S.links.set(refs[0], hit.id);
  if (canWrite()) rpc('link_kakao', { _ref: refs[0], _kakao_id: hit.id }).catch(() => {});
  return hit.id;
}

/* ---------- 대표 메뉴 요약 (카카오 분류, 열 때마다 실시간) ----------
   카카오 로컬 API 결과는 저장 금지라 DB 나 파일에 안 남기고 이 화면 메모리에만 둠 */
const BRAND_PARENT = new Set(['커피전문점', '치킨', '패스트푸드', '제과,베이커리', '아이스크림', '샌드위치', '도시락', '피자', '햄버거', '떡볶이', '보드카페', '만화카페', '퓨전한식', '토스트', '주류판매', '한식뷔페', '샤브샤브']);
const GENERIC = new Set(['한식', '양식', '일식', '중식', '분식', '술집', '카페', '간식', '아시아음식', '퓨전요리', '뷔페', '여가시설', '식품판매', '음식점']);
// '음식점 > 일식 > 초밥,롤' -> '초밥, 롤' / '카페 > 커피전문점 > 스타벅스' -> '커피전문점'
// 맨 끝이 체인 이름이면(가게 이름에 들어 있거나 브랜드 묶음 아래면) 한 칸 위 분류를 씀
function kakaoLeaf(c, name = '') {
  const seg = c.split(' > ').slice(1);
  let i = seg.length - 1;
  if (i >= 1 && (BRAND_PARENT.has(seg[i - 1]) || (i >= 2 && normName(name).includes(normName(seg[i]))))) i--;
  const leaf = seg[i];
  return !leaf || (i === 0 && GENERIC.has(leaf)) ? '' : leaf.replaceAll(',', ', ');
}

// 상가정보는 사업자 등록 이름, 주소라 간판과 다르거나(하이바 = 청불) 이사 간 옛 주소(심취 175m)에 남은 곳이 많음.
// 그래서 지도의 주변 가게는 카카오맵 장소(지금 간판 이름, 자리)로 보여주고, 짝 공공데이터의 도보 분, 층, 위생등급, 1호선 추천을 붙임.
// 카카오에 없는 공공데이터 가게(문 닫았거나 등록 이름만 남은 곳)는 지도에서 빼고 S.pubById 에만 남김 (우리 기록 연결, 옛 공유 링크용).
// 메모리에만 (카카오 규정: 검색 결과 저장 금지). 우리 기록으로 저장할 땐 공공데이터 좌표(p.src)만 씀
const baseName = s => normName(s).replace(/(부산대학교|부산대|장전동|장전|부산)(정문|북문|본|직영)?점$/, '').replace(/(본점|직영점)$/, '');
const KCAT = { 한식: '한식', 중식: '중식', 일식: '일식', 양식: '양식', 아시아음식: '아시안', 분식: '분식', 술집: '술집', 치킨: '간식', 패스트푸드: '간식', 도시락: '분식', 간식: '디저트', 카페: '디저트' };
function adoptKakao(ks) {
  const pubs = S.pub;
  const cellKey = (a, o) => `${Math.round(a / 0.001)},${Math.round(o / 0.001)}`; // 약 100m 칸, 이웃 칸까지만 비교
  const grid = new Map();
  for (const p of pubs) { const c = cellKey(p.lat, p.lng); grid.set(c, [...(grid.get(c) || []), p]); }
  const around = (lat, lng) => {
    const [ci, cj] = cellKey(lat, lng).split(',').map(Number), out = [];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(grid.get(`${ci + i},${cj + j}`) || []));
    return out;
  };
  // 1) 이름 겹치고 80m 안: 가까운 짝부터 1:1
  const cand = [];
  for (const k of ks) {
    const n = normName(k.place_name);
    for (const p of around(+k.y, +k.x)) {
      const pn = normName(p.name);
      if (!(pn.includes(n) || n.includes(pn) || (n.length >= 3 && pn.slice(0, 3) === n.slice(0, 3)))) continue;
      const d = meters(+k.y, +k.x, p.lat, p.lng);
      if (d <= 80) cand.push([d, k, p]);
    }
  }
  const pOfK = new Map(), used = new Set();
  const pair = (k, p) => { pOfK.set(k.id, p); used.add(p.id); };
  cand.sort((a, b) => a[0] - b[0]).forEach(([, k, p]) => pOfK.has(k.id) || used.has(p.id) || pair(k, p));
  // 2) 이사 간 가게: 같은 이름이 동네에 양쪽 다 하나뿐이면 800m 까지 (체인점, 한 글자 이름, 카페/음식점 엇갈림은 안 짝지음)
  const by = (xs, f) => xs.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) || []), x]), new Map());
  const kn = by(ks, k => baseName(k.place_name));
  for (const [n, ps] of by(pubs, p => baseName(p.name))) {
    const k = kn.get(n)?.length === 1 && kn.get(n)[0], p = ps[0];
    if (n.length < 2 || ps.length !== 1 || !k || pOfK.has(k.id) || used.has(p.id)) continue;
    if (meters(p.lat, p.lng, +k.y, +k.x) <= 800 && (p.cat === '디저트') === (k.category_group_code === 'CE7')) pair(k, p);
  }
  S.pub = ks.map(k => {
    const lng = +k.x, lat = +k.y, leaf = kakaoLeaf(k.category_name, k.place_name);
    const road = (k.road_address_name || k.address_name || '').replace(/^부산 금정구 /, '');
    const p = pOfK.get(k.id);
    let q;
    if (p) {
      q = { ...p, name: k.place_name, lng, lat, src: { lng: p.lng, lat: p.lat, addr: p.addr }, extra: { ...p.extra } };
      const d = meters(p.lat, p.lng, lat, lng);
      if (d > 40) { // 옛 주소: 걸어서 몇 분, 층은 새 자리 기준으로 다시
        q.moved = { d: Math.round(d), addr: p.addr, lng: p.lng, lat: p.lat };
        Object.assign(q, { addr: road || p.addr, floor: '' });
        delete q.extra.w;
      }
    } else {
      // 카카오에만 있는 곳: 30m 안 가장 가까운 공공데이터 가게(대개 같은 건물)의 좌표, 도보 분을 빌림
      const n = around(lat, lng).map(x => [meters(lat, lng, x.lat, x.lng), x]).filter(([d]) => d <= 30).sort((a, b) => a[0] - b[0])[0]?.[1];
      q = {
        id: 'k' + k.id, kakao: true, pub: true, name: k.place_name, cat: KCAT[k.category_name.split(' > ')[1]] || '한식', sub: leaf,
        lng, lat, addr: road, floor: '', extra: n?.extra.w ? { w: n.extra.w } : {}, src: n && { lng: n.lng, lat: n.lat, addr: n.addr },
      };
    }
    delete q.fz;
    S.pubById.set(q.id, q);
    S.kk.set(q.id, { leaf, id: k.id });
    S.links.set(q.id, k.id); // 오른쪽 카카오 패널도 지도에 보이는 이 장소로
    return q;
  });
  spread();
}

async function kakaoScan() {
  const ps = await kakaoPlaces();
  if (!ps) { S.kkState = 'off'; return; }
  S.kkState = 'loading';
  refresh();
  const K = window.kakao.maps;
  const found = new Map();
  const ask = (code, sw, ne, page) => new Promise(res => ps.categorySearch(code, (d, st, pg) => res({ d: st === 'OK' ? d : [], total: pg?.totalCount || 0 }),
    { bounds: new K.LatLngBounds(new K.LatLng(sw[1], sw[0]), new K.LatLng(ne[1], ne[0])), page }));
  // 한 번에 45곳까지만 주니까, 꽉 차면 4칸으로 쪼개서 다시 물음
  async function cell(code, sw, ne, depth) {
    const r = await ask(code, sw, ne, 1);
    if (r.total >= 45 && depth < 6) {
      const mx = (sw[0] + ne[0]) / 2, my = (sw[1] + ne[1]) / 2;
      await Promise.all([[sw, [mx, my]], [[mx, sw[1]], [ne[0], my]], [[sw[0], my], [mx, ne[1]]], [[mx, my], ne]].map(([a, b]) => cell(code, a, b, depth + 1)));
      return;
    }
    r.d.forEach(x => found.set(x.id, x));
    for (let p = 2; p <= Math.ceil(r.total / 15); p++) (await ask(code, sw, ne, p)).d.forEach(x => found.set(x.id, x));
  }
  try {
    await Promise.all(['FD6', 'CE7'].map(c => cell(c, [129.0790, 35.2255], [129.0945, 35.2425], 0)));
  } catch (x) { console.warn(x); S.kkState = 'off'; return; }
  adoptKakao([...found.values()]);
  S.kkState = 'done';
  refresh();
}

const pubOf = p => (p.pub ? p : S.pubById.get(p.publicId));
// 목록에 붙는 괄호 속 요약: 우리가 쓴 메뉴 > 1호선 추천 메뉴 > 카카오 분류 > 공공데이터 업종
function summary(p) {
  if (!p.pub && p.menu) return p.menu;
  const pub = pubOf(p);
  return pub?.extra?.metro?.menu || (pub && S.kk.get(pub.id)?.leaf) || (pub?.sub ? pub.sub.replaceAll('/', ', ') : p.cat);
}

/* ---------- 코스: 상황별 10곳씩, 도장깨기 ---------- */
const textOf = p => { const pub = pubOf(p); return `${p.cat} ${pub?.sub || ''} ${(pub && S.kk.get(pub.id)?.leaf) || ''} ${pub?.extra?.metro?.menu || ''} ${p.menu || ''}`; };
const has = re => p => re.test(textOf(p));
const COURSES = [
  { id: 'ours', t: '우리가 고른 집', d: '가본 곳 + 가보려고 찜한 곳' },
  { id: 'soup', t: '비 오는 날 국물', d: '국밥, 칼국수, 라멘, 짬뽕, 마라탕', fit: has(/국밥|해장국|칼국수|국수|라면|라멘|짬뽕|우동|찌개|전골|감자탕|순대국|순댓국|마라|쌀국수|샤브/) },
  { id: 'meat', t: '시험 끝난 날 고기', d: '삼겹살, 갈비, 곱창, 족발', fit: has(/육류|고기|삼겹|갈비|곱창|막창|족발|보쌈|닭요리|양꼬치|스테이크/) }, // '구이' 는 명란구이 같은 안주까지 걸려서 뺌
  { id: 'quick', t: '수업 사이 빠른 한 끼', d: '분식, 김밥, 토스트, 도시락, 버거', fit: has(/분식|김밥|떡볶이|토스트|도시락|덮밥|샌드위치|햄버거|버거/) },
  { id: 'jp', t: '일식 도장깨기', d: '초밥, 돈까스, 라멘, 덮밥', fit: p => p.cat === '일식' },
  { id: 'cn', t: '중식, 마라 투어', d: '짜장, 짬뽕, 마라탕, 양꼬치', fit: p => p.cat === '중식' },
  { id: 'world', t: '오늘은 이국적으로', d: '쌀국수, 파스타, 피자, 멕시칸', fit: p => p.cat === '아시안' || p.cat === '양식' },
  { id: 'drink', t: '둘이 한잔', d: '요리주점, 이자카야, 포차', fit: p => p.cat === '술집' },
  { id: 'sweet', t: '디저트 카페 순례', d: '디저트카페, 베이커리, 떡, 빙수', fit: has(/디저트|베이커리|제과|떡|아이스크림|빙수|도넛|케이크/) },
  { id: 'clean', t: '위생등급 받은 집', d: '부산시 위생등급 지정 업소', fit: p => !!pubOf(p)?.extra?.hygiene },
  { id: 'metro', t: '1호선이 추천한 집', d: '부산교통공사 역주변 맛집', fit: p => !!pubOf(p)?.extra?.metro },
  { id: 'near', t: '교육원에서 가까운 집', d: '교육원(과학기술연구동)에서 걸어서 가까운 순', fit: () => true, score: p => (isDone(p) ? 100 : 0) - labMin(p) },
];
const isDone = p => !p.pub && p.status === 'done';
// 고르는 순서: 이미 간 곳(진행도) > 우리 기록 > 위생등급, 1호선 추천 > 역에서 가까움
const courseScore = p => {
  const pub = pubOf(p);
  return (isDone(p) ? 100 : 0) + (!p.pub ? 2 : 0) + (pub?.extra?.hygiene ? 2 : 0) + (pub?.extra?.metro ? 2 : 0) - labMin(p) * 0.12;
};
function courseItems(c) {
  if (c.id === 'ours') return S.places.slice().sort(byRank);
  const mine = new Map(S.places.filter(p => p.publicId).map(p => [p.publicId, p]));
  const pool = [...S.pub.map(p => mine.get(p.id) || p), ...S.places.filter(p => !p.publicId)];
  return pool.filter(c.fit)
    .map(p => [(c.score || courseScore)(p), p])
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name, 'ko'))
    .slice(0, 10)
    .map(x => x[1]);
}

/* ---------- 지도 ---------- */
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://tiles.openfreemap.org/styles/positron',
  center: [129.0884, 35.2336],
  zoom: REDUCE ? 15.8 : 14.7,
  minZoom: 13.5,
  maxZoom: 19,
  maxBounds: [[129.05, 35.205], [129.125, 35.262]],
  dragRotate: false,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: { compact: true },
  localIdeographFontFamily: "'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.on('error', e => console.warn(e.error?.message || e));

const panel = $('#panel');
const narrow = () => innerWidth <= 720;
const pad = () => (narrow()
  ? { top: 64, left: 20, right: 20, bottom: panel.offsetHeight + 16 } // 위 64: 검색창
  : { top: 80, left: panel.offsetWidth + 48 + ($('#kpanel').hidden ? 0 : $('#kpanel').offsetWidth + 12), right: 40, bottom: 40 });
function visibleBox() { // 패널에 가린 부분 빼고 실제로 보이는 영역
  const p = pad();
  const { clientWidth: w, clientHeight: h } = map.getCanvas();
  const b = new maplibregl.LngLatBounds(map.unproject([p.left, h - p.bottom]), map.unproject([w - p.right, p.top]));
  return { b, c: b.getCenter() };
}

/* 지도 모양: 기본 / 3D */
const modeCtl = document.createElement('div');
modeCtl.className = 'maplibregl-ctrl modes';
modeCtl.innerHTML = [['flat', '지도'], ['3d', '3D']]
  .map(([m, t]) => `<button type="button" data-mode="${m}" aria-pressed="${m === 'flat'}">${t}</button>`).join('');
map.addControl({ onAdd: () => modeCtl, onRemove: () => modeCtl.remove() }, 'top-right');
modeCtl.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
// 국토부 건물 데이터가 있으면 그걸로 세우고 범위 밖은 OSM 평면 건물로 둠. 아직 없으면 OSM 3D
function applyMode() {
  const three = S.mode === '3d';
  const real = !!map.getLayer('bld-3d');
  map.setLayoutProperty('building-3d', 'visibility', three && !real ? 'visible' : 'none');
  map.setLayoutProperty('building', 'visibility', three && !real ? 'none' : 'visible');
  if (!real) return;
  for (const id of ['bld-3d', 'sel-3d', 'pub-3d']) map.setLayoutProperty(id, 'visibility', three ? 'visible' : 'none');
  for (const id of ['pub-dot', 'pub-label', 'pub-hit']) map.setLayoutProperty(id, 'visibility', three ? 'none' : 'visible'); // 3D 에선 층 블록이 대신
}
function setMode(m) {
  if (!map.getLayer('building-3d')) return;
  S.mode = m;
  const three = m === '3d';
  applyMode();
  three ? map.dragRotate.enable() : map.dragRotate.disable();
  map.easeTo({ pitch: three ? 58 : 0, bearing: three ? -20 : 0, zoom: three ? Math.max(map.getZoom(), 16.3) : map.getZoom(), padding: pad(), duration: REDUCE ? 0 : 1400 });
  modeCtl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
}

map.on('style.load', () => {
  const ko = ['get', 'name']; // 국내 OSM 기본 이름이 한글. name:ko 는 한자로 들어간 곳이 있음
  for (const l of map.getStyle().layers) {
    if (l.type !== 'symbol') continue;
    if (/shield|airport|country|state/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    else map.setLayoutProperty(l.id, 'text-field', ko);
  }
  // 바탕: 차분한 종이색, 길은 흰색, 물은 푸른 회색, 녹지는 옅은 초록
  const paint = [
    ['background', 'background-color', '#f0f0eb'],
    ['landuse_residential', 'fill-color', '#ecece6'],
    ['park', 'fill-color', '#dde7d4'],
    ['landcover_wood', 'fill-color', '#d9e4d0'],
    ['water', 'fill-color', '#c3d6e2'],
    ['waterway', 'line-color', '#b4cad8'],
    ['building', 'fill-color', '#e2e1da'],
    ['building', 'fill-outline-color', '#d2d1c9'],
    ['highway_minor', 'line-color', '#ffffff'],
    ['highway_major_casing', 'line-color', '#d8d8d0'],
    ['highway_major_inner', 'line-color', '#ffffff'],
    ['highway_path', 'line-color', '#e6e5de'],
    ['highway-name-minor', 'text-color', '#8a8e94'],
    ['highway-name-major', 'text-color', '#6f747b'],
  ];
  for (const [id, k, v] of paint) if (map.getLayer(id)) map.setPaintProperty(id, k, v);
  const layers = map.getStyle().layers;
  const firstLabel = layers.find(l => l.type === 'symbol')?.id;
  map.addLayer({
    id: 'campus', type: 'fill', source: 'openmaptiles', 'source-layer': 'landuse',
    filter: ['in', ['get', 'class'], ['literal', ['university', 'college']]],
    paint: { 'fill-color': '#e3e8ef' },
  }, 'building');
  // 3D 건물: 높이만큼 세움. 줌인할 때 땅에서 솟아오르게 높이도 줌에 맞춰 키움
  map.addLayer({
    id: 'building-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14,
    layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#ebeae4', 25, '#e0e1e4', 70, '#cdd2dc'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.6, ['coalesce', ['get', 'render_height'], 6]],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': .92,
    },
  }, firstLabel);
  map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: .38, position: [1.4, 210, 35] });
  map.addLayer({
    id: 'line1-casing', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation',
    filter: ['==', ['get', 'subclass'], 'subway'],
    paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 4, 18, 10] },
  }, firstLabel);
  map.addLayer({
    id: 'line1', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation',
    filter: ['==', ['get', 'subclass'], 'subway'],
    paint: { 'line-color': '#f06a00', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2, 18, 6] },
  }, firstLabel);
  map.addLayer({
    id: 'campus-name', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi',
    filter: ['in', ['get', 'subclass'], ['literal', ['university', 'college']]],
    layout: { 'text-field': ko, 'text-font': ['Noto Sans Bold'], 'text-size': 13 },
    paint: { 'text-color': '#6b7280', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
  });
});

// 타일 다 받을 때까지('load') 기다리지 않고 스타일만 준비되면 점, 핀 올림
const mapReady = new Promise(r => map.once('style.load', r));

// 같은 좌표(같은 건물)에 몰린 가게를 해바라기 모양으로 살짝 펼침 (4m 간격, 18곳이면 반지름 17m).
// 지도에 보이는 자리(p.at)만 바꾸고 실제 좌표는 그대로 (걸어서 몇 분, 건물 층 찾기는 실제 좌표로)
function spread() {
  const groups = new Map();
  for (const p of S.pub) { const k = `${p.lat},${p.lng}`; groups.set(k, [...(groups.get(k) || []), p]); }
  for (const g of groups.values()) {
    g.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    g.forEach((p, i) => {
      const r = 4 * Math.sqrt(i), a = i * 2.39996; // 황금각
      p.at = [p.lng + (r * Math.cos(a)) / (111320 * Math.cos((p.lat * Math.PI) / 180)), p.lat + (r * Math.sin(a)) / 111320];
    });
  }
}
const atOf = p => p.at || [p.lng, p.lat];

function pubGeo() {
  const taken = claimed();
  return {
    type: 'FeatureCollection',
    features: S.pub.filter(p => !taken.has(p.id)).map(p => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: atOf(p) }, properties: { id: p.id, name: p.name, cat: p.cat, menu: p.sub },
    })),
  };
}

/* 실제 건물 (국토부 GIS건물통합정보, tools/buildings.py): 높이 h(m), 지상층수 f */
const EMPTY = { type: 'FeatureCollection', features: [] };
function inRing(r, x, y) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i][1] > y) !== (r[j][1] > y) && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  }
  return c;
}
const inPoly = (g, x, y) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
  .some(([outer, ...holes]) => inRing(outer, x, y) && !holes.some(h => inRing(h, x, y)));
function bldOf(p) { // 가게 좌표가 들어 있는 건물
  if (!S.bld || !p) return null;
  return S.bld.features.find(f => {
    const [x0, y0, x1, y1] = f.bb;
    return p.lng >= x0 && p.lng <= x1 && p.lat >= y0 && p.lat <= y1 && inPoly(f.geometry, p.lng, p.lat);
  }) || null;
}
const floorOf = p => Number(pubOf(p)?.floor) || 0;
// 고른 가게 건물만 따로: 아래층 회색, 가게 층 주황, 위층 연회색으로 쌓음
function paintFloor() {
  if (!map.getSource('sel-bld')) return;
  const p = S.sel && find(S.sel);
  const b = bldOf(p);
  map.setFilter('bld-3d', b ? ['!=', ['get', 'i'], b.properties.i] : null);
  if (!b) { map.getSource('sel-bld').setData(EMPTY); return; }
  const { h, f } = b.properties;
  const fl = floorOf(p);
  const fh = h / f;
  const part = (lo, hi, c) => ({ type: 'Feature', geometry: b.geometry, properties: { lo, hi, c } });
  const parts = fl >= 1 && fl <= f
    ? [part(0, (fl - 1) * fh, '#cfd2d6'), part((fl - 1) * fh, fl * fh, '#f06a00'), part(fl * fh, h, '#e4e5e8')]
    : [part(0, h, '#cfd2d6')];
  map.getSource('sel-bld').setData({ type: 'FeatureCollection', features: parts.filter(x => x.properties.hi > x.properties.lo) });
}
const grow = v => ['interpolate', ['linear'], ['zoom'], 14, 0, 15.6, v]; // 줌인할 때 땅에서 솟아오름

// 3D: 공공데이터 가게를 그 층 높이의 작은 블록(한 변 5m)으로 세움. 층은 상가정보(없으면 1층), 층 높이는 국토부 건물 높이 / 층수
function floorBox(p) {
  if (!p.fz) {
    const b = bldOf(p)?.properties;
    const fh = b ? b.h / b.f : 3.3;
    const fl = Math.min(Math.max(floorOf(p), 1), b?.f || 99);
    p.fz = [(fl - 1) * fh, fl * fh - .4]; // 층 사이 살짝 띄움
  }
  return p.fz;
}
function pub3dGeo() {
  const taken = claimed();
  return {
    type: 'FeatureCollection',
    features: S.pub.filter(p => !taken.has(p.id)).map(p => {
      const [x, y] = atOf(p);
      const dx = 2.5 / (111320 * Math.cos((y * Math.PI) / 180)), dy = 2.5 / 111320;
      const [lo, hi] = floorBox(p);
      return {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[[x - dx, y - dy], [x + dx, y - dy], [x + dx, y + dy], [x - dx, y + dy], [x - dx, y - dy]]] },
        properties: { id: p.id, name: p.name, cat: p.cat, menu: p.sub, lo, hi },
      };
    }),
  };
}

function addBuildings() { // 3MB 라 첫 화면을 안 붙잡게 따로 늦게 올림
  const lbl = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
  map.addSource('bld', { type: 'geojson', data: S.bld });
  map.addLayer({
    id: 'bld-3d', type: 'fill-extrusion', source: 'bld', minzoom: 14, layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'h'], 0, '#ebeae4', 25, '#e0e1e4', 70, '#cdd2dc'],
      'fill-extrusion-height': grow(['get', 'h']),
      'fill-extrusion-opacity': .55, // 안쪽 가게 층 블록이 보이게
    },
  }, lbl);
  map.addSource('sel-bld', { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: 'sel-3d', type: 'fill-extrusion', source: 'sel-bld', minzoom: 14, layout: { visibility: 'none' },
    paint: { 'fill-extrusion-color': ['get', 'c'], 'fill-extrusion-base': grow(['get', 'lo']), 'fill-extrusion-height': grow(['get', 'hi']), 'fill-extrusion-opacity': .96 },
  }, lbl);
  map.addSource('pub3d', { type: 'geojson', data: pub3dGeo() });
  map.addLayer({
    id: 'pub-3d', type: 'fill-extrusion', source: 'pub3d', minzoom: 14, layout: { visibility: 'none' },
    paint: {
      'fill-extrusion-color': '#7a818c', // 주변 가게 = 회색 (색의 뜻은 style.css 맨 위)
      'fill-extrusion-base': grow(['get', 'lo']), 'fill-extrusion-height': grow(['get', 'hi']), 'fill-extrusion-opacity': .95,
    },
  }, 'bld-3d'); // 건물보다 먼저 그려서, 반투명 건물 벽 너머로 층 블록이 비쳐 보임
  map.on('click', 'pub-3d', e => select('pub:' + e.features[0].properties.id));
  map.on('mousemove', 'pub-3d', e => { map.getCanvas().style.cursor = 'pointer'; showTip(S.pubById.get(e.features[0].properties.id), e.point.x, e.point.y); });
  map.on('mouseleave', 'pub-3d', () => { map.getCanvas().style.cursor = ''; hideTip(); });
  syncDots();
  applyMode();
  paintFloor();
  if (S.view === 'detail' && S.sub === 'info') renderDetail(); // 위치 칸에 건물 층수, 높이
}

function setupLayers() {
  map.addSource('pub', { type: 'geojson', data: pubGeo() });
  map.addLayer({
    id: 'pub-dot', type: 'circle', source: 'pub',
    paint: {
      'circle-color': '#6f7580', // 주변 가게 = 회색. 분류는 색 대신 칩과 호버 카드로
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 2.2, 16, 3.6, 18, 6.5],
      'circle-stroke-color': '#fff',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 14, .4, 18, 1.5],
      'circle-opacity': 0,
      'circle-stroke-opacity': 0,
      'circle-opacity-transition': { duration: 700 },
      'circle-stroke-opacity-transition': { duration: 700 },
    },
  });
  map.addLayer({
    id: 'pub-label', type: 'symbol', source: 'pub', minzoom: 17.3,
    layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, .8], 'text-optional': true },
    paint: { 'text-color': '#5b6068', 'text-halo-color': '#fff', 'text-halo-width': 1.2 },
  });

  // 점이 작아서 누르기 어려움: 안 보이는 큰 원(pub-hit)으로 클릭을 받고, 여러 개 걸리면 누른 자리에서 제일 가까운 점
  map.addLayer({
    id: 'pub-hit', type: 'circle', source: 'pub',
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 7, 16, 10, 18, 15], 'circle-opacity': 0 },
  });
  const nearest = e => e.features.reduce((best, f) => {
    const q = map.project(f.geometry.coordinates);
    const d = (q.x - e.point.x) ** 2 + (q.y - e.point.y) ** 2;
    return d < best.d ? { d, f } : best;
  }, { d: Infinity }).f;
  map.on('click', 'pub-hit', e => select('pub:' + nearest(e).properties.id));
  map.on('mousemove', 'pub-hit', e => {
    map.getCanvas().style.cursor = 'pointer';
    showTip(S.pubById.get(nearest(e).properties.id), e.point.x, e.point.y);
  });
  map.on('mouseleave', 'pub-hit', () => { map.getCanvas().style.cursor = ''; hideTip(); });
  map.on('movestart', hideTip);

  for (const s of STATIONS) {
    const el = document.createElement('div');
    el.className = 'stn';
    el.innerHTML = `<b>1</b>${s.name}`;
    new maplibregl.Marker({ element: el, anchor: 'left', offset: [10, 0] }).setLngLat([s.lng, s.lat]).addTo(map);
  }
  const lab = document.createElement('div');
  lab.className = 'stn lab';
  lab.innerHTML = '<b>교</b>교육원 (시간 기준)';
  new maplibregl.Marker({ element: lab, anchor: 'left', offset: [-11, 0] }).setLngLat([LAB.lng, LAB.lat]).addTo(map);
}

function syncDots() {
  if (!map.getSource('pub')) return;
  map.getSource('pub').setData(pubGeo());
  const f = ['all'];
  if (S.cats.size) f.push(['in', ['get', 'cat'], ['literal', [...S.cats]]]);
  if (S.q) f.push(['in', S.q.toLowerCase(), ['downcase', ['concat', ['get', 'name'], ' ', ['get', 'menu']]]]);
  map.setFilter('pub-dot', f);
  map.setFilter('pub-label', f);
  map.setFilter('pub-hit', f);
  if (map.getSource('pub3d')) {
    map.getSource('pub3d').setData(pub3dGeo());
    map.setFilter('pub-3d', f);
    map.setPaintProperty('pub-3d', 'fill-extrusion-opacity', S.course ? .25 : .95);
  }
  const o = S.course ? .15 : S.tab === 'all' ? .75 : .32;
  map.setPaintProperty('pub-dot', 'circle-opacity', o);
  map.setPaintProperty('pub-dot', 'circle-stroke-opacity', o);
}

/* 우리 기록: HTML 마커 */
const pins = new Map();
const freshIds = new Set();
function syncPins() {
  const seen = new Set();
  S.places.forEach((p, i) => {
    seen.add(p.id);
    let m = pins.get(p.id);
    if (!m) {
      const el = document.createElement('div');
      el.className = 'pin-wrap';
      el.dataset.id = p.id;
      el.innerHTML = '<button class="pin" type="button"><span></span><b class="ck" aria-hidden="true"></b></button>';
      el.firstElementChild.style.animationDelay = booted ? '0ms' : `${600 + i * 55}ms`;
      el.addEventListener('click', ev => { ev.stopPropagation(); hideTip(); select(el.dataset.id); });
      el.addEventListener('mouseenter', () => { const r = el.getBoundingClientRect(); showTip(find(el.dataset.id), r.right - 6, r.top - 4); });
      el.addEventListener('mouseleave', hideTip);
      m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(map);
      pins.set(p.id, m);
    }
    m.setLngLat([p.lng, p.lat]);
    const el = m.getElement();
    const b = el.firstElementChild;
    b.firstElementChild.textContent = (p.cat || '?')[0];
    b.setAttribute('aria-label', p.name);
    b.classList.toggle('want', p.status === 'want');
    b.classList.toggle('on', S.sel === p.id);
    b.classList.toggle('fresh', freshIds.has(p.id));
    el.classList.toggle('off', !match(p));
    el.style.zIndex = S.sel === p.id ? 3 : p.status === 'want' ? 1 : 2;
  });
  freshIds.clear();
  for (const [id, m] of pins) if (!seen.has(id)) { m.remove(); pins.delete(id); }
}

/* 지도 호버 카드: 이름, 분류, 대표 메뉴, 우리 평점, 한 줄 평 (마우스 있는 화면만) */
const tip = $('#tip');
const notesOf = p => Object.entries(p.ratings || {}).filter(([, r]) => r.note).map(([w, r]) => `${w}: ${r.note}`).join(' / ');
function showTip(p, x, y) {
  if (!p || matchMedia('(hover: none)').matches) return;
  if (tip.dataset.k !== keyOf(p) || tip.hidden) {
    const a = p.pub ? null : avg(p);
    const menu = summary(p);
    const notes = p.pub ? '' : notesOf(p);
    const k = keyOf(p);
    tip.dataset.k = k;
    const ex = !p.photo && menuPhoto(p); // 메뉴 예시는 바로 그려서 카드가 나중에 커지지 않게
    tip.innerHTML = `<span class="t-img"${ex ? '' : ' hidden'}>${ex ? `<img src="${esc(ex.src)}" alt=""><em>메뉴 예시 사진</em>` : ''}</span><b>${esc(p.name)}</b>
      <span class="t-meta">${esc(p.cat)}${menu ? ` | ${esc(menu)}` : ''}</span>
      ${a ? `<span class="t-score">${squares(Math.round(a))}<em>${a.toFixed(1)}</em><small>리뷰 ${Object.keys(p.ratings).length}</small></span>` : !p.pub && p.status === 'want' ? '<span class="t-meta">가볼 곳</span>' : ''}
      ${notes ? `<span class="t-note">${esc(notes)}</span>` : ''}
      ${p.pub ? `<span class="t-src">${p.extra?.hygiene ? '위생등급 지정 | ' : ''}눌러서 카카오 별점 보기</span>` : ''}`;
    tip.hidden = false;
    if (!ex) photoFor(p).then(ph => { // 우리 사진은 받아온 뒤에 넣고 자리를 다시 잡음
      const box = tip.querySelector('.t-img');
      if (!ph || tip.dataset.k !== k || tip.hidden || !box) return;
      box.innerHTML = `<img src="${esc(ph.src)}" alt=""><em>${ph.ours ? '우리 사진' : '메뉴 예시 사진'}</em>`;
      box.hidden = false;
      placeTip(x, y);
    });
  }
  placeTip(x, y);
}
// 자리는 left/top 으로 (transform 은 등장 애니메이션 몫. 섞으면 왼쪽 위에서 날아옴)
function placeTip(x, y) {
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  tip.style.left = `${x + 16 + w > innerWidth - 8 ? x - w - 16 : x + 16}px`;
  tip.style.top = `${Math.max(8, Math.min(y + 12, innerHeight - h - 8))}px`;
}
function hideTip() { tip.hidden = true; }

// 공공데이터 선택/호버 표시용 네모. 움직임은 안쪽 <i> 에만 (바깥 transform 은 MapLibre 가 씀)
const ring = (() => {
  const el = document.createElement('div');
  el.className = 'ring';
  el.innerHTML = '<i></i>';
  return new maplibregl.Marker({ element: el });
})();
function showRing(p, soft) {
  if (!p?.pub) { ring.remove(); return; }
  const el = ring.getElement();
  const box = el.firstElementChild;
  el.classList.toggle('soft', !!soft);
  box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
  ring.setLngLat(atOf(p)).addTo(map);
}

/* 위치 찍기용 임시 핀 */
let draftPin = null;
function placeDraftPin() {
  const d = S.draft;
  if (!draftPin) {
    const el = document.createElement('div');
    el.className = 'pin-wrap draft';
    el.innerHTML = '<button class="pin" type="button" aria-label="위치 핀, 끌어서 옮기기"><span class="icon" style="--i:var(--i-plus)"></span></button>';
    draftPin = new maplibregl.Marker({ element: el, anchor: 'bottom', draggable: true });
    draftPin.on('dragend', () => { const ll = draftPin.getLngLat(); setDraftPos(ll.lng, ll.lat); });
  }
  draftPin.setLngLat([d.lng, d.lat]).addTo(map);
  document.body.classList.add('picking');
}
function dropDraftPin() {
  draftPin?.remove();
  document.body.classList.remove('picking');
}
function setDraftPos(lng, lat) {
  Object.assign(S.draft, { lng: +lng.toFixed(6), lat: +lat.toFixed(6) });
  draftPin?.setLngLat([S.draft.lng, S.draft.lat]);
  const h = $('#f-pos');
  if (h) h.innerHTML = `지도 클릭 또는 핀 끌기 | <b>${esc(walk(S.draft))}</b>`;
}
map.on('click', e => {
  if (S.view === 'form') setDraftPos(e.lngLat.lng, e.lngLat.lat);
});
map.on('moveend', () => { if (S.view === 'list' && (S.tab === 'all' || S.sort === 'near')) renderList(); });

/* ---------- 화면 ---------- */
const view = $('#view');

function setLive() {
  const el = $('#live');
  el.classList.toggle('on', S.live === 'on');
  $('#k-live').textContent = !db ? 'DB 연결 전' : S.live === 'on' ? '실시간' : '연결 중';
  const me = $('#me');
  me.textContent = canWrite() ? S.who : '연결';
  me.classList.toggle('on', canWrite());
}
$('#me').addEventListener('click', () => { go('settings'); if (narrow() && panel.dataset.sheet === 'min') sheet('mid'); });

function refresh() {
  const done = S.places.filter(p => p.status !== 'want').length;
  $('#k-done').textContent = fmt(done);
  $('#k-want').textContent = fmt(S.places.length - done);
  $('#k-pub').textContent = fmt(S.pub.length);
  setLive();
  if (S.view === 'list') document.activeElement?.id === 'q' ? renderList() : renderListShell();
  else if (S.view === 'detail') { if (find(S.sel)) { if (S.sub === 'info') renderDetail(); } else go(S.course ? 'course' : 'list'); }
  else if (S.view === 'course') renderCourse(false);
  if (booted) { syncPins(); syncDots(); }
}

const placeUrl = key => `${location.origin}${location.pathname}#place=${encodeURIComponent(key)}`;
function go(v) {
  S.view = panel.dataset.view = v; // 첫 화면(list)이 아니면 위 제목, 숫자 줄을 숨김 (style.css)
  if (v !== 'detail' && location.hash.startsWith('#place=')) history.replaceState(null, '', location.pathname + location.search);
  if (v !== 'form') { dropDraftPin(); S.draft = null; }
  if (v === 'list' || v === 'form' || v === 'course') { S.sel = null; showRing(null); if (booted) paintFloor(); }
  if (v === 'list' || v === 'form' || v === 'settings') { S.course = null; clearCoursePins(); }
  if (v !== 'detail') closeKakao();
  ({ list: renderListShell, detail: renderDetail, form: renderForm, settings: renderSettings, course: renderCourse })[v]();
  setLive();
  if (booted) syncPins();
  view.querySelector('.scroll')?.scrollTo(0, 0);
}

function counts() {
  const src = S.tab === 'ours' ? S.places : [...S.places, ...S.pub.filter(p => !claimed().has(p.id))];
  const n = {};
  for (const p of src) n[p.cat] = (n[p.cat] || 0) + 1;
  return n;
}

function renderListShell() {
  const n = counts();
  const tabs = `<div class="tabs four" role="tablist">
      <button role="tab" type="button" data-tab="course" aria-selected="${S.tab === 'course'}">코스</button>
      <button role="tab" type="button" data-tab="ours" aria-selected="${S.tab === 'ours'}">우리<em>${S.places.length}</em></button>
      <button role="tab" type="button" data-tab="all" aria-selected="${S.tab === 'all'}">주변<em>${fmt(S.pub.length)}</em></button>
      <button role="tab" type="button" data-tab="stats" aria-selected="${S.tab === 'stats'}">통계</button>
    </div>`;
  const foot = `<footer class="foot">
      <button type="button" class="btn primary" data-act="add"><span class="icon" aria-hidden="true" style="--i:var(--i-plus)"></span>맛집 추가</button>
    </footer>`;
  if (S.tab === 'course') {
    view.innerHTML = `<div class="pane">${tabs}<div class="scroll">${coursesHTML()}</div>${foot}</div>`;
    return;
  }
  if (S.tab === 'stats') {
    view.innerHTML = `<div class="pane">${tabs}<div class="scroll">${statsHTML()}</div>${foot}</div>`;
    return;
  }
  view.innerHTML = `<div class="pane">${tabs}
    <div class="filters">
      <div class="chips">
        <button type="button" class="chip${S.cats.size ? '' : ' on'}" data-cat="">전체</button>
        ${CATS.map(c => `<button type="button" class="chip${S.cats.has(c.k) ? ' on' : ''}" data-cat="${c.k}" aria-pressed="${S.cats.has(c.k)}">${c.k}<em>${n[c.k] || 0}</em></button>`).join('')}
      </div>
      <label class="search"><input id="q" type="search" placeholder="가게, 메뉴 검색" value="${esc(S.q)}" autocomplete="off" aria-label="검색"></label>
    </div>
    <div class="countbar">
      <p class="count" id="count"></p>
      <select id="sort" aria-label="우리 기록 정렬">${SORTS.map(([k, t]) => `<option value="${k}"${S.sort === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
    </div>
    <div class="scroll"><ol class="list" id="list"></ol></div>
    ${foot}
  </div>`;
  renderList();
}

function renderList() {
  const list = $('#list');
  if (!list) return;
  const { b, c } = visibleBox();
  const cmp = {
    score: byRank,
    reviews: (x, y) => nRev(y) - nRev(x) || byRank(x, y),
    near: (x, y) => meters(c.lat, c.lng, x.lat, x.lng) - meters(c.lat, c.lng, y.lat, y.lng),
    recent: (x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''),
    name: (x, y) => x.name.localeCompare(y.name, 'ko'),
  }[S.sort] || byRank;
  const ours = S.places.filter(match).sort(cmp);
  let items = ours;
  let label = `${ours.length}곳`;
  if (S.tab === 'all') {
    const taken = claimed();
    const near = S.pub
      .filter(x => !taken.has(x.id) && match(x) && b.contains([x.lng, x.lat]))
      .map(x => [meters(c.lat, c.lng, x.lat, x.lng), x])
      .sort((x, y) => x[0] - y[0])
      .map(x => x[1]);
    items = [...ours, ...near.slice(0, 80)];
    label = `우리 ${ours.length} + 화면 안 ${fmt(near.length)}곳${near.length > 80 ? ' (가까운 80)' : ''}`;
  }
  $('#count').textContent = label;
  if (!items.length) {
    list.innerHTML = S.tab === 'ours' && !S.places.length
      ? `<li class="empty" style="--i:0"><b>아직 기록 없음</b><span>지도 위 점 누르고 "우리 지도에 추가"</span><span>또는 아래 맛집 추가</span></li>`
      : `<li class="empty" style="--i:0"><b>조건에 맞는 곳 없음</b><span>분류나 검색어 바꾸기</span></li>`;
    return;
  }
  // 우리 기록은 "1. 두끼 (떡볶이 + 볶음밥, 순대)" 처럼 번호 + 대표 메뉴 + 평점 + 한 줄 평
  list.innerHTML = items.map((p, i) => {
    const on = S.sel === keyOf(p) ? ' on' : '';
    if (p.pub) {
      const flag = p.extra?.metro ? '<small class="flag">역 추천</small>' : p.extra?.hygiene ? '<small class="flag">위생</small>' : '';
      return `<li style="--i:${i}"><button type="button" class="item${on}" data-id="${esc(keyOf(p))}">
        <i class="sq"></i>
        <span class="nm">${esc(p.name)} <small>(${esc(summary(p))})</small></span>
        <span class="meta">${esc(p.cat)} | ${esc(walk(p))}</span>
        <span class="side">${flag}</span>
      </button></li>`;
    }
    const a = avg(p);
    const n = nRev(p);
    const notes = notesOf(p);
    return `<li style="--i:${i}"><button type="button" class="item ours${on}" data-id="${esc(p.id)}">
      <span class="rank${p.status === 'want' ? ' hollow' : ''}">${i + 1}</span>
      <span class="nm">${esc(p.name)}${p.menu ? ` <small>(${esc(p.menu)})</small>` : ''}</span>
      <span class="meta">${esc(p.cat)} | ${esc(walk(p))}${n ? ` | 리뷰 ${n}` : ''}${p.status === 'want' ? ' | 가볼 곳' : ''}</span>
      ${notes ? `<span class="sum">${esc(notes)}</span>` : ''}
      <span class="side">${a ? `<b>${a.toFixed(1)}</b>${squares(Math.round(a))}` : '<small>평점 없음</small>'}</span>
    </button></li>`;
  }).join('');
}

function coursesHTML() {
  const total = S.places.filter(isDone).length;
  return `<div class="courses">
    <p class="c-intro"><b>${total}</b>곳 도장 | 주변 ${fmt(S.pub.length)}곳 중 ${(total / Math.max(1, S.pub.length) * 100).toFixed(1)}% 정복${S.kkState === 'loading' ? '<span class="kk-load">메뉴 정보 불러오는 중</span>' : ''}</p>
    ${COURSES.map((c, i) => {
      const items = courseItems(c);
      const done = items.filter(isDone).length;
      const clear = items.length && done === items.length;
      return `<button type="button" class="course${clear ? ' clear' : ''}" data-course="${c.id}" style="--i:${i}">
        <span class="c-t">${c.t}</span>
        <span class="c-p">${clear ? '클리어' : `${done}/${items.length}`}</span>
        <span class="c-d">${c.d}</span>
        <span class="c-stamps">${items.map(p => `<i class="${isDone(p) ? 'on' : ''}"></i>`).join('') || '<em>아직 없음</em>'}</span>
      </button>`;
    }).join('')}
  </div>`;
}

/* 코스 안: 번호 + 이름 (요약) + 도장 */
let coursePins = [];
function clearCoursePins() { coursePins.forEach(m => m.remove()); coursePins = []; document.body.classList.remove('in-course'); }
function showCoursePins(items) {
  clearCoursePins();
  document.body.classList.add('in-course');
  items.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'cpin-wrap';
    el.style.zIndex = 4; // 우리 기록 핀보다 위
    el.innerHTML = `<button type="button" class="cpin${isDone(p) ? ' done' : ''}" style="animation-delay:${i * 70}ms">${i + 1}</button><span class="cpin-name">${esc(p.name)}<small>${esc(summary(p))}</small></span>`;
    el.addEventListener('click', ev => { ev.stopPropagation(); hideTip(); select(keyOf(p)); });
    el.addEventListener('mouseenter', () => { const r = el.getBoundingClientRect(); showTip(p, r.right - 6, r.top - 4); });
    el.addEventListener('mouseleave', hideTip);
    coursePins.push(new maplibregl.Marker({ element: el, anchor: 'left', offset: [-12, 0] }).setLngLat([p.lng, p.lat]).addTo(map)); // 번호 칸 가운데가 가게 위치
  });
}

function renderCourse(fit = true) {
  const c = COURSES.find(x => x.id === S.course);
  const items = courseItems(c);
  const done = items.filter(isDone).length;
  const clear = items.length && done === items.length;
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="courses"><span aria-hidden="true"></span>코스</button><span>${done}/${items.length} 도장</span></div>
    <header class="dhead">
      <p class="cat">${c.d}</p>
      <h2 tabindex="-1">${c.t}${clear ? '<span class="cleared">클리어</span>' : ''}</h2>
      <div class="meter" aria-label="${done}/${items.length}"><i style="width:${items.length ? (done / items.length) * 100 : 0}%"></i></div>
    </header>
    <div class="scroll"><ol class="list clist">${items.map((p, i) => {
      const k = keyOf(p);
      const head = i === 0 || isDone(items[i - 1]) !== isDone(p)
        ? `<li class="sec">${isDone(p) ? `가본 곳 ${done}` : `${c.id === 'ours' ? '찜해둔 곳, 아직 안 가봄' : '아직 안 가본 곳'} ${items.length - done}`}</li>`
        : '';
      const pub = pubOf(p);
      const a = p.pub ? null : avg(p);
      const tags = [walk(p), pub?.extra?.hygiene && '위생등급', pub?.extra?.metro && '1호선 추천', a && `우리 ${a.toFixed(1)}`].filter(Boolean).join(' | ');
      return `${head}<li style="--i:${i}" class="${isDone(p) ? 'done' : ''}${S.justStamped === k ? ' just' : ''}">
        <button type="button" class="item ours" data-id="${esc(k)}">
          <span class="rank${isDone(p) ? '' : ' hollow'}">${i + 1}</span>
          <span class="nm">${esc(p.name)} <small>(${esc(summary(p))})</small></span>
          <span class="meta">${esc(tags)}</span>
        </button>
        ${isDone(p) ? `<div class="done-side"><span class="stamp" aria-label="도장 찍음">도장</span>${canWrite() ? starPick(p) : ''}</div>` : `<button type="button" class="stamp-btn" data-stamp="${esc(k)}">도장 찍기</button>`}
      </li>`;
    }).join('') || '<li class="empty"><b>아직 없음</b><span>지도에서 가게 골라 추가하면 채워짐</span></li>'}</ol></div>
  </div>`;
  S.justStamped = null;
  showCoursePins(items);
  if (fit && items.length) {
    const b = new maplibregl.LngLatBounds();
    items.forEach(p => b.extend([p.lng, p.lat]));
    later(() => map.fitBounds(b, { padding: pad(), maxZoom: 17, duration: REDUCE ? 0 : 800 }));
  }
}

// 도장 찍기: 공공데이터 가게면 우리 기록(가봄)으로 새로 넣고, 가볼 곳이면 가봄으로 바꿈
// 주변 가게를 우리 기록으로: 좌표는 공공데이터(p.src, 짝 없으면 같은 건물 가게)만.
// 그것도 없으면(카카오에만 있고 30m 안에 공공데이터 가게도 없음) 지도 가운데 핀을 사람이 맞춰서 저장
const spotOf = p => p.src || (p.kakao ? null : p);
function adoptDraft(p, status) {
  const o = spotOf(p), c = map.getCenter();
  startDraft({ name: p.name, cat: p.cat, status, lng: o?.lng ?? +c.lng.toFixed(6), lat: o?.lat ?? +c.lat.toFixed(6), addr: o?.addr || '', publicId: p.id, menu: p.extra?.metro?.menu || '', tags: [] });
  if (!o) toast('핀을 가게 자리에 맞추고 저장');
}
async function stampPlace(key, btn) {
  if (!canWrite()) { toast('도장 찍으려면 먼저 연결'); go('settings'); return; }
  const p = find(key);
  if (!p || isDone(p)) return;
  if (p.pub && !spotOf(p)) { adoptDraft(p, 'done'); return; }
  const before = S.course && courseItems(COURSES.find(x => x.id === S.course));
  if (btn) { btn.disabled = true; btn.textContent = '찍는 중'; }
  try {
    if (p.pub) {
      const id = 'pub' + p.id;
      await rpc('save_place', {
        p: { id, name: p.name, cat: p.cat, status: 'done', lat: spotOf(p).lat, lng: spotOf(p).lng, addr: spotOf(p).addr, menu: p.extra?.metro?.menu || '', price: '', party: '', tags: [], public_id: p.id },
        _who: S.who, _score: null, _note: '',
      });
      freshIds.add(id);
      S.justStamped = id;
    } else {
      const mine = p.ratings?.[S.who];
      await rpc('save_place', {
        p: { id: p.id, name: p.name, cat: p.cat, status: 'done', lat: p.lat, lng: p.lng, addr: p.addr, menu: p.menu, price: p.price, party: p.party, tags: p.tags, public_id: p.publicId || null },
        _who: S.who, _score: mine?.score ?? null, _note: mine?.note ?? '',
      });
      S.justStamped = p.id;
    }
    await load();
    toast(`도장: ${p.name}`);
    if (before) {
      const after = courseItems(COURSES.find(x => x.id === S.course));
      if (after.length && after.every(isDone) && !before.every(isDone)) celebrate(COURSES.find(x => x.id === S.course).t);
      renderCourse(false);
    } else if (S.view === 'detail') {
      const np = S.places.find(x => x.publicId === p.id) || find(key);
      if (np) select(keyOf(np));
    }
  } catch (x) {
    toast(x.message, true);
    if (btn) { btn.disabled = false; btn.textContent = '도장 찍기'; }
  }
}

/* 우리 별점: 별 한 번 눌러 바로 저장. 별점 남기면 도장도 같이 찍힘 */
const starPick = p => {
  const mine = p.ratings?.[S.who]?.score || 0;
  return `<span class="pick" role="group" aria-label="내 별점">${[1, 2, 3, 4, 5].map(i =>
    `<button type="button" data-rate="${i}" data-rid="${esc(p.id)}" class="${i <= mine ? 'f' : ''}" aria-label="${i}점"></button>`).join('')}</span>`;
};
async function quickRate(id, score) {
  if (!canWrite()) { toast('별점 남기려면 먼저 연결'); go('settings'); return; }
  const p = S.places.find(x => x.id === id);
  if (!p) return;
  const note = p.ratings?.[S.who]?.note ?? '';
  try {
    await rpc('save_place', {
      p: { id: p.id, name: p.name, cat: p.cat, status: 'done', lat: p.lat, lng: p.lng, addr: p.addr, menu: p.menu, price: p.price, party: p.party, tags: p.tags, public_id: p.publicId || null },
      _who: S.who, _score: score, _note: note,
    });
    await load();
    toast(`${p.name} 별 ${score}개`);
  } catch (x) { toast(x.message, true); }
}

/* 넓은 화면: 카카오맵 장소 페이지를 패널 오른쪽에 따로 띄움 */
const kpanel = $('#kpanel');
async function openKakao(p) {
  const key = keyOf(p);
  if (kpanel.dataset.key === key && !kpanel.hidden) return;
  kpanel.dataset.key = key;
  kpanel.hidden = false;
  $('#kname').textContent = p.name;
  $('#kopen').href = kakaoSearch(p);
  $('#kbody').innerHTML = '<p class="loading">카카오맵에서 찾는 중</p>';
  let id = null;
  try { id = await kakaoIdFor(p); } catch (x) { console.warn(x); }
  if (kpanel.dataset.key !== key) return;
  if (id) $('#kopen').href = `https://place.map.kakao.com/${encodeURIComponent(id)}`;
  $('#kbody').innerHTML = id
    ? `<iframe class="kframe" src="https://place.map.kakao.com/${encodeURIComponent(id)}" title="카카오맵 ${esc(p.name)}"></iframe>`
    : `<div class="empty"><b>카카오맵에서 못 찾음</b><span>새로 생겼거나 이름이 다를 수 있음</span><a class="btn" href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵에서 직접 찾기</a></div>`;
  fitFrame();
}
// 카카오 장소 페이지는 좁으면 오른쪽이 잘림. 540px 로 그린 뒤 패널 폭에 맞게 줄여서 다 보이게
const FRAME_W = 540;
function fitFrame() {
  const f = $('#kbody .kframe');
  if (!f) return;
  const box = $('#kbody');
  const s = Math.min(1, box.clientWidth / FRAME_W);
  Object.assign(f.style, { flex: 'none', width: `${FRAME_W}px`, height: `${box.clientHeight / s}px`, transform: `scale(${s})`, transformOrigin: '0 0' });
}
addEventListener('resize', fitFrame);
function closeKakao() {
  if (kpanel.hidden) return;
  kpanel.hidden = true;
  kpanel.dataset.key = '';
  $('#kbody').innerHTML = '';
}
$('#kclose').addEventListener('click', closeKakao);
function foldKakao(on) {
  kpanel.classList.toggle('folded', on);
  const b = $('#kfold');
  b.textContent = on ? '카카오맵 펼치기' : '접기';
  b.setAttribute('aria-expanded', String(!on));
  store.set('kfold', on ? '1' : null);
  if (!on) requestAnimationFrame(fitFrame);
}
$('#kfold').addEventListener('click', () => foldKakao(!kpanel.classList.contains('folded')));
foldKakao(store.get('kfold') === '1');

function celebrate(title) {
  const el = document.createElement('div');
  el.className = 'burst';
  el.innerHTML = `<p><small>코스 클리어</small>${esc(title)}</p>${Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2;
    return `<i style="--x:${Math.round(Math.cos(a) * (120 + (i % 3) * 40))}px;--y:${Math.round(Math.sin(a) * (90 + (i % 4) * 30))}px"></i>`;
  }).join('')}`;
  document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}

function statsHTML() {
  const done = S.places.filter(p => p.status !== 'want');
  const rated = S.places.filter(p => avg(p) != null);
  const people = {};
  for (const p of S.places) for (const [who, r] of Object.entries(p.ratings || {})) (people[who] ??= []).push(r.score);
  const byCat = CATS.map(c => {
    const ps = done.filter(p => p.cat === c.k);
    return { ...c, n: ps.length, a: mean(ps.map(avg).filter(x => x != null)) };
  }).filter(x => x.n);
  const maxN = Math.max(1, ...byCat.map(x => x.n));
  const top = rated.slice().sort((a, b) => avg(b) - avg(a)).slice(0, 5);
  const hy = S.pub.filter(p => p.extra?.hygiene).length;
  const metro = S.pub.filter(p => p.extra?.metro).length;
  const all = mean(rated.map(avg));
  return `<section class="stats">
    <dl class="big">
      <div><dt>가본 곳</dt><dd>${done.length}</dd></div>
      <div><dt>평균 평점</dt><dd>${all ? all.toFixed(2) : '-'}</dd></div>
      <div><dt>가볼 곳</dt><dd>${S.places.length - done.length}</dd></div>
    </dl>
    <h3>사람별</h3>
    ${Object.keys(people).length ? `<ul class="rows">${Object.entries(people).map(([who, v]) => `<li><span>${esc(who)}</span><span class="bar"><i style="width:${(mean(v) / 5) * 100}%"></i></span><b>${mean(v).toFixed(2)}</b><em>${v.length}곳</em></li>`).join('')}</ul>` : '<p class="hint">평점 남기면 누가 더 짜게 주는지 보임</p>'}
    <h3>분류별 (가본 곳)</h3>
    ${byCat.length ? `<ul class="rows">${byCat.map(x => `<li><span>${x.k}</span><span class="bar"><i style="width:${(x.n / maxN) * 100}%"></i></span><b>${x.a ? x.a.toFixed(1) : '-'}</b><em>${x.n}곳</em></li>`).join('')}</ul>` : '<p class="hint">가본 곳 기록하면 채워짐</p>'}
    <h3>우리 평점 상위</h3>
    ${top.length ? `<ol class="top">${top.map(p => `<li><button type="button" class="item" data-id="${esc(p.id)}"><i class="sq"></i><span class="nm">${esc(p.name)}</span><span class="meta">${esc(p.cat)} | ${esc(walk(p))}</span><span class="side"><b>${avg(p).toFixed(1)}</b></span></button></li>`).join('')}</ol>` : '<p class="hint">아직 없음</p>'}
    <h3>주변 공공데이터</h3>
    <dl class="big small">
      <div><dt>음식점</dt><dd>${fmt(S.pub.length)}</dd></div>
      <div><dt>위생등급 지정</dt><dd>${hy}</dd></div>
      <div><dt>역 추천 맛집</dt><dd>${metro}</dd></div>
    </dl>
    <p class="note">${S.kkState === 'done' ? '가게 이름, 위치는 카카오맵. ' : ''}소상공인시장진흥공단 상가정보 ${esc(S.asOf)}, 부산광역시 위생등급 지정업소 2026.06, 부산교통공사 역주변 음식점 2022</p>
  </section>`;
}

function badges(p) {
  const x = p.pub ? p.extra : S.pubById.get(p.publicId)?.extra;
  const b = [];
  if (x?.hygiene) b.push(`<span class="badge" title="부산광역시 음식점 위생등급 지정업소">위생등급 지정<em>${day(x.hygiene)}</em></span>`);
  if (x?.metro) b.push(`<span class="badge metro" title="부산교통공사 역주변 음식점 (2022)"><b>1</b>${esc(x.metro.stn)} ${esc(x.metro.exit)}번 출구 추천<em>${esc(x.metro.menu)}</em></span>`);
  return b.length ? `<p class="badges">${b.join('')}</p>` : '';
}

// 메뉴, 리뷰 원문은 카카오가 저장, 가공을 막아서 여기 못 넣음. 대신 오른쪽 카카오 패널(폰은 탭)로 안내
const kakaoAt = () => (narrow() ? '카카오맵 탭' : '오른쪽 카카오 패널');
const placeAt = p => `${p.addr || ''}${p.floor ? ` ${p.floor}층` : ''}`.trim();
const row = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
const soft = t => `<span class="soft">${t}</span>`;
// 위치가 카카오맵과 다를 때 안내. 공공데이터는 옮겨서 보여주고, 우리 기록은 저장된 자리라 직접 옮겨야 함
// 우리 기록의 짝 공공데이터: 연결된 것, 없으면 옮기기 전 자리 60m 안의 같은 이름 (심취처럼 직접 넣은 곳)
const twin = p => pubOf(p) || S.pub.find(x => x.moved && baseName(x.name) === baseName(p.name) && meters(p.lat, p.lng, x.moved.lat, x.moved.lng) < 60);
function movedNote(p) {
  const pub = twin(p);
  if (!pub?.moved) return '';
  if (p.pub) return `<p class="hint">공공데이터 주소(${esc(pub.moved.addr)})가 옛 주소라 카카오맵 위치로 옮겨서 보여줌 (${pub.moved.d}m 차이)</p>`;
  const d = Math.round(meters(p.lat, p.lng, pub.lat, pub.lng));
  return d > 40 ? `<div class="warn"><p>카카오맵엔 ${d}m 떨어진 ${esc(pub.addr)} 에 있음</p>${canWrite() ? '<button type="button" class="btn" data-act="edit-move">핀 옮기러 가기</button>' : ''}</div>` : '';
}
// 위치 + 실제 건물 층수, 높이 (국토부 건물 데이터가 있을 때)
function whereAt(p) {
  const b = bldOf(p)?.properties;
  return `${esc(placeAt(p))}${b ? `<small>${b.f}층 건물, 높이 ${b.h}m</small>` : ''}`;
}
function infoPub(p) {
  const m = p.extra?.metro;
  return `<div class="detail">
    <figure class="dphoto" id="dphoto" hidden></figure>
    <dl class="facts">
      ${row('추천 메뉴', m ? `${esc(m.menu)}<small>부산교통공사 역주변 맛집 (2022)</small>` : soft(`${kakaoAt()}의 메뉴`))}
      ${row('리뷰 요약', soft(`${kakaoAt()} 맨 위`))}
      ${row('위치', whereAt(p))}
      ${row('전화', m?.tel && `${esc(m.tel)}<small>2022년 기준</small>`)}
    </dl>
    ${movedNote(p)}
    <div class="acts">
      <button type="button" class="btn primary" data-act="stamp">도장 찍기 (가봤음)</button>
      <button type="button" class="btn" data-act="adopt">가볼 곳에 추가</button>
    </div>
    <nav class="links"><a href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵 새 창</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
    <p class="note">${p.kakao || p.src ? `이름, 위치는 카카오맵 (열 때마다 새로 불러오고 저장 안 함)${p.src && !p.kakao ? `<br>도보 분, 층, 위생등급은 상가정보 ${esc(S.asOf)}` : ''}` : `소상공인시장진흥공단 상가(상권)정보 ${esc(S.asOf)} 기준<br>그사이 문 닫았거나 이름 바뀌었을 수 있음`}</p>
  </div>`;
}

function infoOurs(p) {
  const a = avg(p);
  const rates = Object.entries(p.ratings || {});
  return `<div class="detail">
    <figure class="dphoto" id="dphoto" hidden></figure>
    ${canWrite() ? `<div class="photo-acts"><label class="btn">${p.photo ? '사진 바꾸기' : '사진 올리기'}<input type="file" accept="image/*" data-photo="${esc(p.id)}" hidden></label>${p.photo ? '<button type="button" class="btn danger" data-act="photo-del">사진 지우기</button>' : ''}</div>` : ''}
    <dl class="facts">
      ${row('추천 메뉴', esc(p.menu || summary(p)) || '-')}
      ${row('1인 가격', esc(p.price) || '-')}
      ${row('리뷰 요약', p.status === 'want' && soft(`${kakaoAt()} 맨 위`))}
      ${row('위치', whereAt(p))}
    </dl>
    ${movedNote(p)}
    ${p.tags?.length ? `<p class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
    <section class="rates">
      <h3>우리 별점<b>${a ? a.toFixed(1) : '-'}</b></h3>
      ${canWrite() ? `<div class="mine"><span>내 별점 (${esc(S.who)})</span>${starPick(p)}</div>` : ''}
      ${rates.length ? rates.map(([who, r]) => `<div class="rate">
        <span class="who">${esc(who)}</span>${squares(r.score)}
        ${r.note ? `<p>${esc(r.note)}</p>` : ''}
      </div>`).join('') : '<p class="none">아직 평점 없음</p>'}
    </section>
    ${p.status === 'want' ? '<div class="acts"><button type="button" class="btn primary wide" data-act="stamp">도장 찍기 (가봤음)</button></div>' : ''}
    <div class="acts">
      <button type="button" class="btn" data-act="edit">${p.ratings?.[S.who] ? '수정' : '수정, 내 평점'}</button>
      <button type="button" class="btn danger" data-act="del">삭제</button>
    </div>
    <nav class="links"><a href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵 새 창</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
    <p class="byline">${esc(p.addedBy || '')} 추가 | ${day(p.updatedAt)} ${esc(p.updatedBy || '')} 수정</p>
  </div>`;
}

function renderDetail() {
  const p = find(S.sel);
  const wide = !narrow(); // 넓은 화면은 카카오맵을 오른쪽 별도 패널로, 폰은 탭으로
  if (wide) { S.sub = 'info'; const k0 = keyOf(p); later(() => { if (S.view === 'detail' && S.sel === k0) openKakao(p); }); }
  const k = S.sub === 'kakao';
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="back"><span aria-hidden="true"></span>${S.course ? '코스' : '목록'}</button><span class="top-r">${p.pub ? '주변 가게' : p.status === 'want' ? '가볼 곳' : '가봄'}<button type="button" class="share" data-act="share" aria-label="${esc(p.name)} 링크 공유"><span class="icon" aria-hidden="true" style="--i:var(--i-share)"></span></button></span></div>
    <header class="dhead">
      <p class="cat">${esc(p.cat)}${p.pub && p.sub ? ` | ${esc(p.sub)}` : ''}</p>
      <h2 tabindex="-1">${esc(p.name)}${isDone(p) ? '<span class="cleared">도장</span>' : ''}</h2>
      <p class="sumline">${esc(summary(p))}</p>
      <p class="walkbig" title="OSM 도보 길 기준"><b>${labMin(p)}<em>분</em></b><small>교육원에서 걸어서</small></p>
      ${badges(p)}
    </header>
    ${wide ? '' : `<div class="tabs" role="tablist">
      <button role="tab" type="button" data-sub="info" aria-selected="${!k}">${p.pub ? '정보' : '우리 기록'}</button>
      <button role="tab" type="button" data-sub="kakao" aria-selected="${k}">카카오맵 별점, 후기</button>
    </div>`}
    <div class="scroll${k ? ' frame' : ''}" id="dbody">${k ? '<p class="loading">카카오맵에서 찾는 중</p>' : p.pub ? infoPub(p) : infoOurs(p)}</div>
  </div>`;
  if (k) mountKakao(p);
  else fillPhoto(p);
}

function drawPhoto(fig, p, ph) {
  const c = ph.credit;
  fig.innerHTML = `<img src="${esc(ph.src)}" alt="${esc(p.name)} ${ph.ours ? '사진' : '메뉴 예시 사진'}"><figcaption>${ph.ours
      ? `우리 사진${ph.by ? ` | ${esc(ph.by)}` : ''}`
      : `메뉴 예시 (이 가게 사진 아님) | 사진 <a href="${esc(c.src)}" target="_blank" rel="noopener">${esc(c.by)}</a>, <a href="${esc(c.licenseUrl)}" target="_blank" rel="noopener">${esc(c.license)}</a>`}</figcaption>`;
  fig.hidden = false;
}
async function fillPhoto(p) {
  const fig = $('#dphoto');
  if (!fig) return;
  const ex = !p.photo && menuPhoto(p);
  if (ex) drawPhoto(fig, p, ex); // 바로 그려서 전환 새 화면에 같이 찍힘
  else {
    const mine = await ourPhoto(p);
    if (!mine || S.sel !== keyOf(p) || !fig.isConnected) return;
    drawPhoto(fig, p, { src: mine, ours: true, by: p.photoBy });
    return;
  }
  const r = await refPhoto(p); // 이 가게 진짜 사진일 수도 있는 카카오 검색 썸네일 (저장 안 함)
  if (!r || S.sel !== keyOf(p) || !fig.isConnected) return;
  fig.insertAdjacentHTML('beforeend', `<p class="refrow"><img src="${esc(r.thumb)}" alt=""><span>이 가게 참고 사진 (카카오 이미지 검색, 엉뚱할 수 있음)<br><a href="${esc(r.doc)}" target="_blank" rel="noopener">${esc(r.site || '출처')}</a></span></p>`);
  fig.hidden = false;
}

async function mountKakao(p) {
  const key = keyOf(p);
  let id = null;
  try { id = await kakaoIdFor(p); } catch (x) { console.warn(x); }
  const box = $('#dbody');
  if (S.sel !== key || S.sub !== 'kakao' || !box) return;
  box.innerHTML = id
    ? `<iframe class="kframe" src="https://place.map.kakao.com/${encodeURIComponent(id)}" title="카카오맵 ${esc(p.name)}"></iframe>`
    : `<div class="empty"><b>${KAKAO_KEY ? '카카오맵에서 못 찾음' : '카카오 키 설정 전'}</b><span>이름이 다르거나 새로 생긴 곳일 수 있음</span><a class="btn" href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵에서 직접 찾기</a></div>`;
}

const radios = (name, opts, cur, color) =>
  `<div class="seg">${opts.map(o => {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    return `<label><input type="radio" name="${name}" value="${esc(v)}"${String(cur) === String(v) ? ' checked' : ''}><span>${esc(t)}</span></label>`;
  }).join('')}</div>`;

function renderForm() {
  const d = S.draft;
  const mine = d.ratings?.[S.who] || {};
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="cancel"><span aria-hidden="true"></span>취소</button><span>${d.id ? '수정' : '새 맛집'}</span></div>
    <div class="scroll"><form class="form" id="f" novalidate>
      <label><span class="lbl">이름</span><input type="text" id="f-name" name="name" value="${esc(d.name)}" required maxlength="40" autocomplete="off"></label>
      <fieldset><legend>분류</legend>${radios('cat', CATS.map(c => c.k), d.cat)}</fieldset>
      <fieldset><legend>상태</legend>${radios('status', [['done', '가봄'], ['want', '가볼 곳']], d.status)}</fieldset>
      <fieldset><legend>위치</legend><p class="hint" id="f-pos">지도 클릭 또는 핀 끌기 | <b>${esc(walk(d))}</b></p></fieldset>
      <label><span class="lbl">추천 메뉴</span><input type="text" id="f-menu" name="menu" value="${esc(d.menu)}" maxlength="40" autocomplete="off"></label>
      <fieldset><legend>1인 가격</legend>${radios('price', PRICES, d.price)}</fieldset>
      <fieldset><legend>몇 명이 좋음</legend>${radios('party', PARTY, d.party)}</fieldset>
      <fieldset><legend>특징</legend><div class="seg">${TAGS.map(t => `<label><input type="checkbox" name="tags" value="${t}"${d.tags?.includes(t) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
      <fieldset><legend>내 평점 (${esc(S.who)})</legend><div class="seg stars">${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="score" value="${i}"${mine.score === i ? ' checked' : ''}><span>${i}</span></label>`).join('')}</div></fieldset>
      <label><span class="lbl">한 줄 평</span><input type="text" id="f-note" name="note" value="${esc(mine.note)}" maxlength="80" autocomplete="off"></label>
      <p class="err" id="f-err" hidden></p>
      <button class="btn primary" type="submit" id="f-save">저장</button>
    </form></div>
  </div>`;
  placeDraftPin();
  $('#f').addEventListener('submit', save);
}

async function save(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const d = S.draft;
  const err = $('#f-err');
  const name = fd.get('name').trim();
  if (!name || !fd.get('cat')) { err.textContent = '이름, 분류는 꼭 필요'; err.hidden = false; return; }
  const id = d.id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const score = Number(fd.get('score')) || null;
  const btn = $('#f-save');
  btn.disabled = true; btn.textContent = '저장 중';
  try {
    await rpc('save_place', {
      p: {
        id, name, cat: fd.get('cat'), status: fd.get('status') || 'done',
        lat: d.lat, lng: d.lng, addr: d.addr || '',
        menu: fd.get('menu').trim(), price: fd.get('price') || '', party: fd.get('party') || '',
        tags: fd.getAll('tags'), public_id: d.publicId || null,
      },
      _who: S.who, _score: score, _note: fd.get('note').trim(),
    });
    if (!d.id) freshIds.add(id);
    await load();
    toast(d.id ? '수정 저장됨' : `추가됨: ${name}`);
    dropDraftPin();
    S.draft = null;
    S.view = 'detail';
    S.sub = 'info';
    select(id);
    syncDots();
  } catch (x) {
    err.textContent = x.message; err.hidden = false;
    btn.disabled = false; btn.textContent = '저장';
  }
}

/* 연결 화면
   - 친구: 초대 링크(#invite=키)로 들어오면 이름만 입력
   - 개발자: 이름 + 암호로 연결, 연결 후 초대 링크 복사 */
function renderSettings() {
  const mode = S.invite ? 'invited' : canWrite() ? 'connected' : 'guest';
  const head = {
    invited: '<p class="who-card">초대 받음</p><p class="hint">이름만 정하면 바로 추가, 수정 가능</p>',
    connected: `<p class="who-card">${esc(S.who)} 로 연결됨</p>`,
    guest: '<p class="hint">보기만 할 땐 연결 필요 없음<br>친구는 받은 초대 링크로 들어오면 됨</p>',
  }[mode];
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="back"><span aria-hidden="true"></span>목록</button><span>연결</span></div>
    <div class="scroll"><form class="form" id="s">
      ${head}
      <label><span class="lbl">내 이름 (평점에 붙음, 서로 다르게)</span><input type="text" id="s-who" value="${esc(S.who)}" maxlength="20" placeholder="예: 진혁" autocomplete="off"></label>
      ${mode === 'guest' ? '<label><span class="lbl">관리자 암호</span><input type="password" id="s-pass" autocomplete="current-password"></label>' : ''}
      <p class="err" id="s-err" hidden></p>
      <button class="btn primary" type="submit" id="s-go">${{ invited: '시작', connected: '이름 저장', guest: '연결' }[mode]}</button>
      ${mode === 'connected' ? `
        <div class="acts">
          <button class="btn" type="button" data-act="invite">친구 초대 링크 복사</button>
          <button class="btn" type="button" data-act="logout">연결 끊기</button>
        </div>
        <p class="hint">링크 가진 사람은 누구나 수정 가능. 새면 암호 바꾸고 새 링크 보내기</p>
        <p class="invite-link" id="s-link" hidden></p>` : ''}
    </form></div>
  </div>`;
  $('#s').addEventListener('submit', connect);
}

async function connect(e) {
  e.preventDefault();
  const who = $('#s-who').value.trim();
  const err = $('#s-err');
  const fail = m => { err.textContent = m; err.hidden = false; $('#s-go').disabled = false; };
  if (!who) return fail('이름 입력');
  if (canWrite() && !S.invite) { // 이미 연결됨: 이름만 바꿈
    S.who = who; store.set('who', who);
    toast('이름 저장됨'); go('list');
    return;
  }
  if (!db) return fail('DB 설정 전');
  const invited = !!S.invite;
  const pass = S.invite || $('#s-pass')?.value;
  if (!pass) return fail('암호 입력');
  $('#s-go').disabled = true;
  const { data, error } = await db.rpc('check_pass', { pass });
  if (error) return fail(`확인 실패: ${error.message}`);
  if (!data) { S.invite = null; return fail(invited ? '초대 링크가 만료됨. 새 링크 받기' : '암호 틀림'); }
  S.who = who; S.pass = pass; S.invite = null;
  store.set('who', who); store.set('pass', pass);
  toast(`${who} 로 연결됨`);
  go('list');
}

/* 화면 전환: View Transition 을 패널에만 걸어서 그동안에도 지도는 계속 움직임.
   앞으로 = 오른쪽에서 들어옴, 뒤로 = 왼쪽에서, 같은 화면끼리 = 살짝 바뀜. 누른 줄의 이름은 상세 제목으로 이어짐.
   패널 범위 전환을 못 하는 브라우저는 그냥 바로 바뀜 (예전처럼 CSS 로 살짝 나타남) */
const VT = 'startViewTransition' in Element.prototype && !REDUCE;
if (VT) document.documentElement.classList.add('vt');
// 전환 중에 부른 무거운 일은 전환이 끝난 뒤에 (지도 비행, 카카오 패널). 동시에 돌면 패널이 끊겨 보임
let afterNav = null;
const later = fn => (afterNav ? afterNav.push(fn) : fn());
// 새 화면의 사진이 그려질 때까지 잠깐 기다렸다가 찍음 (끝나고 사진이 툭 나타나지 않게). 최대 .2초
const imgReady = () => {
  const img = $('#dphoto img');
  return img && Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 200))]);
};
function nav(update, { from, to, dir = 'forward' } = {}) {
  const settle = target => { if (dir !== 'fade') (target?.closest('button') || target)?.focus({ preventScroll: true }); };
  if (!VT) { update(); settle(to?.()); return; }
  if (from) from.style.viewTransitionName = 'hero';
  panel.dataset.vt = '';
  let target = null;
  const queue = [];
  const t = panel.startViewTransition({
    update: () => {
      if (from) from.style.viewTransitionName = '';
      afterNav = queue;
      try { update(); } finally { afterNav = null; }
      target = to?.() || null;
      if (target) target.style.viewTransitionName = 'hero';
      return imgReady();
    },
    types: [dir],
  });
  t.ready.catch(() => {}); // 빠르게 연달아 누르면 앞 전환은 건너뜀
  t.finished.finally(() => {
    delete panel.dataset.vt;
    if (target) target.style.viewTransitionName = '';
    settle(target);
    queue.forEach(fn => fn());
  });
}

function select(key, from) {
  const p = find(key);
  if (!p || S.view === 'form') return; // 입력 중엔 지도 클릭이 위치 찍기
  nav(() => selectNow(key), { from, to: () => $('.dhead h2'), dir: S.view === 'detail' ? 'fade' : 'forward' });
}
function selectNow(key) {
  const p = find(key);
  if (S.sel !== key) S.sub = 'info';
  S.sel = key;
  S.view = panel.dataset.view = 'detail';
  history.replaceState(null, '', placeUrl(key)); // 주소창 그대로 보내도 이 가게가 열림
  renderDetail();
  showRing(p);
  paintFloor();
  syncPins();
  if (narrow() && panel.dataset.sheet === 'min') sheet('mid');
  later(() => map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 17), padding: pad(), duration: REDUCE ? 0 : 800, essential: true }));
}

function startDraft(base) {
  if (!canWrite()) { toast('추가하려면 먼저 연결 (공유 암호)'); go('settings'); return; }
  const c = map.getCenter();
  S.draft = base || { name: '', cat: S.cats.size === 1 ? [...S.cats][0] : '', status: 'done', lng: +c.lng.toFixed(6), lat: +c.lat.toFixed(6), tags: [] };
  go('form');
}

/* 이벤트: 패널 안 클릭은 전부 여기서 */
view.addEventListener('click', async e => {
  const t = e.target.closest('[data-tab],[data-sub],[data-cat],[data-id],[data-act],[data-course],[data-stamp],[data-rate]');
  if (!t) return;
  if (t.dataset.rate) { quickRate(t.dataset.rid, Number(t.dataset.rate)); return; }
  if (t.dataset.course) {
    const id = t.dataset.course;
    nav(() => { S.course = id; go('course'); }, { from: t.querySelector('.c-t'), to: () => $('.dhead h2'), dir: 'forward' });
    return;
  }
  if (t.dataset.stamp) { stampPlace(t.dataset.stamp, t); return; }
  if (t.dataset.tab) { S.tab = t.dataset.tab; renderListShell(); syncDots(); return; }
  if (t.dataset.sub) {
    S.sub = t.dataset.sub;
    renderDetail();
    if (S.sub === 'kakao' && narrow()) sheet('max');
    return;
  }
  if (t.dataset.cat !== undefined) {
    const k = t.dataset.cat;
    if (!k) S.cats.clear();
    else S.cats.has(k) ? S.cats.delete(k) : S.cats.add(k);
    renderListShell(); syncPins(); syncDots();
    return;
  }
  if (t.dataset.id) { select(t.dataset.id, t.querySelector('.nm')); return; }
  const p = find(S.sel);
  switch (t.dataset.act) {
    case 'back': case 'cancel': {
      const key = S.sel;
      const toCourse = S.view === 'detail' && S.course;
      nav(() => go(toCourse ? 'course' : 'list'), {
        from: S.view === 'detail' ? $('.dhead h2') : null,
        to: () => (key ? $(`.item[data-id="${CSS.escape(key)}"] .nm`) : null),
        dir: 'backward',
      });
      break;
    }
    case 'courses': {
      const id = S.course;
      nav(() => { S.tab = 'course'; go('list'); }, { from: $('.dhead h2'), to: () => $(`.course[data-course="${id}"] .c-t`), dir: 'backward' });
      break;
    }
    case 'stamp': stampPlace(S.sel, t); break;
    case 'add': startDraft(); break;
    case 'settings': go('settings'); break;
    case 'adopt':
      adoptDraft(p, 'want');
      break;
    case 'edit':
      if (!canWrite()) { toast('수정하려면 먼저 연결 (공유 암호)'); go('settings'); break; }
      startDraft(structuredClone(p));
      break;
    case 'edit-move': { // 카카오 위치를 네모로 보여주고, 그 자리를 눌러 핀을 옮기게 (좌표는 사람이 찍은 값으로 저장)
      const t = twin(p);
      startDraft(structuredClone(p));
      if (!t || S.view !== 'form') break;
      showRing(t);
      map.flyTo({ center: atOf(t), zoom: 18, padding: pad(), duration: REDUCE ? 0 : 900 });
      toast('네모 친 자리를 눌러 핀을 옮기고 저장');
      break;
    }
    case 'del':
      if (!canWrite()) { toast('삭제하려면 먼저 연결 (공유 암호)'); break; }
      if (!t.classList.contains('armed')) {
        t.classList.add('armed'); t.textContent = '한 번 더 누르면 삭제';
        setTimeout(() => { t.classList.remove('armed'); t.textContent = '삭제'; }, 3000);
        break;
      }
      t.disabled = true;
      try {
        await rpc('delete_place', { _id: p.id });
        await load();
        toast(`삭제됨: ${p.name}`);
        go('list'); refresh();
      } catch (x) { toast(x.message, true); t.disabled = false; }
      break;
    case 'photo-del':
      try { await rpc('save_photo', { _place_id: p.id, _who: S.who, _data: null }); await load(); toast('사진 지움'); } catch (x) { toast(x.message, true); }
      break;
    case 'share': sharePlace(p); break;
    case 'logout':
      S.pass = null; store.set('pass', null);
      toast('연결 끊음'); go('list');
      break;
    case 'invite': {
      const link = `${location.origin}${location.pathname}#invite=${encodeURIComponent(S.pass)}`;
      const box = $('#s-link');
      box.textContent = link; box.hidden = false;
      try { await navigator.clipboard.writeText(link); toast('초대 링크 복사됨. 카톡으로 보내기'); }
      catch { getSelection().selectAllChildren(box); toast('아래 링크 길게 눌러 복사'); }
      break;
    }
  }
});
view.addEventListener('change', e => {
  if (e.target.dataset.photo && e.target.files[0]) { uploadPhoto(e.target.dataset.photo, e.target.files[0]); return; }
  if (e.target.id !== 'sort') return;
  S.sort = e.target.value;
  store.set('sort', S.sort);
  renderList();
});
view.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  S.q = e.target.value.trim();
  renderList(); syncPins(); syncDots();
});
view.addEventListener('pointerover', e => {
  const t = e.target.closest('.item');
  if (!t || S.view !== 'list') return;
  const p = find(t.dataset.id);
  pins.forEach((m, id) => m.getElement().classList.toggle('hover', id === t.dataset.id));
  if (p?.pub) showRing(p, true); else ring.remove();
});
view.addEventListener('pointerleave', () => {
  pins.forEach(m => m.getElement().classList.remove('hover'));
  if (S.view === 'list') ring.remove();
});

/* 지도 검색: 이름이 앞에서 맞는 것 > 이름 중간 > 메뉴, 분류. 우리 기록 먼저, 그다음 가까운 순 */
const mq = $('#mq');
const mres = $('#mres');
function searchAll(q) {
  const n = normName(q);
  if (!n) return [];
  const taken = claimed();
  return [...S.places, ...S.pub.filter(p => !taken.has(p.id))]
    .map(p => {
      const nm = normName(p.name);
      return [nm.startsWith(n) ? 0 : nm.includes(n) ? 1 : normName(textOf(p)).includes(n) ? 2 : 9, p];
    })
    .filter(([r]) => r < 9)
    .sort(([a, p], [b, q2]) => a - b || !!p.pub - !!q2.pub || labMin(p) - labMin(q2))
    .slice(0, 8)
    .map(([, p]) => p);
}
mq.addEventListener('input', () => {
  const q = mq.value.trim();
  const found = searchAll(q);
  mres.innerHTML = found.map(p => `<li><button type="button" data-k="${esc(keyOf(p))}"><b>${esc(p.name)}${p.pub ? '' : '<em>우리</em>'}</b><small>${esc(summary(p))} | 교육원 ${labMin(p)}분</small></button></li>`).join('')
    || '<li class="none">찾는 가게 없음</li>';
  mres.hidden = !q;
});
mq.addEventListener('keydown', e => {
  if (e.key === 'Enter') mres.querySelector('[data-k]')?.click();
  if (e.key === 'Escape') { mq.value = ''; mres.hidden = true; mq.blur(); }
});
mres.addEventListener('click', e => {
  const b = e.target.closest('[data-k]');
  if (!b) return;
  mq.value = '';
  mres.hidden = true;
  mq.blur();
  if (S.view === 'form') go('list');
  select(b.dataset.k);
});

// 가게 링크 공유: 폰(터치)은 공유 시트, 아니면 클립보드
async function sharePlace(p) {
  const url = placeUrl(keyOf(p));
  if (navigator.share && matchMedia('(hover: none)').matches) {
    try { await navigator.share({ title: p.name, text: `${p.name} | 부산대 밥지도`, url }); return; }
    catch (x) { if (x.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('링크 복사됨. 카톡에 붙여넣기'); }
  catch { prompt('이 링크를 복사해서 보내기', url); }
}

/* 폰 시트 */
function sheet(s) { panel.dataset.sheet = s; }
$('#handle').addEventListener('click', () => sheet({ min: 'mid', mid: 'max', max: 'min' }[panel.dataset.sheet]));

/* 토스트 */
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('bad', !!bad);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ---------- 시작 ---------- */
requestAnimationFrame(() => document.body.classList.add('ready'));
// 초대 링크(#invite=키): 키만 챙기고 주소창에서 바로 지움
const invite = location.hash.match(/^#invite=(.+)$/);
const placeLink = location.hash.match(/^#place=(.+)$/)?.[1];
if (invite) {
  S.invite = decodeURIComponent(invite[1]);
  history.replaceState(null, '', location.pathname + location.search);
}
go(S.invite ? 'settings' : 'list');
refresh();

(async () => {
  const bldLoad = fetch('data/buildings.json').then(r => (r.ok ? r.json() : null)).then(j => {
    if (!j) return;
    j.features.forEach((f, i) => {
      f.properties.i = i;
      const pts = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat(2);
      const xs = pts.map(c => c[0]), ys = pts.map(c => c[1]);
      f.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    });
    S.bld = j;
  }).catch(x => console.warn('건물 데이터 없음', x));
  fetch('data/menu-photos.json').then(r => r.json()).then(j => { S.menuPhotos = j.photos; }).catch(() => {});
  const pubLoad = fetch('data/public.json').then(r => r.json()).then(j => {
    S.asOf = j.asOf.replace(/^(\d{4})(\d{2})$/, '$1.$2');
    S.pub = j.rows.map(([id, name, cat, sub, lng, lat, addr, floor, extra]) => ({ id, name, cat, sub, lng, lat, addr, floor, extra: extra || {}, pub: true }));
    S.pubById = new Map(S.pub.map(p => [p.id, p]));
    for (const p of S.pub) if (p.extra.w) S.wByCoord.set(`${p.lat},${p.lng}`, p.extra.w);
    spread();
  });
  await Promise.all([pubLoad, load().catch(x => toast(x.message, true))]);
  refresh();
  await mapReady;
  setupLayers();
  syncPins();
  syncDots();
  booted = true;
  bldLoad.then(() => S.bld && addBuildings());
  subscribe();
  const linked = placeLink && decodeURIComponent(placeLink);
  kakaoScan().then(() => { if (linked && S.view !== 'detail' && find(linked)) select(linked); }).catch(x => { console.warn(x); S.kkState = 'off'; });
  if (linked && find(linked)) select(linked); // 공유 링크(#place=...)로 들어오면 그 가게부터
  if (!S.sel) map.fitBounds([[129.0762, 35.2262], [129.0935, 35.2405]], { padding: pad(), duration: REDUCE ? 0 : 1800, easing: t => 1 - Math.pow(1 - t, 3) });
  if (S.view === 'list') renderList();
})().catch(x => {
  console.error(x);
  toast('불러오기 실패. 새로고침', true);
});
