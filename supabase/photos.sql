-- 우리가 찍은 가게 사진 (가게마다 한 장). schema.sql 다음에 SQL Editor 에서 한 번만 Run.
-- 이 파일엔 암호 바꾸는 줄이 없어서 그냥 돌려도 됨
-- 사진은 폰에서 720px JPEG 로 줄여서 글자(data URL)로 저장. Storage 없이 지금 암호 방식 그대로 씀

create table if not exists public.photos (
  place_id    text primary key references public.places(id) on delete cascade,
  who         text not null check (length(who) between 1 and 20),
  data        text not null check (data like 'data:image/jpeg;base64,%' and length(data) < 400000),
  updated_at  timestamptz not null default now()
);

alter table public.photos enable row level security;
drop policy if exists "read photos" on public.photos;
create policy "read photos" on public.photos for select using (true);
grant select on public.photos to anon, authenticated;

-- 사진 올리기, 바꾸기 (_data 가 null 이면 지움). 가게 updated_at 도 올려서 친구 화면에 실시간으로 알림
create or replace function public.save_photo(pass text, _place_id text, _who text, _data text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.ok(pass) then raise exception 'wrong password' using errcode = '28P01'; end if;
  if _data is null then
    delete from public.photos where place_id = _place_id;
  else
    insert into public.photos (place_id, who, data, updated_at) values (_place_id, _who, _data, now())
    on conflict on constraint photos_pkey do update set who = excluded.who, data = excluded.data, updated_at = now();
  end if;
  update public.places set updated_by = _who, updated_at = now() where id = _place_id;
end $$;

grant execute on function public.save_photo(text, text, text, text) to anon, authenticated;
