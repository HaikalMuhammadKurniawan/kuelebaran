# PRD: Pre-Order Kue Lebaran

## Masalah
Order lewat chat tercecer dan isi toples sering harus ditanya ulang.

## Pengguna
- Pembeli: pesan dari HP, konfirmasi bayar lewat WhatsApp, lacak pesanan.
- Owner: cocokkan bukti bayar, siapkan toples, isi resi.

## Paket (1 dus = 6 toples)
- Biasa: isi tetap, Rp150.000 (modal Rp110.000).
- Request: pembeli pilih 6 toples, harga diisi owner.

## Alur
1. Order, tersimpan dengan status "Belum bayar".
2. Request: tunggu harga dari owner.
3. Transfer, kirim bukti via WhatsApp (teks berisi kode, nama, alamat, isi).
4. Owner cek mutasi, centang "Sudah bayar": "Lunas".
5. Owner isi resi J&T: "Dikirim".
6. Pembeli lacak dengan kode order + nomor HP.

## Halaman
- index.html: form order, pratinjau dus 6 slot.
- lacak.html: status, total, resi, link J&T.
- admin.html: rekap uang dan toples, cari order, ceklis bayar, resi, gambar order.

## Desain
Hijau pandan, kuning nastar, merah stoples. Judul serif, isi sans. Unsur khas: dus berisi 6 toples. Tanpa gradien, animasi, atau hiasan yang tidak berfungsi.

## Keamanan
- Row Level Security: publik hanya menambah order; baca dan ubah hanya email owner.
- Harga, status, isi 6 toples, dan batas 5 order per jam per nomor HP diperiksa di database.
- Input pembeli di-escape; header CSP di vercel.json.
- Hanya anon key di kode. service_role key tidak boleh masuk GitHub.
- Belum ada: CAPTCHA (spam dengan nomor acak masih mungkin).

## Versi berikutnya
CAPTCHA, tracking J&T otomatis, batas tanggal PO, ongkir, export rekap, backup rutin.
