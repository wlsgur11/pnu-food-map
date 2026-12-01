'use strict';
/* 부산대 밥지도
   - data/public.json : 공공데이터(소상공인 상가정보 + 위생등급 + 역주변 맛집). 보조로 흐리게 표시
   - Supabase : 우리 둘 기록. 읽기는 누구나, 쓰기는 공유 암호(DB 함수가 확인). 실시간 구독
   - 카카오 : 가게 상세에서 카카오맵 장소 페이지(별점, 후기, 사진)를 패널 안에 띄움 */

// 셋 다 공개돼도 되는 키. Supabase 쓰기는 암호 함수로만, 카카오 키는 등록한 도메인에서만 동작
const SUPABASE_URL = 'https://yxjznlqwkvsmmmuecpns.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MHlSRAh9GN-5mJju-QmnYw_uTJ6H09u';
const KAKAO_KEY = '708da03c33f8017e205e4429d2b50492';
const VWORLD_KEY = ''; // 브이월드(국토교통부) 위성지도 키. 비어 있으면 위성 버튼 숨김
const ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving'; // OSM 도보 길찾기 (키 없음)

const CATS = [
  { k: '한식', c: '#d4492f' },
  { k: '중식', c: '#d39b00' },
  { k: '일식', c: '#2d6cb0' },
  { k: '양식', c: '#2f8a5b' },
  { k: '아시안', c: '#0f9294' },
  { k: '분식', c: '#e0557f' },
  { k: '간식', c: '#a0693a' },
  { k: '디저트', c: '#8557c4' },
  { k: '술집', c: '#4b5a75' },
];
const COLOR = Object.fromEntries(CATS.map(c => [c.k, c.c]));
const STATIONS = [
  { name: '부산대역', lng: 129.08936, lat: 35.22964 },
  { name: '장전역', lng: 129.08810, lat: 35.23821 },
];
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
// ponytail: 직선거리 x1.3 을 분속 75m 로 나눈 어림값. 실제 길찾기는 카카오맵에서
function walk(p) {
  let best;
  for (const s of STATIONS) {
    const d = meters(p.lat, p.lng, s.lat, s.lng);
    if (!best || d < best.d) best = { name: s.name, d };
  }
  return `${best.name} ${Math.max(1, Math.round(best.d * 1.3 / 75))}분`;
}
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
  asOf: '',
  cats: new Set(),
  tab: 'ours',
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
  mode: 'flat', // flat | 3d | sat
  route: null, // { from, toKey, dist, min }
  pickFrom: null, // '다른 가게에서' 고르는 중이면 목적지 key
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
  const [p, r, l] = await Promise.all([
    db.from('places').select('*'),
    db.from('ratings').select('*'),
    db.from('kakao_links').select('*'),
  ]);
  const err = p.error || r.error || l.error;
  if (err) throw new Error(`DB 읽기 실패: ${err.message}`);
  const rs = {};
  for (const x of r.data) (rs[x.place_id] ??= {})[x.who] = { score: x.score, note: x.note, at: x.updated_at };
  const list = p.data.map(x => ({
    id: x.id, name: x.name, cat: x.cat, status: x.status, lat: x.lat, lng: x.lng,
    addr: x.addr, menu: x.menu, price: x.price, party: x.party, tags: x.tags || [],
    publicId: x.public_id, addedBy: x.added_by, updatedBy: x.updated_by, updatedAt: x.updated_at, createdAt: x.created_at,
    ratings: rs[x.id] || {},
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

/* ---------- 길찾기 (도보) ---------- */
const EMPTY = { type: 'FeatureCollection', features: [] };
const INK = '#15171a';
let fromPin = null;
let routeAnim = 0;

const kakaoRoute = (p, from) => (from
  ? `https://map.kakao.com/link/from/${encodeURIComponent(from.name)},${from.lat},${from.lng}/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`
  : `https://map.kakao.com/link/to/${encodeURIComponent(p.name)},${p.lat},${p.lng}`);

function routeText() {
  const r = S.route;
  if (S.pickFrom) return '지도에서 출발할 가게 누르기';
  if (!r || r.toKey !== S.sel) return '출발점 고르면 걸어서 몇 분인지 길로 보여줌';
  if (r.busy) return `${esc(r.from.name)}에서 길 찾는 중`;
  return `<b>${esc(r.from.name)}에서 도보 ${r.min}분</b><em>${fmt(Math.round(r.dist))}m</em>`;
}
function paintRoute() {
  const out = $('#route-out');
  if (!out) return;
  out.innerHTML = routeText();
  out.classList.toggle('busy', !!(S.pickFrom || S.route?.busy));
  const p = find(S.sel);
  const a = $('.route-kakao');
  if (p && a) a.href = kakaoRoute(p, S.route?.toKey === S.sel && !S.route.busy ? S.route.from : null);
  view.querySelectorAll('[data-from]').forEach(b => b.setAttribute('aria-pressed', String(
    (b.dataset.from === 'pick' && !!S.pickFrom) || (S.route?.toKey === S.sel && S.route.from.name === (b.dataset.from === 'me' ? '내 위치' : b.dataset.from)))));
}
function routeHTML(p) {
  return `<section class="route">
    <h3>여기까지 걸어서</h3>
    <div class="from">${STATIONS.map(s => `<button type="button" data-from="${s.name}">${s.name}</button>`).join('')}<button type="button" data-from="me">내 위치</button><button type="button" data-from="pick">다른 가게</button></div>
    <p class="route-out" id="route-out">${routeText()}</p>
    <a class="route-kakao" href="${kakaoRoute(p, null)}" target="_blank" rel="noopener">카카오맵 길찾기 (버스, 지하철 포함)</a>
  </section>`;
}

async function findRoute(from, toKey) {
  const to = find(toKey);
  if (!to) return;
  const job = { from, toKey, busy: true };
  S.route = job;
  paintRoute();
  try {
    const r = await fetch(`${ROUTER}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`).then(x => x.json());
    if (r.code !== 'Ok' || !r.routes?.length) throw new Error('no route');
    if (S.route !== job) return; // 그사이 다른 출발점을 고름
    const best = r.routes[0];
    Object.assign(job, { busy: false, dist: best.distance, min: Math.max(1, Math.round(best.duration / 60)) });
    map.getSource('route').setData(best.geometry);
    drawIn();
    fromPin ??= new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'from-pin', innerHTML: '<span>출발</span>' }), anchor: 'bottom' });
    fromPin.setLngLat([from.lng, from.lat]).addTo(map);
    const b = new maplibregl.LngLatBounds();
    best.geometry.coordinates.forEach(c => b.extend(c));
    const p = pad();
    map.fitBounds(b, { padding: { top: p.top + 40, left: p.left + 20, right: p.right + 20, bottom: p.bottom + 20 }, maxZoom: 17.5, duration: REDUCE ? 0 : 900 });
  } catch {
    if (S.route === job) S.route = null;
    toast('길을 못 찾음. 잠시 뒤 다시', true);
  }
  paintRoute();
}

