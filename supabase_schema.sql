-- 1. Tabel Rak Buku (termasuk dukungan subfolder via parent_id)
create table if not exists public.shelves (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  parent_id uuid references public.shelves(id) on delete cascade,
  created_at timestamptz default now()
);

-- 2. Tabel Genre
create table if not exists public.genres (
  id uuid default gen_random_uuid() primary key,
  name text not null unique,
  created_at timestamptz default now()
);

-- 3. Tabel Buku
create table if not exists public.books (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  file_name text not null,
  author text default 'Anonim',
  shelf_id uuid references public.shelves(id) on delete set null,
  genre text default 'Fantasy',
  notes text default '',
  file_path text not null,
  file_url text not null,
  file_size bigint default 0,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now()
);

-- 4. Data Awal Rak & Genre
insert into public.shelves (name) values
  ('Fiksi'),
  ('Nonfiksi'),
  ('Pendidikan'),
  ('Sejarah'),
  ('Sains')
on conflict do nothing;

insert into public.genres (name) values
  ('Fantasy'),
  ('Romance'),
  ('Mystery'),
  ('Thriller'),
  ('Horror'),
  ('Adventure'),
  ('Sci-Fi'),
  ('Biografi'),
  ('Filsafat'),
  ('Akademik')
on conflict (name) do nothing;

-- 5. Aktifkan Row Level Security (RLS)
alter table public.shelves enable row level security;
alter table public.genres enable row level security;
alter table public.books enable row level security;

-- Kebijakan: Semua anggota yang login dapat melihat, menambah, mengedit, dan menghapus
create policy "Akses penuh shelves untuk user login"
  on public.shelves for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Akses penuh genres untuk user login"
  on public.genres for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "Akses penuh books untuk user login"
  on public.books for all
  using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

-- 6. Buat Storage Bucket "ebooks" (Public)
insert into storage.buckets (id, name, public)
values ('ebooks', 'ebooks', true)
on conflict (id) do nothing;

create policy "Semua orang bisa melihat file ebooks"
  on storage.objects for select
  using (bucket_id = 'ebooks');

create policy "User login bisa upload, update, hapus file ebooks"
  on storage.objects for insert
  with check (bucket_id = 'ebooks' and auth.role() = 'authenticated');

create policy "User login bisa update file ebooks"
  on storage.objects for update
  using (bucket_id = 'ebooks' and auth.role() = 'authenticated');

create policy "User login bisa delete file ebooks"
  on storage.objects for delete
  using (bucket_id = 'ebooks' and auth.role() = 'authenticated');
