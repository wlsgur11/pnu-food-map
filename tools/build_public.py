"""공공데이터포털 소상공인 상가(상권)정보 zip 에서 부산대역~장전역 음식점만 뽑아 data/public.json 생성.

받는 곳: https://www.data.go.kr/data/15083033/fileData.do (분기마다 갱신)
사용: python tools/build_public.py "소상공인시장진흥공단_상가(상권)정보_20260930.zip"
"""
import collections
import csv
import io
import json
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
    as_of = src.rsplit('_', 1)[-1].split('.')[0]  # 202609
    out = Path(__file__).resolve().parent.parent / 'data' / 'public.json'
    body = ',\n'.join(json.dumps(x, ensure_ascii=False) for x in rows)
    out.write_text(
        '{"source": "소상공인시장진흥공단 상가(상권)정보", "asOf": "%s",\n'
        ' "cols": ["id", "name", "cat", "sub", "lng", "lat", "addr", "floor"],\n'
        ' "rows": [\n%s\n]}\n' % (as_of, body),
        encoding='utf-8',
    )
    print(out, len(rows), dict(collections.Counter(x[2] for x in rows)))


if __name__ == '__main__':
    main()
