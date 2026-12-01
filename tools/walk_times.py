"""data/public.json 의 모든 가게에 '교육원(과학기술연구동)에서 걸어서 몇 분'(extra.w)을 넣는다.

OSM 도보 길찾기(routing.openstreetmap.de) table API 를 100곳씩 나눠 부름. 키 필요 없음.
사용: python tools/walk_times.py   (build_public.py 로 새로 만든 뒤 한 번 더 돌리기)
"""
import json
import time
import urllib.request
from pathlib import Path

LAB = (129.0769375, 35.2358358)  # 교육원 = 부산대 과학기술연구동 (OSM)
URL = 'https://routing.openstreetmap.de/routed-foot/table/v1/driving/'
OUT = Path(__file__).resolve().parent.parent / 'data' / 'public.json'


def table(points):
    coords = ';'.join(f'{x:.6f},{y:.6f}' for x, y in [LAB, *points])
    req = urllib.request.Request(f'{URL}{coords}?sources=0&annotations=duration', headers={'User-Agent': 'pnu-food-map/1.0'})
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.load(r)
    assert d['code'] == 'Ok', d
    return d['durations'][0][1:]


def main():
    data = json.loads(OUT.read_text(encoding='utf-8'))
    rows = data['rows']
    for i in range(0, len(rows), 100):
        chunk = rows[i:i + 100]
        for row, sec in zip(chunk, table([(r[4], r[5]) for r in chunk])):
            if sec is not None:
                row[8]['w'] = max(1, round(sec / 60))
        print(i + len(chunk), '/', len(rows))
        time.sleep(1)  # 공용 서버라 천천히
    data['walkFrom'] = '교육원 (부산대 과학기술연구동)'
    body = ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows)
    OUT.write_text(
        '{"source": %s, "asOf": %s, "walkFrom": %s,\n "cols": %s,\n "rows": [\n%s\n]}\n' % (
            json.dumps(data['source'], ensure_ascii=False), json.dumps(data['asOf']),
            json.dumps(data['walkFrom'], ensure_ascii=False), json.dumps(data['cols']), body),
        encoding='utf-8',
    )
    ws = sorted(r[8].get('w', 0) for r in rows)
    print('min', ws[0], 'median', ws[len(ws) // 2], 'max', ws[-1])


if __name__ == '__main__':
    main()
