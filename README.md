# Order Kue Lebaran
React + Vite + Tailwind + Framer Motion, Supabase. Jalankan lokal: `npm install` lalu `npm run dev`.

## Pasang
1. Buat project Supabase. Aktifkan 2FA di akun Supabase dan GitHub.
2. SQL Editor: ganti EMAIL_OWNER di supabase.sql, lalu Run.
3. Authentication: tambah user owner, matikan "Allow new users to sign up".
4. Isi src/config.ts (WA, rekening, URL, publishable key, daftar kue, isi paket biasa).
5. Push:
   git init && git add . && git commit -m "web order kue"
   git branch -M main && git remote add origin URL_REPO && git push -u origin main
6. Vercel: Add New > Project, pilih repo, Framework "Vite", Deploy. Pakai paket Pro (Hobby tidak boleh komersial).

## Tes sebelum sebar link
- Order biasa dan request masuk ke admin.
- Tanpa login, admin tidak menampilkan data.
- Lacak dengan nomor HP salah: tidak ditemukan.
- Jalankan Security Advisor di Supabase.

Ubah harga di src/config.ts dan supabase.sql.
