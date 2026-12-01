"""공공데이터포털 소상공인 상가(상권)정보 zip 에서 부산대역~장전역 음식점만 뽑아 data/public.json 생성.

받는 곳 (공공데이터포털 파일데이터)
- 상가정보 (필수, 분기마다): https://www.data.go.kr/data/15083033/fileData.do
- 위생등급 지정업소 (선택): https://www.data.go.kr/data/15077429/fileData.do
- 역주변 음식점 (선택): https://www.data.go.kr/data/15052631/fileData.do

사용: python tools/build_public.py 상가정보.zip [위생등급.csv] [역주변음식점.csv]
"""
import collections
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

# 남, 북, 서, 동. 부산대역 조금 아래부터 장전역 조금 위까지
BOX = (35.2255, 35.2425, 129.0790, 129.0945)

CAT_BY_MID = {
    '한식': '한식', '중식': '중식', '일식': '일식', '서양식': '양식',
    '동남아시아': '아시안', '기타 외국식': '아시안',
    '주점': '술집', '비알코올': '디저트',
}
CAT_BY_SUB = {
    '김밥/만두/분식': '분식',
    '피자': '양식', '뷔페': '한식',
    '치킨': '간식', '버거': '간식', '토스트/샌드위치/샐러드': '간식', '그 외 기타 간이 음식점': '간식',
    '빵/도넛': '디저트', '떡/한과': '디저트', '아이스크림/빙수': '디저트',
}
SKIP_SUB = {'구내식당', '일반 유흥 주점', '무도 유흥 주점'}


def busan_csv(zip_path):
    z = zipfile.ZipFile(zip_path)
    for info in z.infolist():
        name = info.filename if info.flag_bits & 0x800 else info.filename.encode('cp437').decode('cp949')
        if '부산' in name:
            raw = z.read(info)
            try:
                return name, raw.decode('utf-8-sig')
            except UnicodeDecodeError:
                return name, raw.decode('cp949')
    sys.exit('zip 안에 부산 파일이 없음')


def read_csv(path):
    raw = Path(path).read_bytes()
    for enc in ('utf-8-sig', 'cp949'):
        try:
            return list(csv.DictReader(io.StringIO(raw.decode(enc))))
        except UnicodeDecodeError:
            pass


def norm_name(s):
    s = re.sub(r'\(.*?\)|\[.*?\]', '', s)
    return re.sub(r'[\s\-_.,\u00b7&]', '', s).lower()  # 가운데 점도 지움


def addr_key(s):
    """'부산대학로63번길 17(장전동)' -> '부산대학로63번길17'. 도로명 + 건물번호만"""
    s = re.sub(r'\s', '', s.split('(')[0]).replace('부산광역시', '').replace('금정구', '')
    m = re.search(r'([가-힣0-9]+(?:로|길)(?:\d+번길)?)(\d+(?:-\d+)?)', s)
    return m.group(1) + m.group(2) if m else ''


def matcher(rows):
    by_name = collections.defaultdict(list)
    by_addr = collections.defaultdict(list)
    for r in rows:
        by_name[norm_name(r[1])].append(r)
        by_addr[addr_key(r[6])].append(r)

    def find(name, addr):
        n = norm_name(name)
        hit = by_name.get(n)
        if hit:
            return hit[0]
        for r in by_addr.get(addr_key(addr), []):
            rn = norm_name(r[1])
            if len(n) >= 2 and (n in rn or rn in n):
                return r
        return None
    return find


def enrich(rows, hygiene, metro):
    find = matcher(rows)
    extra = collections.defaultdict(dict)
    hit = collections.Counter()
    for h in read_csv(hygiene) if hygiene else []:
        if h['시군구'] != '금정구':
            continue
        r = find(h['업소명(상호)'], h['영업장소재지'])
        if r:
            extra[r[0]]['hygiene'] = h['지정일자']
            hit['hygiene'] += 1
    for m in read_csv(metro) if metro else []:
        if m['인근역명'] not in ('부산대역', '장전역'):
            continue
        r = find(m['맛집명'], m['주소'])
        if r:
            extra[r[0]]['metro'] = {'stn': m['인근역명'], 'exit': m['출구번호'], 'menu': m['대표메뉴'], 'tel': m['전화번호']}
            hit['metro'] += 1
    for r in rows:
        r.append(extra.get(r[0], {}))
    return hit


def main():
    src, text = busan_csv(sys.argv[1])
    s, n, w, e = BOX
    rows = []
    for r in csv.DictReader(io.StringIO(text)):
        if r['상권업종대분류명'] != '음식':
            continue
        lat, lng = float(r['위도']), float(r['경도'])
        if not (s <= lat <= n and w <= lng <= e):
            continue
        sub = r['상권업종소분류명'].strip()
        if sub in SKIP_SUB:
            continue
        cat = CAT_BY_SUB.get(sub) or CAT_BY_MID.get(r['상권업종중분류명'].strip())
        assert cat, f'분류 매핑 없음: {r["상권업종중분류명"]} / {sub}'
        name = ' '.join(x for x in (r['상호명'].strip(), r['지점명'].strip()) if x)
        addr = (r['도로명주소'] or r['지번주소']).replace('부산광역시 금정구 ', '')
        rows.append([r['상가업소번호'], name, cat, sub, round(lng, 6), round(lat, 6), addr, r['층정보'].strip()])

    rows.sort(key=lambda x: x[1])
    hit = enrich(rows, *(sys.argv[2:4] + [None, None])[:2])
    as_of = src.rsplit('_', 1)[-1].split('.')[0]  # 202609
    out = Path(__file__).resolve().parent.parent / 'data' / 'public.json'
    body = ',\n'.join(json.dumps(x, ensure_ascii=False) for x in rows)
    out.write_text(
        '{"source": "소상공인시장진흥공단 상가(상권)정보", "asOf": "%s",\n'
        ' "cols": ["id", "name", "cat", "sub", "lng", "lat", "addr", "floor", "extra"],\n'
        ' "rows": [\n%s\n]}\n' % (as_of, body),
        encoding='utf-8',
    )
    print(out, len(rows), dict(collections.Counter(x[2] for x in rows)), dict(hit))


def _check():
    assert addr_key('부산광역시 금정구 부산대학로63번길17(장전동)') == '부산대학로63번길17'
    assert addr_key('부산대학로63번길 17') == '부산대학로63번길17'
    assert addr_key('부산대학로 29(네오스퀘어 1층)') == '부산대학로29'
    assert norm_name('파리바게뜨(구서역점)') == '파리바게뜨'
    f = matcher([['1', '지미존스 부산대점', '', '', 0, 0, '부산대학로 29', '']])
    assert f('지미존스부산대점', '') and f('지미존스', '부산대학로 29(1층)') and not f('다른집', '부산대학로 29')


if __name__ == '__main__':
    _check()
    main()
