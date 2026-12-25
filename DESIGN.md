# Design: "Dus dari atas"

Dunia visual: dus kue Lebaran dilihat dari atas. Enam toples kaca bertutup merah di dalam dus hijau pandan. Halaman order adalah dus itu sendiri: memilih rasa = memasukkan toples ke dus.

## Mode
- Order (`/`): Persuade di hero, Operate di konfigurator.
- Lacak (`/lacak`), Dapur (`/admin`): Operate. Presisi dan tenang.

## Palet (dipin PRD)
- Ground gelap: pandan `#173f30`, pandan-deep `#0f2a20`, garis `#2c5a47`.
- Ground terang: bone `#f2eee4`, ink `#13261e`, ink-soft `#4b5f55`.
- Satu aksen UI: nastar `#e9a92e` (CTA, fokus, indikator aktif).
- Merah stoples `#b5372a`: material tutup toples, dan status error. Bukan aksen UI.

## Tipe
- Display: Fraunces (serif hangat, warisan toko kue; dipin PRD "judul serif").
- Teks: Figtree.
- Angka: tabular-nums.

## Signature
- Hero: tutup dus terbuka mengikuti scroll (scroll-linked, reduced motion = terbuka statis).
- Konfigurator: toples "jatuh" ke slot saat rasa ditambah, terangkat saat diketuk. Tiap toples miring sedikit, seperti di dus asli.

## Aturan
- Radius: 8px kontrol, 14px dus. Toples bulat.
- Tanpa kartu bersarang, tanpa eyebrow, tanpa glass dekoratif, tanpa border-left aksen, tanpa ikon di kotak bulat.
- Daftar rasa memakai titik-titik penghubung seperti daftar harga toko kue.
- Gerak: ease-out `cubic-bezier(0.23,1,0.32,1)`, UI < 300ms.
