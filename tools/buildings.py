"""국토교통부 GIS건물통합정보(브이월드 WFS)에서 이 근처 건물 모양, 높이, 지상층수를 받아 data/buildings.json 으로 만든다.

3D 지도에서 OSM 건물(대부분 높이 정보 없음) 대신 실제 높이로 세우고, 가게가 몇 층인지 칠하는 데 씀.
키: 브이월드(vworld.kr) 인증키. 저장소에 안 올라가게 환경변수 VWORLD_KEY 또는 tools/.vworld_key 파일(.gitignore 됨)
사용: python tools/buildings.py          (처음 한 번은 --peek 로 응답 필드 확인)
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'buildings.json'
URL = 'https://api.vworld.kr/ned/wfs/getBldgisSpceWFS'
DOMAIN = 'https://wlsgur11.dev'
BOX = (129.074, 35.222, 129.098, 35.246)  # 가게 전부(public.json 범위) + 교육원
STEP = 0.003  # 약 300m 칸씩 받음. 한 칸이 꽉 차면 넷으로 쪼갬
MAX = 1000
H_KEY, F_KEY = 'hg', 'ground_floor_co'  # 건물 높이(m), 지상층수. 응답 필드 이름 (--peek 로 확인)


def key():
    f = Path(__file__).parent / '.vworld_key'
    k = os.environ.get('VWORLD_KEY') or (f.read_text(encoding='utf-8-sig').strip() if f.exists() else '')
    if not k:
        sys.exit('브이월드 인증키 없음: 환경변수 VWORLD_KEY 나 tools/.vworld_key 에 넣기')
    return k


def get(x0, y0, x1, y1):
    q = urllib.parse.urlencode({
        'key': key(), 'domain': DOMAIN, 'typename': 'dt_d010',
        'bbox': f'{y0},{x0},{y1},{x1},EPSG:4326',  # WFS 1.1 + EPSG:4326 은 위도, 경도 순서
        'maxFeatures': MAX, 'srsName': 'EPSG:4326', 'output': 'application/json',
    })
    req = urllib.request.Request(f'{URL}?{q}', headers={'User-Agent': 'pnu-food-map/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        body = r.read().decode('utf-8')
    if not body.lstrip().startswith('{'):
        sys.exit(f'API 오류: {body[:300]}')
    return json.loads(body)['features']


def tiles(x0, y0, x1, y1):
    fs = get(x0, y0, x1, y1)
    time.sleep(.3)
    if len(fs) < MAX:
        yield from fs
        return
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2  # 꽉 참: 잘렸을 수 있으니 넷으로
    for b in ((x0, y0, mx, my), (mx, y0, x1, my), (x0, my, mx, y1), (mx, my, x1, y1)):
        yield from tiles(*b)


def lnglat(c):
    """좌표가 [위도, 경도]로 오면 뒤집음 (이 근처는 경도 129, 위도 35)"""
    return [round(c[1], 6), round(c[0], 6)] if c[0] < 90 else [round(c[0], 6), round(c[1], 6)]


def fix(geom):
    if geom['type'] == 'Polygon':
        return {'type': 'Polygon', 'coordinates': [[lnglat(c) for c in ring] for ring in geom['coordinates']]}
    if geom['type'] == 'MultiPolygon' and len(geom['coordinates']) == 1:  # 거의 다 한 덩어리: Polygon 으로 줄임
        return fix({'type': 'Polygon', 'coordinates': geom['coordinates'][0]})
    if geom['type'] == 'MultiPolygon':
        return {'type': 'MultiPolygon', 'coordinates': [[[lnglat(c) for c in ring] for ring in poly] for poly in geom['coordinates']]}
    return None


def num(v):
    try:
        return max(0.0, float(v or 0))
    except (TypeError, ValueError):
        return 0.0


def shape(props):
    """높이 h(m), 지상층수 f. 하나만 있으면 층당 3.3m 로 나머지를 어림. 층수에 비해 너무 낮은 높이(대장 입력 실수)도 어림으로"""
    h, f = num(props.get(H_KEY)), int(num(props.get(F_KEY)))
    if not f:
        f = max(1, round(h / 3.3)) if h else 1
    if h < f * 2:
        h = f * 3.3
    return round(h, 1), f


def main():
    if '--peek' in sys.argv:
        fs = get(129.0840, 35.2330, 129.0850, 35.2340)
        print(len(fs), '개')
        for f in fs[:2]:
            print(json.dumps(f['properties'], ensure_ascii=False, indent=1))
            print(f['geometry']['type'], json.dumps(f['geometry']['coordinates'])[:120])
        return
    seen, out = set(), []
    x = BOX[0]
    while x < BOX[2]:
        y = BOX[1]
        while y < BOX[3]:
            for f in tiles(x, y, min(x + STEP, BOX[2]), min(y + STEP, BOX[3])):
                fid = f.get('id') or json.dumps(f['geometry']['coordinates'])[:200]
                g = fix(f['geometry'])
                if fid in seen or not g:
                    continue
                seen.add(fid)
                h, fl = shape(f['properties'])
                out.append({'type': 'Feature', 'geometry': g, 'properties': {'h': h, 'f': fl}})
            y += STEP
        x += STEP
        print(f'{len(out)} 동')
    OUT.write_text(json.dumps({
        'type': 'FeatureCollection',
        'source': '국토교통부 GIS건물통합정보 (브이월드)', 'asOf': time.strftime('%Y.%m'),
        'features': out,
    }, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    hs = sorted(f['properties']['h'] for f in out)
    print(OUT, f'{OUT.stat().st_size // 1024}KB', '높이 중간값', hs[len(hs) // 2], '최고', hs[-1])


def _check():
    assert lnglat([35.2, 129.1]) == [129.1, 35.2] and lnglat([129.1, 35.2]) == [129.1, 35.2]
    assert shape({'hg': 11.9, 'ground_floor_co': 4}) == (11.9, 4)
    assert shape({'ground_floor_co': '3'}) == (9.9, 3)
    assert shape({'hg': 0, 'ground_floor_co': 0}) == (3.3, 1)
    assert shape({'hg': 1.5, 'ground_floor_co': 5}) == (16.5, 5)  # 높이 잘못 들어간 대장
    assert shape({'hg': 33}) == (33.0, 10)


if __name__ == '__main__':
    _check()
    main()
