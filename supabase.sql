-- Jalankan script ini di SQL Editor Supabase (akses admin diset untuk haikal405278@gmail.com)

create table if not exists orders (
  kode text primary key,
  dibuat timestamptz not null default now(),
  nama text not null check (length(trim(nama)) between 1 and 100),
  hp text not null check (length(trim(hp)) between 8 and 20),
  alamat text not null check (length(trim(alamat)) between 1 and 500),
  catatan text check (catatan is null or length(catatan) <= 500),
  paket text not null check (paket in ('biasa', 'request')),
  isi jsonb not null,
  qty int not null check (qty between 1 and 500),
  total int check (total is null or total >= 0),
  status text not null default 'Belum bayar' check (status in ('Belum bayar', 'Lunas', 'Dikirim')),
  resi text
);

create index if not exists idx_orders_hp_dibuat on orders (hp, dibuat desc);
create index if not exists idx_orders_dibuat on orders (dibuat desc);

-- Normalisasi nomor HP: ambil digit saja, awalan 62 diubah ke 0
create or replace function norm_hp(p_hp text)
returns text
language sql
immutable
as $$
  select case
    when regexp_replace(coalesce(p_hp, ''), '[^0-9]', '', 'g') like '62%'
      then '0' || substr(regexp_replace(coalesce(p_hp, ''), '[^0-9]', '', 'g'), 3)
    else regexp_replace(coalesce(p_hp, ''), '[^0-9]', '', 'g')
  end
$$;

-- Harga, status, isi 6 toples, dan batas 5 order/jam per nomor HP dijaga di database
create or replace function set_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hp text;
  v_total_toples int;
begin
  v_hp := norm_hp(new.hp);
  if length(v_hp) < 8 or length(v_hp) > 16 then
    raise exception 'nomor hp tidak valid';
  end if;
  new.hp := v_hp;

  if jsonb_typeof(new.isi) <> 'object'
     or exists (
       select 1
       from jsonb_each_text(new.isi)
       where length(trim(key)) = 0
          or length(key) > 40
          or value !~ '^[0-9]+$'
     )
  then
    raise exception 'isi toples tidak valid';
  end if;

  select coalesce(sum(value::int), 0)
  into v_total_toples
  from jsonb_each_text(new.isi);

  if v_total_toples <> 6 then
    raise exception 'isi toples tidak valid';
  end if;

  if (
    select count(*)
    from orders
    where hp = new.hp
      and dibuat > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'terlalu banyak order';
  end if;

  new.kode := upper(trim(new.kode));
  new.dibuat := now();
  new.status := 'Belum bayar';
  new.resi := null;
  new.total := (
    case when new.paket = 'biasa' then 140000 else 155000 end
    - case when new.qty > 10 then 5000 else 0 end
  ) * new.qty;
  return new;
end
$$;

drop trigger if exists t_order on orders;
create trigger t_order
before insert on orders
for each row
execute function set_order();

alter table orders enable row level security;

drop policy if exists tambah on orders;
create policy tambah
on orders
for insert
to anon, authenticated
with check (
  length(trim(kode)) > 0
  and length(trim(nama)) > 0
  and length(trim(hp)) >= 8
  and qty between 1 and 500
);

drop policy if exists baca on orders;
create policy baca
on orders
for select
to authenticated
using (auth.jwt()->>'email' = 'haikal405278@gmail.com');

drop policy if exists ubah on orders;
create policy ubah
on orders
for update
to authenticated
using (auth.jwt()->>'email' = 'haikal405278@gmail.com')
with check (auth.jwt()->>'email' = 'haikal405278@gmail.com');

-- RPC publik untuk melacak order berdasarkan kode + nomor HP
create or replace function lacak(p_kode text, p_hp text)
returns table (
  kode text,
  paket text,
  qty int,
  isi jsonb,
  status text,
  total int,
  resi text
)
language sql
security definer
set search_path = public
as $$
  select o.kode, o.paket, o.qty, o.isi, o.status, o.total, o.resi
  from orders o
  where o.kode = upper(trim(p_kode))
    and o.hp = norm_hp(p_hp)
$$;

-- Hak akses Data API untuk role anon & authenticated (RLS tetap membatasi baris)
grant usage on schema public to anon, authenticated;
grant insert on table public.orders to anon, authenticated;
grant select, update on table public.orders to authenticated;
grant execute on function public.lacak(text, text) to anon, authenticated;
grant execute on function public.norm_hp(text) to anon, authenticated;
