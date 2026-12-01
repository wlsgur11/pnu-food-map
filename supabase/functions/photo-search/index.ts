// 참고 사진: 카카오 이미지 검색(공식 API)으로 가게 사진 썸네일 하나를 찾아 줌.
// REST 키를 공개 코드에 안 넣으려고 Supabase Edge Function 으로 감쌈. 키는 대시보드 Secrets 의 KAKAO_REST_KEY.
// 카카오 규정 지키려고: 결과는 저장하지 않고(그때그때 응답만), AI 에 넘기지 않고 규칙으로만 고름, 출처를 같이 돌려줌.
const KEY = Deno.env.get('KAKAO_REST_KEY') ?? '';
const ORIGINS = ['https://wlsgur11.dev', 'http://localhost:8795'];

type Doc = { collection: string; thumbnail_url: string; width: number; height: number; display_sitename: string; doc_url: string };

// 음식 사진일 가능성이 높은 것: 너무 작지 않고, 지나치게 길쭉하지 않은(메뉴판, 캡처 화면 거르기) 블로그, 카페 사진 먼저
export function pick(docs: Doc[]) {
  const ok = docs.filter(d => d.width >= 300 && d.height >= 240 && d.width / d.height >= 0.75 && d.width / d.height <= 1.8);
  const rank = (d: Doc) => (d.collection === 'blog' ? 0 : d.collection === 'cafe' ? 1 : 2);
  return ok.sort((a, b) => rank(a) - rank(b)).slice(0, 3).map(d => ({ thumb: d.thumbnail_url, site: d.display_sitename, doc: d.doc_url }));
}

Deno.serve(async req => {
  const origin = req.headers.get('origin') ?? '';
  const cors = { 'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0], Vary: 'Origin' };
  if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Headers': 'content-type' } });
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (!q || !KEY) return Response.json([], { headers: cors });
  const r = await fetch(`https://dapi.kakao.com/v2/search/image?sort=accuracy&size=20&query=${encodeURIComponent(q)}`, {
    headers: { Authorization: `KakaoAK ${KEY}` },
  });
  if (!r.ok) return Response.json([], { status: 502, headers: cors });
  const { documents = [] } = await r.json();
  return Response.json(pick(documents), { headers: cors });
});
