-- 부산대 밥지도 DB
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run.
-- 맨 아래 '여기에-공유-암호' 를 관리자 암호로 바꾸고 실행할 것 (16자 이상, 영문 숫자 섞어서).
-- 이 암호가 친구 초대 링크 안에 들어감. 친구는 암호를 칠 일 없음
-- 읽기: 누구나 / 쓰기: 암호(또는 초대 링크)를 가진 사람만 (아래 함수들이 확인)

create extension if not exists pgcrypto with schema extensions;

-- 우리 기록
create table if not exists public.places (
  id          text primary key,
  name        text not null check (length(name) between 1 and 60),
  cat         text not null,
  status      text not null default 'done' check (status in ('done', 'want')),
  lat         double precision not null,
  lng         double precision not null,
  addr        text not null default '',
  menu        text not null default '',
  price       text not null default '',
  party       text not null default '',
  tags        text[] not null default '{}',
  public_id   text,              -- 공공데이터 상가업소번호
  added_by    text,
  updated_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 사람마다 따로 남기는 평점 (동시에 고쳐도 서로 안 지워짐)
create table if not exists public.ratings (
  place_id    text not null references public.places(id) on delete cascade,
  who         text not null check (length(who) between 1 and 20),
  score       int  not null check (score between 1 and 5),
  note        text not null default '' check (length(note) <= 200),
  updated_at  timestamptz not null default now(),
  primary key (place_id, who)
);

-- 가게(우리 기록 id 또는 공공데이터 번호) -> 카카오 장소 id 캐시. 한 번 찾으면 다음부터 바로 뜸
create table if not exists public.kakao_links (
  ref         text primary key,
  kakao_id    text not null
);

-- 공유 암호 (API 로는 안 보이는 스키마)
create schema if not exists private;
create table if not exists private.secret (
  id        int primary key default 1 check (id = 1),
  pass_hash text not null
);

alter table public.places      enable row level security;
alter table public.ratings     enable row level security;
alter table public.kakao_links enable row level security;

drop policy if exists "read places" on public.places;
drop policy if exists "read ratings" on public.ratings;
drop policy if exists "read links" on public.kakao_links;
create policy "read places"  on public.places      for select using (true);
create policy "read ratings" on public.ratings     for select using (true);
create policy "read links"   on public.kakao_links for select using (true);
-- insert/update/delete 정책은 일부러 없음. 쓰기는 아래 함수로만
grant select on public.places, public.ratings, public.kakao_links to anon, authenticated;

create or replace function private.ok(pass text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare h text;
begin
  select pass_hash into h from private.secret where id = 1;
  if h is null or pass is null or extensions.crypt(pass, h) <> h then
    perform pg_sleep(1); -- 마구 대입 늦추기
    return false;
  end if;
  return true;
end $$;

-- 로그인 확인용
create or replace function public.check_pass(pass text) returns boolean
language sql security definer set search_path = '' as $$ select private.ok(pass) $$;

-- 가게 저장 + 내 평점 (score 가 null 이면 내 평점 지움)
create or replace function public.save_place(pass text, p jsonb, _who text, _score int, _note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.ok(pass) then raise exception 'wrong password' using errcode = '28P01'; end if;
  insert into public.places as t (id, name, cat, status, lat, lng, addr, menu, price, party, tags, public_id, added_by, updated_by, updated_at)
  values (
    p->>'id', p->>'name', p->>'cat', coalesce(p->>'status', 'done'),
    (p->>'lat')::float8, (p->>'lng')::float8,
    coalesce(p->>'addr', ''), coalesce(p->>'menu', ''), coalesce(p->>'price', ''), coalesce(p->>'party', ''),
    coalesce(array(select jsonb_array_elements_text(p->'tags')), '{}'),
    p->>'public_id', _who, _who, now()
  )
  on conflict (id) do update set
    name = excluded.name, cat = excluded.cat, status = excluded.status,
    lat = excluded.lat, lng = excluded.lng, addr = excluded.addr,
    menu = excluded.menu, price = excluded.price, party = excluded.party, tags = excluded.tags,
    public_id = coalesce(excluded.public_id, t.public_id),
    updated_by = _who, updated_at = now();

  if _score is null then
    delete from public.ratings r where r.place_id = p->>'id' and r.who = _who;
  else
    insert into public.ratings (place_id, who, score, note, updated_at)
    values (p->>'id', _who, _score, coalesce(_note, ''), now())
    on conflict on constraint ratings_pkey do update set score = excluded.score, note = excluded.note, updated_at = now();
  end if;
end $$;

create or replace function public.delete_place(pass text, _id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.ok(pass) then raise exception 'wrong password' using errcode = '28P01'; end if;
  delete from public.places where id = _id;
end $$;

create or replace function public.link_kakao(pass text, _ref text, _kakao_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.ok(pass) then raise exception 'wrong password' using errcode = '28P01'; end if;
  insert into public.kakao_links values (_ref, _kakao_id)
  on conflict on constraint kakao_links_pkey do update set kakao_id = excluded.kakao_id;
end $$;

revoke all on function private.ok(text) from public, anon, authenticated;
grant execute on function public.check_pass(text) to anon, authenticated;
grant execute on function public.save_place(text, jsonb, text, int, text) to anon, authenticated;
grant execute on function public.delete_place(text, text) to anon, authenticated;
grant execute on function public.link_kakao(text, text, text) to anon, authenticated;

-- 실시간: 친구가 저장하면 바로 화면에 뜨게
do $$ begin
  alter publication supabase_realtime add table public.places, public.ratings, public.kakao_links;
exception when duplicate_object then null; end $$;

-- 관리자 암호 정하기. 따옴표 안을 바꾸고 실행. 바꾸면 예전 초대 링크는 전부 막힘
insert into private.secret (id, pass_hash)
values (1, extensions.crypt('여기에-공유-암호', extensions.gen_salt('bf')))
on conflict (id) do update set pass_hash = excluded.pass_hash;
