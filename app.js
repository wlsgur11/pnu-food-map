'use strict';
/* 부산대 밥지도
   - data/public.json : 공공데이터(소상공인 상가정보), 보조로 흐리게 표시
   - data/places.json : 우리 둘이 남긴 기록. GitHub API 로 바로 커밋하고 20초마다 다시 읽음 */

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

const REPO = (() => {
  const h = location.hostname;
  if (h.endsWith('.github.io')) {
    const owner = h.split('.')[0];
    return { owner, repo: location.pathname.split('/')[1] || h };
  }
  return { owner: 'wlsgur11', repo: 'pnu-food-map' }; // wlsgur11.dev 커스텀 도메인, 로컬 미리보기
})();
const API = `https://api.github.com/repos/${REPO.owner}/${REPO.repo}/contents/data/places.json`;
const POLL_MS = 20000;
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
const b64e = s => { let b = ''; for (const x of new TextEncoder().encode(s)) b += String.fromCharCode(x); return btoa(b); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

function meters(a1, o1, a2, o2) {
  const r = Math.PI / 180;
  const x = Math.sin((a2 - a1) * r / 2) ** 2 + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin((o2 - o1) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}
// ponytail: 직선거리 x1.3 을 분속 75m 로 나눈 어림값. 실제 길찾기 필요하면 카카오맵 링크로.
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
const keyOf = p => (p.pub ? 'pub:' + p.id : p.id);
const squares = n => `<span class="sqs" aria-label="${n}점">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
const kakao = p => `https://map.kakao.com/?q=${encodeURIComponent('장전동 ' + p.name)}`;
const naver = p => `https://map.naver.com/p/search/${encodeURIComponent('장전동 ' + p.name)}`;

/* ---------- 상태 ---------- */
const S = {
  places: [],
  pub: [],
  asOf: '',
  cats: new Set(),
  tab: 'ours',
  q: '',
  view: 'list',
  sel: null,
  draft: null,
  token: store.get('gh_token'),
  me: store.get('gh_login'),
};
const claimed = () => new Set(S.places.map(p => p.publicId).filter(Boolean));
const find = key => (key?.startsWith('pub:') ? S.pub.find(p => p.id === key.slice(4)) : S.places.find(p => p.id === key));
const match = p =>
  (!S.cats.size || S.cats.has(p.cat)) &&
  (!S.q || `${p.name} ${p.menu || ''} ${p.sub || ''}`.toLowerCase().includes(S.q.toLowerCase()));
const byRank = (a, b) =>
  (a.status === 'want') - (b.status === 'want') || (avg(b) ?? 0) - (avg(a) ?? 0) || (b.updatedAt || '').localeCompare(a.updatedAt || '');

/* ---------- GitHub ---------- */
const gh = (url, opt = {}) =>
  fetch(url, {
    cache: 'no-store',
    ...opt,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${S.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...opt.headers },
  });

let etag = null;
async function pull() {
  let list;
  if (S.token) {
    const r = await gh(`${API}?ref=main`, { headers: { Accept: 'application/vnd.github.raw+json', ...(etag ? { 'If-None-Match': etag } : {}) } });
    if (r.status === 304) return;
    if (r.status === 401) { toast('토큰이 만료됐거나 잘못됨. 설정에서 다시 연결', true); return; }
    if (!r.ok) throw new Error(`읽기 실패 ${r.status}`);
    etag = r.headers.get('ETag');
    list = await r.json();
  } else {
    list = await (await fetch('data/places.json', { cache: 'no-store' })).json();
  }
  if (JSON.stringify(list) === JSON.stringify(S.places)) return;
  announce(S.places, list);
  S.places = list;
  refresh();
}

// 다른 사람이 바꾼 것만 알림. 내가 저장한 건 commit() 이 먼저 S.places 를 바꿔서 여기로 안 옴
let booted = false;
function announce(before, after) {
  if (!booted) return;
  const old = new Map(before.map(p => [p.id, p]));
  for (const p of after) {
    const o = old.get(p.id);
    if (!o) { toast(`${p.addedBy || '누군가'} 추가: ${p.name}`); freshIds.add(p.id); }
    else if (o.updatedAt !== p.updatedAt) toast(`${p.updatedBy || '누군가'} 수정: ${p.name}`);
  }
}

async function commit(mutate, message) {
  for (let i = 0; i < 3; i++) {
    const r = await gh(`${API}?ref=main`);
    if (r.status === 401) throw new Error('토큰이 만료됐거나 잘못됨');
    if (!r.ok) throw new Error(`읽기 실패 ${r.status}`);
    const f = await r.json();
    const next = mutate(JSON.parse(b64d(f.content)));
    const w = await gh(API, {
      method: 'PUT',
      body: JSON.stringify({ message, content: b64e(JSON.stringify(next, null, 2) + '\n'), sha: f.sha, branch: 'main' }),
    });
    if (w.ok) { etag = null; S.places = next; return next; }
    if (w.status === 403 || w.status === 404) throw new Error('이 레포에 쓰기 권한 없음 (협업자 초대, 토큰 권한 확인)');
    if (w.status !== 409 && w.status !== 422) throw new Error(`저장 실패 ${w.status}`);
    // 409/422: 그사이 친구가 저장함. 새로 읽어서 다시 적용
  }
  throw new Error('동시에 저장돼서 실패. 다시 시도');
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

map.on('style.load', () => {
  const ko = ['get', 'name']; // 국내 OSM 기본 이름이 한글. name:ko 는 한자로 들어간 곳이 있음
  for (const l of map.getStyle().layers) {
    if (l.type !== 'symbol') continue;
    if (/shield|airport|country|state/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    else map.setLayoutProperty(l.id, 'text-field', ko);
  }
  const paint = {
    background: ['background-color', '#f1f2ee'],
    landuse_residential: ['fill-color', '#eeefeb'],
    park: ['fill-color', '#e1e9dd'],
    landcover_wood: ['fill-color', '#dfe7db'],
    water: ['fill-color', '#cddce3'],
    building: ['fill-color', '#e5e6e1'],
  };
  for (const [id, [k, v]] of Object.entries(paint)) if (map.getLayer(id)) map.setPaintProperty(id, k, v);
  const firstLabel = map.getStyle().layers.find(l => l.type === 'symbol')?.id;
  map.addLayer({
    id: 'campus', type: 'fill', source: 'openmaptiles', 'source-layer': 'landuse',
    filter: ['in', ['get', 'class'], ['literal', ['university', 'college']]],
    paint: { 'fill-color': '#e6eaf0' },
  }, 'building');
  map.addLayer({
    id: 'line1', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation',
    filter: ['==', ['get', 'subclass'], 'subway'],
    paint: { 'line-color': '#f06a00', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2, 18, 6], 'line-opacity': .85 },
  }, firstLabel);
  map.addLayer({
    id: 'campus-name', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi',
    filter: ['in', ['get', 'subclass'], ['literal', ['university', 'college']]],
    layout: { 'text-field': ko, 'text-font': ['Noto Sans Bold'], 'text-size': 13 },
    paint: { 'text-color': '#6b7280', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
  });
});

const mapReady = new Promise(r => map.on('load', r));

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
  map.on('click', 'pub-dot', e => select('pub:' + e.features[0].properties.id));
  map.on('mouseenter', 'pub-dot', () => (map.getCanvas().style.cursor = 'pointer'));
  map.on('mouseleave', 'pub-dot', () => (map.getCanvas().style.cursor = ''));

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
      el.addEventListener('click', ev => { ev.stopPropagation(); select(el.dataset.id); });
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

// 공공데이터 선택/호버 표시용 네모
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
map.on('moveend', () => { if (S.view === 'list' && S.tab === 'all') renderList(); });

/* ---------- 화면 ---------- */
const view = $('#view');

function refresh() {
  const done = S.places.filter(p => p.status !== 'want').length;
  $('#k-done').textContent = fmt(done);
  $('#k-want').textContent = fmt(S.places.length - done);
  $('#k-pub').textContent = fmt(S.pub.length);
  $('#live').classList.toggle('on', !!S.token);
  $('#k-live').textContent = S.token ? '실시간' : '보기 전용';
  if (S.view === 'list') document.activeElement?.id === 'q' ? renderList() : renderListShell();
  else if (S.view === 'detail') { if (find(S.sel)) renderDetail(); else go('list'); }
  if (booted) { syncPins(); syncDots(); }
}

function go(v) {
  S.view = v;
  if (v !== 'form') { dropDraftPin(); S.draft = null; }
  if (v === 'list' || v === 'form') { S.sel = null; showRing(null); }
  ({ list: renderListShell, detail: renderDetail, form: renderForm, settings: renderSettings })[v]();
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
  view.innerHTML = `<div class="pane">
    <div class="tabs" role="tablist">
      <button role="tab" type="button" data-tab="ours" aria-selected="${S.tab === 'ours'}">우리 기록<em>${S.places.length}</em></button>
      <button role="tab" type="button" data-tab="all" aria-selected="${S.tab === 'all'}">주변 전체<em>${fmt(S.pub.length)}</em></button>
    </div>
    <div class="filters">
      <div class="ratio${S.cats.size ? ' some' : ''}" aria-hidden="true">${CATS.map(c => `<i class="${S.cats.has(c.k) ? 'on' : ''}" style="--c:${c.c};flex-grow:${n[c.k] || 0}"></i>`).join('')}</div>
      <div class="chips">
        <button type="button" class="chip${S.cats.size ? '' : ' on'}" data-cat="">전체</button>
        ${CATS.map(c => `<button type="button" class="chip${S.cats.has(c.k) ? ' on' : ''}" data-cat="${c.k}" style="--c:${c.c}" aria-pressed="${S.cats.has(c.k)}"><i></i>${c.k}<em>${n[c.k] || 0}</em></button>`).join('')}
      </div>
      <label class="search"><input id="q" type="search" placeholder="가게, 메뉴 검색" value="${esc(S.q)}" autocomplete="off" aria-label="검색"></label>
    </div>
    <p class="count" id="count"></p>
    <div class="scroll"><ol class="list" id="list"></ol></div>
    <footer class="foot">
      <button type="button" class="btn primary" data-act="add">+ 맛집 추가</button>
      <button type="button" class="btn" data-act="settings">${S.me ? `<img src="https://github.com/${encodeURIComponent(S.me)}.png?size=40" alt="">${esc(S.me)}` : '연결'}</button>
    </footer>
  </div>`;
  renderList();
}

function renderList() {
  const list = $('#list');
  if (!list) return;
  const ours = S.places.filter(match).sort(byRank);
  let items = ours;
  let label = `${ours.length}곳`;
  if (S.tab === 'all') {
    // 패널에 가린 부분 빼고 실제로 보이는 영역 기준
    const p = pad();
    const { clientWidth: w, clientHeight: h } = map.getCanvas();
    const b = new maplibregl.LngLatBounds(map.unproject([p.left, h - p.bottom]), map.unproject([w - p.right, p.top]));
    const c = b.getCenter();
    const taken = claimed();
    const near = S.pub
      .filter(p => !taken.has(p.id) && match(p) && b.contains([p.lng, p.lat]))
      .map(p => [meters(c.lat, c.lng, p.lat, p.lng), p])
      .sort((x, y) => x[0] - y[0])
      .map(x => x[1]);
    items = [...ours, ...near.slice(0, 80)];
    label = `지도 화면 안 ${fmt(near.length)}곳${near.length > 80 ? ' | 가까운 80곳' : ''}`;
  }
  $('#count').innerHTML = `<span>${label}</span><span>${S.tab === 'all' ? `공공데이터 ${esc(S.asOf)}` : '평점순'}</span>`;
  if (!items.length) {
    list.innerHTML = S.tab === 'ours' && !S.places.length
      ? `<li class="empty" style="--i:0"><b>아직 기록 없음</b><span>지도 위 점 누르고 "우리 지도에 추가"</span><span>또는 아래 + 맛집 추가</span></li>`
      : `<li class="empty" style="--i:0"><b>조건에 맞는 곳 없음</b><span>분류나 검색어 바꾸기</span></li>`;
    return;
  }
  list.innerHTML = items.map((p, i) => {
    const a = p.pub ? null : avg(p);
    const side = p.pub ? '' : a ? `<b>${a.toFixed(1)}</b>` : p.status === 'want' ? '<small>가볼 곳</small>' : '';
    return `<li style="--i:${i}"><button type="button" class="item${S.sel === keyOf(p) ? ' on' : ''}" data-id="${esc(keyOf(p))}">
      <i class="sq${p.status === 'want' ? ' hollow' : ''}" style="--c:${COLOR[p.cat] || '#999'}"></i>
      <span class="nm">${esc(p.name)}${!p.pub && S.tab === 'all' ? '<span class="ours">우리</span>' : ''}</span>
      <span class="meta">${esc(p.pub ? p.sub : p.menu || p.cat)} | ${esc(walk(p))}</span>
      <span class="side">${side}</span>
    </button></li>`;
  }).join('');
}

function renderDetail() {
  const p = find(S.sel);
  if (p.pub) {
    view.innerHTML = `<div class="pane">
      <div class="topbar"><button type="button" class="back" data-act="back">← 목록</button><span>공공데이터</span></div>
      <div class="scroll"><article class="detail">
        <p class="cat" style="--c:${COLOR[p.cat]}"><i></i>${esc(p.cat)} | ${esc(p.sub)}</p>
        <h2>${esc(p.name)}</h2>
        <p class="where">${esc(p.addr)}${p.floor ? ` ${esc(p.floor)}층` : ''}<span>${esc(walk(p))} (직선 어림)</span></p>
        <nav class="links"><a href="${kakao(p)}" target="_blank" rel="noopener">카카오맵</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
        <div class="acts"><button type="button" class="btn primary wide" data-act="adopt">+ 우리 지도에 추가</button></div>
        <p class="note">소상공인시장진흥공단 상가(상권)정보 ${esc(S.asOf)} 기준<br>그사이 문 닫았거나 이름 바뀌었을 수 있음</p>
      </article></div>
    </div>`;
    return;
  }
  const a = avg(p);
  const rates = Object.entries(p.ratings || {});
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="back">← 목록</button><span>${p.status === 'want' ? '가볼 곳' : '가봄'}</span></div>
    <div class="scroll"><article class="detail">
      <p class="cat" style="--c:${COLOR[p.cat] || '#999'}"><i></i>${esc(p.cat)}</p>
      <h2>${esc(p.name)}</h2>
      <p class="where">${esc(p.addr || '')}<span>${esc(walk(p))} (직선 어림)</span></p>
      <dl class="facts">
        <div><dt>추천 메뉴</dt><dd>${esc(p.menu) || '-'}</dd></div>
        <div><dt>1인 가격</dt><dd>${esc(p.price) || '-'}</dd></div>
        <div><dt>인원</dt><dd>${esc(p.party) || '-'}</dd></div>
      </dl>
      ${p.tags?.length ? `<p class="tags">${p.tags.map(t => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
      <section class="rates">
        <h3>평점<b>${a ? a.toFixed(1) : '-'}</b></h3>
        ${rates.length ? rates.map(([who, r]) => `<div class="rate">
          <img src="https://github.com/${encodeURIComponent(who)}.png?size=48" alt="">
          <span class="who">${esc(who)}</span>${squares(r.score)}
          ${r.note ? `<p>${esc(r.note)}</p>` : ''}
        </div>`).join('') : '<p class="none">아직 평점 없음</p>'}
      </section>
      <nav class="links"><a href="${kakao(p)}" target="_blank" rel="noopener">카카오맵</a><a href="${naver(p)}" target="_blank" rel="noopener">네이버지도</a></nav>
      <div class="acts">
        <button type="button" class="btn" data-act="edit">${p.ratings?.[S.me] ? '수정' : '수정, 내 평점'}</button>
        <button type="button" class="btn danger" data-act="del">삭제</button>
      </div>
      <p class="stamp">${esc(p.addedBy || '')} 추가 | ${day(p.updatedAt)} ${esc(p.updatedBy || '')} 수정</p>
    </article></div>
  </div>`;
}

const radios = (name, opts, cur, color) =>
  `<div class="seg">${opts.map(o => {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    return `<label><input type="radio" name="${name}" value="${esc(v)}"${String(cur) === String(v) ? ' checked' : ''}><span${color ? ` style="--c:${COLOR[v]}"` : ''}>${color ? '<i></i>' : ''}${esc(t)}</span></label>`;
  }).join('')}</div>`;

function renderForm() {
  const d = S.draft;
  const mine = d.ratings?.[S.me] || {};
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
      <fieldset><legend>내 평점 (${esc(S.me)})</legend><div class="seg stars">${[1, 2, 3, 4, 5].map(i => `<label><input type="radio" name="score" value="${i}"${mine.score === i ? ' checked' : ''}><span>${i}</span></label>`).join('')}</div></fieldset>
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
  const now = new Date().toISOString();
  const score = Number(fd.get('score')) || 0;
  const note = fd.get('note').trim();
  const fields = {
    name, cat: fd.get('cat'), status: fd.get('status') || 'done',
    lat: d.lat, lng: d.lng, addr: d.addr || '',
    menu: fd.get('menu').trim(), price: fd.get('price') || '', party: fd.get('party') || '',
    tags: fd.getAll('tags'), updatedAt: now, updatedBy: S.me,
  };
  const id = d.id || 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const btn = $('#f-save');
  btn.disabled = true; btn.textContent = '저장 중';
  try {
    await commit(list => {
      const cur = list.find(p => p.id === id);
      const ratings = { ...(cur?.ratings || {}) };
      if (score) ratings[S.me] = { score, note, at: now.slice(0, 10) };
      else delete ratings[S.me];
      const next = { id, ...(cur || { addedBy: S.me, publicId: d.publicId || null }), ...fields, ratings };
      return cur ? list.map(p => (p.id === id ? next : p)) : [...list, next];
    }, `${d.id ? '수정' : '추가'}: ${name} (${S.me})`);
    if (!d.id) freshIds.add(id);
    toast(d.id ? '수정 저장됨' : `추가됨: ${name}`);
    dropDraftPin();
    S.draft = null;
    S.view = 'detail';
    select(id);
    syncDots();
  } catch (x) {
    err.textContent = x.message; err.hidden = false;
    btn.disabled = false; btn.textContent = '저장';
  }
}

function renderSettings() {
  view.innerHTML = `<div class="pane">
    <div class="topbar"><button type="button" class="back" data-act="back">← 목록</button><span>연결</span></div>
    <div class="scroll"><form class="form" id="s">
      ${S.me ? `<p class="who-card"><img src="https://github.com/${encodeURIComponent(S.me)}.png?size=56" alt="">${esc(S.me)} 연결됨</p>` : ''}
      <p class="hint">기록 저장소: <b>${esc(REPO.owner)}/${esc(REPO.repo)}</b><br>보기만 할 땐 연결 필요 없음. 추가, 수정, 실시간 반영은 연결 필요</p>
      <ol class="steps">
        <li><a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub 토큰 만들기</a> 열기</li>
        <li>Resource owner: ${esc(REPO.owner)}, Repository access: 이 레포만</li>
        <li>Permissions: Contents 읽기/쓰기</li>
        <li>만든 토큰 붙여넣고 연결</li>
      </ol>
      <label><span class="lbl">GitHub 토큰</span><input type="password" id="s-tok" placeholder="github_pat_..." autocomplete="off"></label>
      <p class="hint">토큰은 이 브라우저에만 저장됨</p>
      <p class="err" id="s-err" hidden></p>
      <div class="acts">
        <button class="btn primary" type="submit" id="s-go">연결</button>
        <button class="btn" type="button" data-act="logout"${S.token ? '' : ' disabled'}>연결 끊기</button>
      </div>
    </form></div>
  </div>`;
  $('#s').addEventListener('submit', connect);
}

async function connect(e) {
  e.preventDefault();
  const tok = $('#s-tok').value.trim();
  const err = $('#s-err');
  if (!tok) return;
  $('#s-go').disabled = true;
  try {
    const h = { Authorization: `Bearer ${tok}`, Accept: 'application/vnd.github+json' };
    const u = await fetch('https://api.github.com/user', { headers: h });
    if (!u.ok) throw new Error('토큰 확인 실패. 복사가 덜 됐거나 만료됨');
    const r = await fetch(API, { headers: h, cache: 'no-store' });
    if (!r.ok) throw new Error(`${REPO.owner}/${REPO.repo} 접근 안 됨. 협업자 초대, 토큰 레포 선택 확인`);
    S.token = tok; S.me = (await u.json()).login;
    store.set('gh_token', tok); store.set('gh_login', S.me);
    etag = null;
    toast(`${S.me} 연결됨`);
    await pull().catch(() => {});
    go('list'); refresh();
  } catch (x) {
    err.textContent = x.message; err.hidden = false;
    $('#s-go').disabled = false;
  }
}

function select(key) {
  const p = find(key);
  if (!p || S.view === 'form') return; // 입력 중엔 지도 클릭이 위치 찍기
  S.sel = key;
  S.view = 'detail';
  renderDetail();
  showRing(p);
  syncPins();
  if (narrow() && panel.dataset.sheet === 'min') sheet('mid');
  map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 17), padding: pad(), duration: REDUCE ? 0 : 900, essential: true });
}

function startDraft(base) {
  if (!S.token) { toast('추가하려면 먼저 GitHub 연결'); go('settings'); return; }
  const c = map.getCenter();
  S.draft = base || { name: '', cat: S.cats.size === 1 ? [...S.cats][0] : '', status: 'done', lng: +c.lng.toFixed(6), lat: +c.lat.toFixed(6), tags: [] };
  go('form');
}

/* 이벤트: 패널 안 클릭은 전부 여기서 */
view.addEventListener('click', async e => {
  const t = e.target.closest('[data-tab],[data-cat],[data-id],[data-act]');
  if (!t) return;
  if (t.dataset.tab) { S.tab = t.dataset.tab; renderListShell(); syncDots(); return; }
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
      startDraft({ name: p.name, cat: p.cat, status: 'want', lng: p.lng, lat: p.lat, addr: p.addr, publicId: p.id, tags: [] });
      break;
    case 'edit':
      if (!S.token) { toast('수정하려면 먼저 GitHub 연결'); go('settings'); break; }
      startDraft(structuredClone(p));
      break;
    case 'del':
      if (!S.token) { toast('삭제하려면 먼저 GitHub 연결'); break; }
      if (!t.classList.contains('armed')) {
        t.classList.add('armed'); t.textContent = '한 번 더 누르면 삭제';
        setTimeout(() => { t.classList.remove('armed'); t.textContent = '삭제'; }, 3000);
        break;
      }
      t.disabled = true;
      try {
        await commit(list => list.filter(x => x.id !== p.id), `삭제: ${p.name} (${S.me})`);
        toast(`삭제됨: ${p.name}`);
        go('list'); refresh();
      } catch (x) { toast(x.message, true); t.disabled = false; }
      break;
    case 'logout':
      S.token = null; S.me = null; store.set('gh_token', null); store.set('gh_login', null);
      toast('연결 끊음'); go('list'); refresh();
      break;
  }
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
go('list');
refresh();

(async () => {
  const pubLoad = fetch('data/public.json').then(r => r.json()).then(j => {
    S.asOf = j.asOf.replace(/^(\d{4})(\d{2})$/, '$1.$2');
    S.pub = j.rows.map(([id, name, cat, sub, lng, lat, addr, floor]) => ({ id, name, cat, sub, lng, lat, addr, floor, pub: true }));
  });
  await Promise.all([pubLoad, pull().catch(x => toast(x.message, true))]);
  refresh();
  await mapReady;
  setupLayers();
  syncPins();
  syncDots();
  booted = true;
  map.fitBounds([[129.0805, 35.2262], [129.0935, 35.2405]], { padding: pad(), duration: REDUCE ? 0 : 1800, easing: t => 1 - Math.pow(1 - t, 3) });
  if (S.view === 'list') renderList();
})().catch(x => {
  console.error(x);
  toast('불러오기 실패. 새로고침', true);
});

// 친구가 저장한 것 20초마다 확인 (화면 보고 있을 때만)
setInterval(() => { if (!document.hidden && S.token) pull().catch(() => {}); }, POLL_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pull().catch(() => {}); });
