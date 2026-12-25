# Order Kue Lebaran
HTML, CSS, JavaScript, Supabase. Tanpa proses build.

## Pasang
1. Buat project Supabase. Aktifkan 2FA di akun Supabase dan GitHub.
2. SQL Editor: ganti EMAIL_OWNER di supabase.sql, lalu Run.
3. Authentication: tambah user owner, matikan "Allow new users to sign up".
4. Isi config.js (WA, rekening, URL, anon key, daftar kue, isi paket biasa).
5. Push:
   git init && git add . && git commit -m "web order kue"
   git branch -M main && git remote add origin URL_REPO && git push -u origin main
6. Vercel: Add New > Project, pilih repo, Framework "Other", Deploy. Pakai paket Pro (Hobby tidak boleh komersial).

## Tes sebelum sebar link
- Order biasa dan request masuk ke admin.
- Tanpa login, admin tidak menampilkan data.
- Lacak dengan nomor HP salah: tidak ditemukan.
- Jalankan Security Advisor di Supabase.

Ubah harga di config.js dan supabase.sql.