// 출발점에서 가게까지 선이 그려지듯 나타남
function drawIn() {
  cancelAnimationFrame(routeAnim);
  const t0 = performance.now();
  const D = REDUCE ? 1 : 1000;
  const step = now => {
    const t = Math.min(1, (now - t0) / D);
    const e = 1 - Math.pow(1 - t, 3);
    map.setPaintProperty('route-line', 'line-gradient', ['step', ['line-progress'], INK, Math.max(e, 1e-6), 'rgba(21,23,26,0)']);
    if (t < 1) routeAnim = requestAnimationFrame(step);
  };
  routeAnim = requestAnimationFrame(step);
}

function clearRoute() {
  S.route = null;
  S.pickFrom = null;
  document.body.classList.remove('picking-from');
  cancelAnimationFrame(routeAnim);
  map.getSource('route')?.setData(EMPTY);
  fromPin?.remove();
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
  localIdeographFontFamily: "'SUIT Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
});
map.touchZoomRotate.disableRotation();
map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
map.on('error', e => console.warn(e.error?.message || e));

const panel = $('#panel');
const narrow = () => innerWidth <= 720;
const pad = () => (narrow() ? { top: 40, left: 20, right: 20, bottom: panel.offsetHeight + 16 } : { top: 40, left: panel.offsetWidth + 48, right: 40, bottom: 40 });
function visibleBox() { // 패널에 가린 부분 빼고 실제로 보이는 영역
  const p = pad();
  const { clientWidth: w, clientHeight: h } = map.getCanvas();
  const b = new maplibregl.LngLatBounds(map.unproject([p.left, h - p.bottom]), map.unproject([w - p.right, p.top]));
  return { b, c: b.getCenter() };
}

