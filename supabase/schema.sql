-- MESA Ekip Modu veritabanı
-- Supabase > SQL Editor > New query: bu dosyanın tamamını yapıştır ve Run'a bas.
-- Birden fazla kez çalıştırmak güvenlidir.

create extension if not exists pgcrypto;

-- ŞİRKETLER
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  -- Yöneticinin herkes için belirlediği çalışma saatleri (boşsa çalışan kendi ayarını kullanır)
  work_settings jsonb,
  require_approval boolean not null default false,
  created_at timestamptz not null default now()
);

-- ÜYELER (bir kişi yalnızca bir şirkette olabilir)
create table if not exists public.members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '',
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'active')),
  joined_at timestamptz not null default now(),
  primary key (company_id, user_id),
  unique (user_id)
);

-- KAYITLAR (ek mesai = work, sürüş = drive). data alanı uygulamadaki kaydın kopyasıdır,
-- kişisel not gönderilmez.
create table if not exists public.entries (
  user_id uuid not null references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  kind text not null check (kind in ('work', 'drive')),
  local_id bigint not null,
  entry_date date not null,
  data jsonb not null,
  approval text not null default 'pending' check (approval in ('pending', 'approved', 'needs_fix')),
  manager_note text,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, local_id)
);
create index if not exists entries_company_date on public.entries (company_id, entry_date);

-- YARDIMCI FONKSİYONLAR (RLS içinde döngüye girmemek için security definer)
create or replace function public.my_company_id()
returns uuid language sql stable security definer set search_path = public as $$
  select company_id from members where user_id = auth.uid() and status = 'active'
$$;

create or replace function public.is_manager(cid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members
    where company_id = cid and user_id = auth.uid() and role = 'owner' and status = 'active'
  )
$$;

-- Uygulamanın tablolara erişimi (satır bazında RLS ayrıca sınırlar)
grant select, insert, update, delete on public.companies, public.members, public.entries to authenticated;

-- RLS
alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.entries enable row level security;

drop policy if exists companies_select on public.companies;
create policy companies_select on public.companies for select
  using (
    id = public.my_company_id()
    or exists (select 1 from public.members m where m.company_id = id and m.user_id = auth.uid())
  );

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies for update
  using (public.is_manager(id)) with check (public.is_manager(id));

drop policy if exists members_select on public.members;
create policy members_select on public.members for select
  using (user_id = auth.uid() or public.is_manager(company_id));

drop policy if exists members_update on public.members;
create policy members_update on public.members for update
  using (public.is_manager(company_id)) with check (public.is_manager(company_id));

drop policy if exists members_delete on public.members;
create policy members_delete on public.members for delete
  using ((user_id = auth.uid() and role = 'member') or (public.is_manager(company_id) and role = 'member'));

drop policy if exists entries_select on public.entries;
create policy entries_select on public.entries for select
  using (user_id = auth.uid() or public.is_manager(company_id));

drop policy if exists entries_insert on public.entries;
create policy entries_insert on public.entries for insert
  with check (user_id = auth.uid() and company_id = public.my_company_id());

drop policy if exists entries_update on public.entries;
create policy entries_update on public.entries for update
  using (user_id = auth.uid() and company_id = public.my_company_id())
  with check (user_id = auth.uid() and company_id = public.my_company_id());

drop policy if exists entries_delete on public.entries;
create policy entries_delete on public.entries for delete
  using (user_id = auth.uid());

-- Çalışan kaydı değiştirirse onay yeniden "bekliyor"a döner; çalışan onay alanlarına dokunamaz
create or replace function public.entries_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.approval := 'pending';
    new.manager_note := null;
  elsif auth.uid() = old.user_id then
    if new.data is distinct from old.data or new.entry_date is distinct from old.entry_date then
      new.approval := 'pending';
    else
      new.approval := old.approval;
      new.manager_note := old.manager_note;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists entries_guard on public.entries;
create trigger entries_guard before insert or update on public.entries
  for each row execute function public.entries_guard();

-- İŞLEMLER (RPC)

-- Şirket kur: 6 haneli davet kodu üretir, kurucuyu yönetici yapar
create or replace function public.create_company(p_name text, p_display_name text)
returns public.companies language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_company companies;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'already_in_company';
  end if;
  loop
    v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from companies where invite_code = v_code);
  end loop;
  insert into companies (name, invite_code, owner_id)
    values (trim(p_name), v_code, auth.uid()) returning * into v_company;
  insert into members (company_id, user_id, display_name, role, status)
    values (v_company.id, auth.uid(), trim(coalesce(p_display_name, '')), 'owner', 'active');
  return v_company;
end $$;

-- Davet koduyla katıl: yönetici onaylayana kadar "bekliyor"
create or replace function public.join_company(p_code text, p_display_name text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_company companies;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'already_in_company';
  end if;
  select * into v_company from companies where invite_code = trim(p_code);
  if not found then raise exception 'invalid_code'; end if;
  insert into members (company_id, user_id, display_name, role, status)
    values (v_company.id, auth.uid(), trim(coalesce(p_display_name, '')), 'member', 'pending');
  return v_company.name;
end $$;

-- Yönetici bir kaydı onaylar ya da düzeltme ister
create or replace function public.set_entry_approval(
  p_user uuid, p_kind text, p_local_id bigint, p_approval text, p_note text
) returns void language plpgsql security definer set search_path = public as $$
declare
  v_company uuid;
begin
  select company_id into v_company from entries
    where user_id = p_user and kind = p_kind and local_id = p_local_id;
  if v_company is null or not is_manager(v_company) then raise exception 'not_allowed'; end if;
  if p_approval not in ('pending', 'approved', 'needs_fix') then raise exception 'bad_value'; end if;
  -- tetikleyici yöneticinin değişikliğine dokunmaz (auth.uid() kaydın sahibi değil)
  update entries set approval = p_approval, manager_note = nullif(trim(coalesce(p_note, '')), '')
    where user_id = p_user and kind = p_kind and local_id = p_local_id;
end $$;

-- Yönetici şirketi siler (tüm üyelik ve kayıtlar da silinir)
create or replace function public.delete_my_company()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_company uuid;
begin
  select company_id into v_company from members
    where user_id = auth.uid() and role = 'owner';
  if v_company is null then raise exception 'not_allowed'; end if;
  delete from companies where id = v_company;
end $$;

grant execute on function public.create_company(text, text) to authenticated;
grant execute on function public.join_company(text, text) to authenticated;
grant execute on function public.set_entry_approval(uuid, text, bigint, text, text) to authenticated;
grant execute on function public.delete_my_company() to authenticated;
