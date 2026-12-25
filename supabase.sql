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
  items jsonb,
  total int check (total is null or total >= 0),
  status text not null default 'Belum bayar' check (status in ('Belum bayar', 'Lunas', 'Dikirim')),
  resi text
);

-- Tambah kolom items untuk pesanan multi-dus (aman dijalankan ulang di tabel yang sudah ada)
alter table orders add column if not exists items jsonb;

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

-- Helper validasi satu komposisi dus = tepat 6 toples
create or replace function valid_isi(p_isi jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  v_sum int;
begin
  if p_isi is null or jsonb_typeof(p_isi) <> 'object' then
    return false;
  end if;
  if exists (
    select 1
    from jsonb_each_text(p_isi)
    where length(trim(key)) = 0
       or length(key) > 40
       or value !~ '^[0-9]+$'
  ) then
    return false;
  end if;
  select coalesce(sum(value::int), 0) into v_sum from jsonb_each_text(p_isi);
  return v_sum = 6;
end
$$;

-- Harga, diskon >10 dus, status, isi 6 toples, dan batas 5 order/jam per nomor HP dijaga di database
create or replace function set_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hp text;
  v_item jsonb;
  v_item_paket text;
  v_item_qty int;
  v_total_qty int := 0;
  v_subtotal int := 0;
  v_has_request boolean := false;
begin
  v_hp := norm_hp(new.hp);
  if length(v_hp) < 8 or length(v_hp) > 16 then
    raise exception 'nomor hp tidak valid';
  end if;
  new.hp := v_hp;

  if (
    select count(*)
    from orders
    where hp = new.hp
      and dibuat > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'terlalu banyak order';
  end if;

  if new.items is not null then
    if jsonb_typeof(new.items) <> 'array'
       or jsonb_array_length(new.items) < 1
       or jsonb_array_length(new.items) > 50
    then
      raise exception 'daftar dus tidak valid';
    end if;

    for v_item in select * from jsonb_array_elements(new.items) loop
      v_item_paket := v_item->>'paket';
      if v_item_paket not in ('biasa', 'request') then
        raise exception 'paket tidak valid';
      end if;
      if (v_item->>'qty') is null or (v_item->>'qty') !~ '^[0-9]+$' then
        raise exception 'jumlah dus tidak valid';
      end if;
      v_item_qty := (v_item->>'qty')::int;
      if v_item_qty < 1 or v_item_qty > 500 then
        raise exception 'jumlah dus tidak valid';
      end if;
      if not valid_isi(v_item->'isi') then
        raise exception 'isi toples tidak valid';
      end if;

      v_total_qty := v_total_qty + v_item_qty;
      v_subtotal := v_subtotal + v_item_qty * (case when v_item_paket = 'biasa' then 140000 else 155000 end);
      if v_item_paket = 'request' then
        v_has_request := true;
      end if;
    end loop;

    if v_total_qty < 1 or v_total_qty > 500 then
      raise exception 'jumlah dus tidak valid';
    end if;

    new.qty := v_total_qty;
    new.paket := case when v_has_request then 'request' else 'biasa' end;
    new.isi := (new.items->0)->'isi';
  else
    if not valid_isi(new.isi) then
      raise exception 'isi toples tidak valid';
    end if;
    v_total_qty := new.qty;
    v_subtotal := new.qty * (case when new.paket = 'biasa' then 140000 else 155000 end);
  end if;

  new.kode := upper(trim(new.kode));
  new.dibuat := now();
  new.status := 'Belum bayar';
  new.resi := null;
  new.total := v_subtotal - (case when v_total_qty > 10 then 5000 * v_total_qty else 0 end);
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
drop function if exists lacak(text, text);
create or replace function lacak(p_kode text, p_hp text)
returns table (
  kode text,
  paket text,
  qty int,
  isi jsonb,
  items jsonb,
  status text,
  total int,
  resi text
)
language sql
security definer
set search_path = public
as $$
  select o.kode, o.paket, o.qty, o.isi, o.items, o.status, o.total, o.resi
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