/* 지도 모양: 기본 / 3D / 위성 */
const modeCtl = document.createElement('div');
modeCtl.className = 'maplibregl-ctrl modes';
modeCtl.innerHTML = [['flat', '지도'], ['3d', '3D'], ...(VWORLD_KEY ? [['sat', '위성']] : [])]
  .map(([m, t]) => `<button type="button" data-mode="${m}" aria-pressed="${m === 'flat'}">${t}</button>`).join('');
map.addControl({ onAdd: () => modeCtl, onRemove: () => modeCtl.remove() }, 'top-right');
modeCtl.addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); });
function setMode(m) {
  if (!map.getLayer('building-3d')) return;
  S.mode = m;
  const three = m === '3d';
  map.setLayoutProperty('building-3d', 'visibility', three ? 'visible' : 'none');
  map.setLayoutProperty('building', 'visibility', three ? 'none' : 'visible');
  if (map.getLayer('sat')) map.setLayoutProperty('sat', 'visibility', m === 'sat' ? 'visible' : 'none');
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
  const firstRoad = layers.find(l => l['source-layer'] === 'transportation')?.id;
  map.addLayer({
    id: 'campus', type: 'fill', source: 'openmaptiles', 'source-layer': 'landuse',
    filter: ['in', ['get', 'class'], ['literal', ['university', 'college']]],
    paint: { 'fill-color': '#e3e8ef' },
  }, 'building');
  if (VWORLD_KEY) {
    map.addSource('sat', {
      type: 'raster', tileSize: 256, maxzoom: 19,
      tiles: [`https://api.vworld.kr/req/wmts/1.0.0/${VWORLD_KEY}/Satellite/{z}/{y}/{x}.jpeg`],
      attribution: '위성사진 © 브이월드(국토교통부)',
    });
    map.addLayer({ id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 300 } }, firstRoad);
  }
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

function pubGeo() {
  const taken = claimed();
  return {
    type: 'FeatureCollection',
    features: S.pub.filter(p => !taken.has(p.id)).map(p => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { id: p.id, name: p.name, cat: p.cat, menu: p.sub },
    })),
  };
}

function setupLayers() {
  map.addSource('pub', { type: 'geojson', data: pubGeo() });
  map.addLayer({
    id: 'pub-dot', type: 'circle', source: 'pub',
    paint: {
      'circle-color': ['match', ['get', 'cat'], ...CATS.flatMap(c => [c.k, c.c]), '#999'],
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
  map.addSource('route', { type: 'geojson', data: EMPTY, lineMetrics: true });
  map.addLayer({
    id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': '#ffffff', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 6, 18, 12] },
  }, 'pub-dot');
  map.addLayer({
    id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 3, 18, 6], 'line-gradient': ['step', ['line-progress'], INK, 1e-6, 'rgba(21,23,26,0)'] },
  }, 'pub-dot');

  map.on('click', 'pub-dot', e => select('pub:' + e.features[0].properties.id));
  map.on('mousemove', 'pub-dot', e => {
    map.getCanvas().style.cursor = 'pointer';
    showTip(S.pubById.get(e.features[0].properties.id), e.point.x, e.point.y);
  });
  map.on('mouseleave', 'pub-dot', () => { map.getCanvas().style.cursor = ''; hideTip(); });
  map.on('movestart', hideTip);

  for (const s of STATIONS) {
    const el = document.createElement('div');
    el.className = 'stn';
    el.innerHTML = `<b>1</b>${s.name}`;
    new maplibregl.Marker({ element: el, anchor: 'left', offset: [10, 0] }).setLngLat([s.lng, s.lat]).addTo(map);
  }
}

function syncDots() {
  if (!map.getSource('pub')) return;
  map.getSource('pub').setData(pubGeo());
  const f = ['all'];
  if (S.cats.size) f.push(['in', ['get', 'cat'], ['literal', [...S.cats]]]);
  if (S.q) f.push(['in', S.q.toLowerCase(), ['downcase', ['concat', ['get', 'name'], ' ', ['get', 'menu']]]]);
  map.setFilter('pub-dot', f);
  map.setFilter('pub-label', f);
  const o = S.tab === 'all' ? .75 : .32;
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
      el.innerHTML = '<button class="pin" type="button"><span></span></button>';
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
    b.style.setProperty('--c', COLOR[p.cat] || '#555');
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
    const menu = p.pub ? p.extra?.metro?.menu || p.sub : p.menu;
    const notes = p.pub ? '' : notesOf(p);
    tip.dataset.k = keyOf(p);
    tip.innerHTML = `<b>${esc(p.name)}</b>
      <span class="t-meta"><i style="--c:${COLOR[p.cat] || '#999'}"></i>${esc(p.cat)}${menu ? ` | ${esc(menu)}` : ''}</span>
      ${a ? `<span class="t-score">${squares(Math.round(a))}<em>${a.toFixed(1)}</em><small>리뷰 ${Object.keys(p.ratings).length}</small></span>` : !p.pub && p.status === 'want' ? '<span class="t-meta">가볼 곳</span>' : ''}
      ${notes ? `<span class="t-note">${esc(notes)}</span>` : ''}
      ${p.pub ? `<span class="t-src">${p.extra?.hygiene ? '위생등급 지정 | ' : ''}눌러서 카카오 별점 보기</span>` : ''}`;
    tip.hidden = false;
  }
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  const left = x + 16 + w > innerWidth - 8 ? x - w - 16 : x + 16;
  const top = Math.max(8, Math.min(y + 12, innerHeight - h - 8));
  tip.style.transform = `translate(${left}px, ${top}px)`;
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
  ring.setLngLat([p.lng, p.lat]).addTo(map);
}

