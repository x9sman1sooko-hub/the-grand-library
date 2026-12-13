# THE GRAND LIBRARY — katajeda.club

Web perpustakaan digital komunitas bernuansa kastil sihir untuk menyimpan, mengelola, dan membaca e-book bersama menggunakan **Supabase** dan **Vercel**.

## 1. Pengaturan di Supabase
1. Buat proyek baru di [Supabase](https://supabase.com).
2. Buka **SQL Editor** → **New query**, lalu salin seluruh isi file `supabase_schema.sql` dan klik **Run**.
   *(Skrip ini otomatis membuat tabel `shelves`, `genres`, `books`, serta Storage Bucket bernama `ebooks`.)*
3. Buka **Project Settings** → **API**, lalu catat:
   - **Project URL**
   - **anon public** key

## 2. Upload ke GitHub & Deploy ke Vercel
1. Upload seluruh isi folder ini ke repository baru di GitHub (pastikan `package.json` berada di halaman utama repository).
2. Di [Vercel](https://vercel.com), klik **Add New... → Project** lalu **Import** repository tersebut.
3. Buka bagian **Environment Variables** dan masukkan 2 variabel berikut:
   - `VITE_SUPABASE_URL` = isi dengan **Project URL** Supabase
   - `VITE_SUPABASE_ANON_KEY` = isi dengan **anon public** key Supabase
4. Klik **Deploy** dan tunggu hingga link website muncul.

## 3. Pengaturan URL di Supabase
1. Setelah mendapat link dari Vercel (contoh: `https://the-grand-library.vercel.app`), buka **Supabase → Authentication → URL Configuration**.
2. Isi **Site URL** dan **Redirect URLs** dengan link Vercel kamu (`https://the-grand-library.vercel.app/**`), lalu klik **Save**.
