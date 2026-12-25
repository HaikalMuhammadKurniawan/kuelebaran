(() => {
  const form = $("f");
  const elPaket = $("paket");
  const elDus = $("dus");
  const elPilih = $("pilih");
  const elQty = $("qty");
  const elSubtotal = $("subtotal-info");
  const elError = $("pesan-error");
  const elHasil = $("hasil");
  const btnOrder = $("btn-order");

  function tampilError(msg) {
    if (!msg) {
      elError.hidden = true;
      elError.textContent = "";
      return;
    }
    elError.textContent = msg;
    elError.hidden = false;
    elError.scrollIntoView({ behavior: "auto", block: "nearest" });
  }

  function ambilQty() {
    const q = Math.trunc(Number(elQty.value));
    return Number.isFinite(q) ? q : 0;
  }

  function ambilIsiRequest() {
    const isi = {};
    elPilih.querySelectorAll("input[data-k]").forEach((inp) => {
      const val = Math.max(0, Math.min(6, Math.trunc(Number(inp.value) || 0)));
      if (val > 0) isi[inp.dataset.k] = val;
    });
    return isi;
  }

  function totalToplesRequest() {
    return Object.values(ambilIsiRequest()).reduce((a, b) => a + b, 0);
  }

  function updateSubtotal() {
    const req = elPaket.value === "request";
    const qty = ambilQty();
    if (req) {
      elSubtotal.textContent = "Harga total dikonfirmasi oleh owner via WhatsApp.";
    } else if (qty >= 1 && qty <= 500) {
      elSubtotal.textContent = `Perkiraan total: ${rp(CFG.harga * qty)} (${qty} x ${rp(CFG.harga)})`;
    } else {
      elSubtotal.textContent = `Harga ${rp(CFG.harga)} per dus.`;
    }
  }

  function updateDus() {
    const req = elPaket.value === "request";
    const slots = [];
    const src = req
      ? Object.entries(ambilIsiRequest())
      : Object.entries(CFG.biasa);

    src.forEach(([k, n]) => {
      for (let i = 0; i < n && slots.length < 6; i++) {
        slots.push(k);
      }
    });

    elDus.innerHTML = Array.from({ length: 6 }, (_, i) =>
      slots[i]
        ? `<div class="isi">${esc(slots[i])}</div>`
        : "<div>kosong</div>"
    ).join("");

    if (req) {
      const total = totalToplesRequest();
      const box = $("hitung-toples");
      if (box) {
        box.className =
          "hitung-toples " +
          (total === 6 ? "pas" : total > 6 ? "lebih" : "");
        const statusTeks =
          total === 6
            ? "Pas 6 toples"
            : total < 6
              ? `Kurang ${6 - total} toples`
              : `Kelebihan ${total - 6} toples`;
        box.innerHTML = `<span>Terpilih: ${total} / 6 toples</span><span>${esc(statusTeks)}</span>`;
      }
    }
  }

  function renderPilihan() {
    const req = elPaket.value === "request";
    if (!req) {
      elPilih.innerHTML = `
        <div class="card">
          <strong>Isi Paket Biasa:</strong><br>
          ${esc(isiTeks(CFG.biasa))}<br>
          <strong>${rp(CFG.harga)} per dus</strong>
        </div>
      `;
    } else {
      const rows = CFG.kue
        .map(
          (k) => `
          <div class="kue-row">
            <span>${esc(k)}</span>
            <div class="stepper">
              <button type="button" class="step-btn" data-step="-1" data-target="${esc(k)}" aria-label="Kurangi ${esc(k)}">&minus;</button>
              <input type="number" min="0" max="6" value="0" data-k="${esc(k)}" aria-label="Jumlah ${esc(k)}">
              <button type="button" class="step-btn" data-step="1" data-target="${esc(k)}" aria-label="Tambah ${esc(k)}">+</button>
            </div>
          </div>`
        )
        .join("");

      elPilih.innerHTML = `
        <div class="card">
          <div id="hitung-toples" class="hitung-toples"></div>
          ${rows}
        </div>
      `;
    }
    updateSubtotal();
    updateDus();
  }

  elPilih.addEventListener("click", (e) => {
    const btn = e.target.closest(".step-btn");
    if (!btn) return;
    const target = btn.dataset.target;
    const delta = Number(btn.dataset.step);
    const inp = [...elPilih.querySelectorAll("input[data-k]")].find(
      (el) => el.dataset.k === target
    );
    if (!inp) return;
    const cur = Math.trunc(Number(inp.value) || 0);
    const next = Math.max(0, Math.min(6, cur + delta));
    inp.value = String(next);
    updateDus();
  });

  elPilih.addEventListener("input", () => {
    updateDus();
  });

  elPaket.addEventListener("change", () => {
    tampilError("");
    renderPilihan();
  });

  elQty.addEventListener("input", updateSubtotal);

  function mapDbError(err) {
    const msg = String(err && err.message ? err.message : "").toLowerCase();
    if (msg.includes("terlalu banyak order")) {
      return "Batas maksimal 5 order per jam untuk nomor HP ini. Coba lagi nanti atau hubungi WhatsApp owner.";
    }
    if (msg.includes("isi toples tidak valid")) {
      return "Isi toples per dus harus pas 6 toples.";
    }
    if (msg.includes("nomor hp tidak valid")) {
      return "Nomor HP tidak valid. Masukkan minimal 8 digit angka.";
    }
    return "Order gagal disimpan. Periksa koneksi internet lalu coba lagi.";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    tampilError("");

    if (!isConfigured() || !db) {
      tampilError("Aplikasi belum dihubungkan ke Supabase. Isi supaUrl dan supaKey di config.js.");
      return;
    }

    const req = elPaket.value === "request";
    const qty = ambilQty();
    const nama = $("nama").value.trim();
    const hpRaw = $("hp").value.trim();
    const hp = normHp(hpRaw);
    const alamat = $("alamat").value.trim();
    const catatan = $("catatan").value.trim();

    if (qty < 1 || qty > 500) {
      tampilError("Jumlah dus harus antara 1 sampai 500.");
      elQty.focus();
      return;
    }
    if (!nama || nama.length >= 100) {
      tampilError("Nama wajib diisi (maksimal 99 karakter).");
      $("nama").focus();
      return;
    }
    if (hp.length < 8 || hp.length > 16) {
      tampilError("Nomor HP harus terdiri dari 8 sampai 16 digit angka.");
      $("hp").focus();
      return;
    }
    if (!alamat || alamat.length >= 500) {
      tampilError("Alamat lengkap wajib diisi (maksimal 499 karakter).");
      $("alamat").focus();
      return;
    }
    if (catatan.length >= 500) {
      tampilError("Catatan maksimal 499 karakter.");
      $("catatan").focus();
      return;
    }

    let isi = CFG.biasa;
    if (req) {
      isi = ambilIsiRequest();
      if (totalToplesRequest() !== 6) {
        tampilError("Isi toples untuk Paket Request harus pas 6 toples.");
        return;
      }
    }

    const o = {
      kode: "KUE-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
      paket: elPaket.value,
      isi,
      qty,
      total: req ? null : CFG.harga * qty,
      nama,
      hp,
      alamat,
      catatan: catatan || null
    };

    btnOrder.disabled = true;
    btnOrder.textContent = "Menyimpan order...";

    const { error } = await db.from("orders").insert(o);
    if (error) {
      btnOrder.disabled = false;
      btnOrder.textContent = "Order";
      tampilError(mapDbError(error));
      return;
    }

    const pesanWa =
      (req
        ? "Halo, mohon konfirmasi harga order saya"
        : "Halo, saya mau bayar order ini. Bukti transfer saya lampirkan") +
      "\n\n" +
      ringkas(o).join("\n");

    form.hidden = true;
    elHasil.hidden = false;
    elHasil.innerHTML = `
      <div class="pesan-sukses">Order berhasil dicatat. Simpan kode order Anda untuk melacak pesanan.</div>
      <div class="card">
        <div>${ringkas(o).map(esc).join("<br>")}</div>
        <div class="pesan-info">
          ${req
            ? "Paket Request: tunggu konfirmasi harga dari owner via WhatsApp sebelum transfer."
            : `Silakan transfer <strong>${rp(o.total)}</strong> ke: <strong>${esc(CFG.rekening)}</strong>`}
        </div>
        <div class="aksi-baris">
          <a class="btn" href="https://wa.me/${encodeURIComponent(CFG.wa)}?text=${encodeURIComponent(pesanWa)}" target="_blank" rel="noopener noreferrer">
            ${req ? "Tanya harga via WhatsApp" : "Konfirmasi bayar via WhatsApp"}
          </a>
          <button type="button" id="btn-gambar" class="btn-sekunder">Simpan gambar order</button>
        </div>
        <div class="aksi-baris">
          <button type="button" id="btn-salin-kode" class="btn-sekunder">Salin kode (${esc(o.kode)})</button>
          <a class="btn btn-sekunder" href="lacak.html?kode=${encodeURIComponent(o.kode)}">Lacak pesanan</a>
        </div>
        <div class="aksi-baris">
          <button type="button" id="btn-order-baru" class="btn-sekunder">Buat order baru</button>
        </div>
      </div>
    `;

    $("btn-gambar").addEventListener("click", () => gambar(o));
    $("btn-salin-kode").addEventListener("click", (ev) => salinTeks(o.kode, ev.currentTarget));
    $("btn-order-baru").addEventListener("click", () => {
      form.reset();
      elHasil.hidden = true;
      elHasil.innerHTML = "";
      form.hidden = false;
      btnOrder.disabled = false;
      btnOrder.textContent = "Order";
      renderPilihan();
    });
  });

  renderPilihan();
})();