/* 위치 찍기용 임시 핀 */
let draftPin = null;
function placeDraftPin() {
  const d = S.draft;
  if (!draftPin) {
    const el = document.createElement('div');
    el.className = 'pin-wrap draft';
    el.innerHTML = '<button class="pin" type="button" aria-label="위치 핀, 끌어서 옮기기"><span>+</span></button>';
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
  else if (S.view === 'detail') { if (find(S.sel)) { if (S.sub === 'info') renderDetail(); } else go('list'); }
  if (booted) { syncPins(); syncDots(); }
}

function go(v) {
  S.view = v;
  if (v !== 'form') { dropDraftPin(); S.draft = null; }
  if (v === 'list' || v === 'form') { S.sel = null; showRing(null); clearRoute(); }
  ({ list: renderListShell, detail: renderDetail, form: renderForm, settings: renderSettings })[v]();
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
  const tabs = `<div class="tabs three" role="tablist">
      <button role="tab" type="button" data-tab="ours" aria-selected="${S.tab === 'ours'}">우리 기록<em>${S.places.length}</em></button>
      <button role="tab" type="button" data-tab="all" aria-selected="${S.tab === 'all'}">주변 전체<em>${fmt(S.pub.length)}</em></button>
      <button role="tab" type="button" data-tab="stats" aria-selected="${S.tab === 'stats'}">통계</button>
    </div>`;
  const foot = `<footer class="foot">
      <button type="button" class="btn primary" data-act="add">+ 맛집 추가</button>
    </footer>`;
  if (S.tab === 'stats') {
    view.innerHTML = `<div class="pane">${tabs}<div class="scroll">${statsHTML()}</div>${foot}</div>`;
    return;
  }
  view.innerHTML = `<div class="pane">${tabs}
    <div class="filters">
      <div class="ratio${S.cats.size ? ' some' : ''}" aria-hidden="true">${CATS.map(c => `<i class="${S.cats.has(c.k) ? 'on' : ''}" style="--c:${c.c};flex-grow:${n[c.k] || 0}"></i>`).join('')}</div>
      <div class="chips">
        <button type="button" class="chip${S.cats.size ? '' : ' on'}" data-cat="">전체</button>
        ${CATS.map(c => `<button type="button" class="chip${S.cats.has(c.k) ? ' on' : ''}" data-cat="${c.k}" style="--c:${c.c}" aria-pressed="${S.cats.has(c.k)}"><i></i>${c.k}<em>${n[c.k] || 0}</em></button>`).join('')}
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
      ? `<li class="empty" style="--i:0"><b>아직 기록 없음</b><span>지도 위 점 누르고 "우리 지도에 추가"</span><span>또는 아래 + 맛집 추가</span></li>`
      : `<li class="empty" style="--i:0"><b>조건에 맞는 곳 없음</b><span>분류나 검색어 바꾸기</span></li>`;
    return;
  }
  // 우리 기록은 "1. 두끼 (떡볶이 + 볶음밥, 순대)" 처럼 번호 + 대표 메뉴 + 평점 + 한 줄 평
  list.innerHTML = items.map((p, i) => {
    const on = S.sel === keyOf(p) ? ' on' : '';
    if (p.pub) {
      const flag = p.extra?.metro ? '<small class="flag">역 추천</small>' : p.extra?.hygiene ? '<small class="flag">위생</small>' : '';
      return `<li style="--i:${i}"><button type="button" class="item${on}" data-id="${esc(keyOf(p))}">
        <i class="sq" style="--c:${COLOR[p.cat] || '#999'}"></i>
        <span class="nm">${esc(p.name)}</span>
        <span class="meta">${esc(p.sub)} | ${esc(walk(p))}</span>
        <span class="side">${flag}</span>
      </button></li>`;
    }
    const a = avg(p);
    const n = nRev(p);
    const notes = notesOf(p);
    return `<li style="--i:${i}"><button type="button" class="item ours${on}" data-id="${esc(p.id)}">
      <span class="rank${p.status === 'want' ? ' hollow' : ''}" style="--c:${COLOR[p.cat] || '#999'}">${i + 1}</span>
      <span class="nm">${esc(p.name)}${p.menu ? ` <small>(${esc(p.menu)})</small>` : ''}</span>
      <span class="meta">${esc(p.cat)} | ${esc(walk(p))}${n ? ` | 리뷰 ${n}` : ''}${p.status === 'want' ? ' | 가볼 곳' : ''}</span>
      ${notes ? `<span class="sum">${esc(notes)}</span>` : ''}
      <span class="side">${a ? `<b>${a.toFixed(1)}</b>${squares(Math.round(a))}` : '<small>평점 없음</small>'}</span>
    </button></li>`;
  }).join('');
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
    ${byCat.length ? `<ul class="rows">${byCat.map(x => `<li><span><i class="dot" style="--c:${x.c}"></i>${x.k}</span><span class="bar"><i style="width:${(x.n / maxN) * 100}%;--c:${x.c}"></i></span><b>${x.a ? x.a.toFixed(1) : '-'}</b><em>${x.n}곳</em></li>`).join('')}</ul>` : '<p class="hint">가본 곳 기록하면 채워짐</p>'}
    <h3>우리 평점 상위</h3>
    ${top.length ? `<ol class="top">${top.map(p => `<li><button type="button" class="item" data-id="${esc(p.id)}"><i class="sq" style="--c:${COLOR[p.cat]}"></i><span class="nm">${esc(p.name)}</span><span class="meta">${esc(p.cat)} | ${esc(walk(p))}</span><span class="side"><b>${avg(p).toFixed(1)}</b></span></button></li>`).join('')}</ol>` : '<p class="hint">아직 없음</p>'}
    <h3>주변 공공데이터</h3>
    <dl class="big small">
      <div><dt>음식점</dt><dd>${fmt(S.pub.length)}</dd></div>
      <div><dt>위생등급 지정</dt><dd>${hy}</dd></div>
      <div><dt>역 추천 맛집</dt><dd>${metro}</dd></div>
    </dl>
    <p class="note">소상공인시장진흥공단 상가정보 ${esc(S.asOf)}, 부산광역시 위생등급 지정업소 2026.06, 부산교통공사 역주변 음식점 2022</p>
  </section>`;
}

function badges(p) {
  const x = p.pub ? p.extra : S.pubById.get(p.publicId)?.extra;
  const b = [];
  if (x?.hygiene) b.push(`<span class="badge" title="부산광역시 음식점 위생등급 지정업소">위생등급 지정<em>${day(x.hygiene)}</em></span>`);
  if (x?.metro) b.push(`<span class="badge metro" title="부산교통공사 역주변 음식점 (2022)"><b>1</b>${esc(x.metro.stn)} ${esc(x.metro.exit)}번 출구 추천<em>${esc(x.metro.menu)}</em></span>`);
  return b.length ? `<p class="badges">${b.join('')}</p>` : '';
}

function infoPub(p) {
  return `<div class="detail">
    ${p.extra?.metro?.tel ? `<dl class="facts two"><div><dt>대표 메뉴</dt><dd>${esc(p.extra.metro.menu)}</dd></div><div><dt>전화 (2022)</dt><dd>${esc(p.extra.metro.tel)}</dd></div></dl>` : ''}
    ${routeHTML(p)}
    <div class="acts"><button type="button" class="btn primary wide" data-act="adopt">+ 우리 지도에 추가</button></div>
    <nav class="links"><a href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵 새 창</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
    <p class="note">소상공인시장진흥공단 상가(상권)정보 ${esc(S.asOf)} 기준<br>그사이 문 닫았거나 이름 바뀌었을 수 있음</p>
  </div>`;
}

function infoOurs(p) {
  const a = avg(p);
  const rates = Object.entries(p.ratings || {});
  return `<div class="detail">
    <dl class="facts">
      <div><dt>추천 메뉴</dt><dd>${esc(p.menu) || '-'}</dd></div>
      <div><dt>1인 가격</dt><dd>${esc(p.price) || '-'}</dd></div>
      <div><dt>인원</dt><dd>${esc(p.party) || '-'}</dd></div>
    </dl>
    ${p.tags?.length ? `<p class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
    <section class="rates">
      <h3>우리 평점<b>${a ? a.toFixed(1) : '-'}</b></h3>
      ${rates.length ? rates.map(([who, r]) => `<div class="rate">
        <span class="who">${esc(who)}</span>${squares(r.score)}
        ${r.note ? `<p>${esc(r.note)}</p>` : ''}
      </div>`).join('') : '<p class="none">아직 평점 없음</p>'}
    </section>
    ${routeHTML(p)}
    <div class="acts">
      <button type="button" class="btn" data-act="edit">${p.ratings?.[S.who] ? '수정' : '수정, 내 평점'}</button>
      <button type="button" class="btn danger" data-act="del">삭제</button>
    </div>
    <nav class="links"><a href="${kakaoSearch(p)}" target="_blank" rel="noopener">카카오맵 새 창</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
    <p class="stamp">${esc(p.addedBy || '')} 추가 | ${day(p.updatedAt)} ${esc(p.updatedBy || '')} 수정</p>
  </div>`;
}

function renderDetail() {
  const p = find(S.sel);
  const k = S.sub === 'kakao';
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="back">← 목록</button><span>${p.pub ? '공공데이터' : p.status === 'want' ? '가볼 곳' : '가봄'}</span></div>
    <header class="dhead">
      <p class="cat" style="--c:${COLOR[p.cat] || '#999'}"><i></i>${esc(p.cat)}${p.pub ? ` | ${esc(p.sub)}` : ''}</p>
      <h2>${esc(p.name)}</h2>
      <p class="where">${esc(p.addr || '')}${p.floor ? ` ${esc(p.floor)}층` : ''}<span>${esc(walk(p))} (직선 어림)</span></p>
      ${badges(p)}
    </header>
    <div class="tabs" role="tablist">
      <button role="tab" type="button" data-sub="info" aria-selected="${!k}">${p.pub ? '정보' : '우리 기록'}</button>
      <button role="tab" type="button" data-sub="kakao" aria-selected="${k}">카카오맵 별점, 후기</button>
    </div>
    <div class="scroll${k ? ' frame' : ''}" id="dbody">${k ? '<p class="loading">카카오맵에서 찾는 중</p>' : p.pub ? infoPub(p) : infoOurs(p)}</div>
  </div>`;
  if (k) mountKakao(p);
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
    return `<label><input type="radio" name="${name}" value="${esc(v)}"${String(cur) === String(v) ? ' checked' : ''}><span${color ? ` style="--c:${COLOR[v]}"` : ''}>${color ? '<i></i>' : ''}${esc(t)}</span></label>`;
  }).join('')}</div>`;

function renderForm() {
  const d = S.draft;
  const mine = d.ratings?.[S.who] || {};
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="cancel">← 취소</button><span>${d.id ? '수정' : '새 맛집'}</span></div>
    <div class="scroll"><form class="form" id="f" novalidate>
      <label><span class="lbl">이름</span><input type="text" id="f-name" name="name" value="${esc(d.name)}" required maxlength="40" autocomplete="off"></label>
      <fieldset><legend>분류</legend>${radios('cat', CATS.map(c => c.k), d.cat, true)}</fieldset>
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
    <div class="topbar"><button type="button" class="back" data-act="back">← 목록</button><span>연결</span></div>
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

function select(key) {
  const p = find(key);
  if (!p || S.view === 'form') return; // 입력 중엔 지도 클릭이 위치 찍기
  if (S.pickFrom && key !== S.pickFrom) { // '다른 가게'에서 출발: 누른 곳을 출발점으로
    const to = S.pickFrom;
    S.pickFrom = null;
    document.body.classList.remove('picking-from');
    if (narrow()) sheet('mid');
    findRoute({ name: p.name, lng: p.lng, lat: p.lat }, to);
    return;
  }
  if (S.sel !== key) { S.sub = 'info'; clearRoute(); }
  S.sel = key;
  S.view = 'detail';
  renderDetail();
  showRing(p);
  syncPins();
  if (narrow() && panel.dataset.sheet === 'min') sheet('mid');
  map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 17), padding: pad(), duration: REDUCE ? 0 : 900, essential: true });
}

function startDraft(base) {
  if (!canWrite()) { toast('추가하려면 먼저 연결 (공유 암호)'); go('settings'); return; }
  const c = map.getCenter();
  S.draft = base || { name: '', cat: S.cats.size === 1 ? [...S.cats][0] : '', status: 'done', lng: +c.lng.toFixed(6), lat: +c.lat.toFixed(6), tags: [] };
  go('form');
}

/* 이벤트: 패널 안 클릭은 전부 여기서 */
view.addEventListener('click', async e => {
  const t = e.target.closest('[data-tab],[data-sub],[data-cat],[data-id],[data-act],[data-from]');
  if (!t) return;
  if (t.dataset.from) {
    const to = S.sel;
    const f = t.dataset.from;
    if (f === 'pick') {
      S.route = null;
      S.pickFrom = S.pickFrom ? null : to;
      document.body.classList.toggle('picking-from', !!S.pickFrom);
      if (S.pickFrom) { toast('지도에서 출발할 가게 누르기'); if (narrow()) sheet('min'); }
      paintRoute();
      return;
    }
    S.pickFrom = null;
    document.body.classList.remove('picking-from');
    if (f === 'me') {
      if (!navigator.geolocation) { toast('이 브라우저는 위치를 못 씀', true); return; }
      S.route = { from: { name: '내 위치' }, toKey: to, busy: true };
      paintRoute();
      navigator.geolocation.getCurrentPosition(
        pos => findRoute({ name: '내 위치', lng: pos.coords.longitude, lat: pos.coords.latitude }, to),
        () => { S.route = null; paintRoute(); toast('위치 권한을 허용해야 함', true); },
        { enableHighAccuracy: true, timeout: 10000 });
      return;
    }
    const s = STATIONS.find(x => x.name === f);
    findRoute({ name: s.name, lng: s.lng, lat: s.lat }, to);
    return;
  }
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
  if (t.dataset.id) { select(t.dataset.id); return; }
  const p = find(S.sel);
  switch (t.dataset.act) {
    case 'back': case 'cancel': go('list'); break;
    case 'add': startDraft(); break;
    case 'settings': go('settings'); break;
    case 'adopt':
      startDraft({ name: p.name, cat: p.cat, status: 'want', lng: p.lng, lat: p.lat, addr: p.addr, publicId: p.id, menu: p.extra?.metro?.menu || '', tags: [] });
      break;
    case 'edit':
      if (!canWrite()) { toast('수정하려면 먼저 연결 (공유 암호)'); go('settings'); break; }
      startDraft(structuredClone(p));
      break;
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
if (invite) {
  S.invite = decodeURIComponent(invite[1]);
  history.replaceState(null, '', location.pathname + location.search);
}
go(S.invite ? 'settings' : 'list');
refresh();

(async () => {
  const pubLoad = fetch('data/public.json').then(r => r.json()).then(j => {
    S.asOf = j.asOf.replace(/^(\d{4})(\d{2})$/, '$1.$2');
    S.pub = j.rows.map(([id, name, cat, sub, lng, lat, addr, floor, extra]) => ({ id, name, cat, sub, lng, lat, addr, floor, extra: extra || {}, pub: true }));
    S.pubById = new Map(S.pub.map(p => [p.id, p]));
  });
  await Promise.all([pubLoad, load().catch(x => toast(x.message, true))]);
  refresh();
  await mapReady;
  setupLayers();
  syncPins();
  syncDots();
  booted = true;
  subscribe();
  if (!S.sel) map.fitBounds([[129.0805, 35.2262], [129.0935, 35.2405]], { padding: pad(), duration: REDUCE ? 0 : 1800, easing: t => 1 - Math.pow(1 - t, 3) });
  if (S.view === 'list') renderList();
})().catch(x => {
  console.error(x);
  toast('불러오기 실패. 새로고침', true);
});
