(() => {
  const form = $("f");
  const elKode = $("kode");
  const elHp = $("hp");
  const elError = $("pesan-error");
  const elHasil = $("hasil");
  const btnCek = $("btn-cek");

  const params = new URLSearchParams(window.location.search);
  const kodeParam = params.get("kode");
  if (kodeParam) {
    elKode.value = kodeParam.trim().toUpperCase();
  }

  function tampilError(msg) {
    if (!msg) {
      elError.hidden = true;
      elError.textContent = "";
      return;
    }
    elError.textContent = msg;
    elError.hidden = false;
  }

  function badgeClass(status) {
    if (status === "Dikirim") return "badge badge-dikirim";
    if (status === "Lunas") return "badge badge-lunas";
    return "badge badge-belum";
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    tampilError("");
    elHasil.innerHTML = "";

    if (!isConfigured() || !db) {
      tampilError("Aplikasi belum dihubungkan ke Supabase. Isi supaUrl dan supaKey di config.js.");
      return;
    }

    const kode = elKode.value.trim().toUpperCase();
    const hp = normHp(elHp.value.trim());

    if (!kode) {
      tampilError("Kode order wajib diisi.");
      elKode.focus();
      return;
    }
    if (hp.length < 8) {
      tampilError("Masukkan nomor HP yang valid (minimal 8 digit).");
      elHp.focus();
      return;
    }

    btnCek.disabled = true;
    btnCek.textContent = "Mencari...";

    const { data, error } = await db.rpc("lacak", {
      p_kode: kode,
      p_hp: hp
    });

    btnCek.disabled = false;
    btnCek.textContent = "Cek status";

    if (error) {
      tampilError("Gagal memeriksa status pesanan. Coba lagi beberapa saat.");
      return;
    }

    const o = data && data[0];
    if (!o) {
      elHasil.innerHTML = '<div class="card">Order tidak ditemukan. Periksa kembali kode order dan nomor HP Anda.</div>';
      return;
    }

    const resiAda = Boolean(o.resi);
    elHasil.innerHTML = `
      <div class="card">
        <div class="card-head">
          <strong>${esc(o.kode || kode)}</strong>
          <span class="${badgeClass(o.status)}">${esc(o.status)}</span>
        </div>
        <div>
          Paket: <strong>${esc(o.paket || "-")}</strong> (${esc(o.qty ?? "-")} dus)<br>
          Isi per dus: ${esc(isiTeks(o.isi) || "-")}<br>
          Total: <strong>${rp(o.total)}</strong><br>
          Resi J&amp;T: <strong>${esc(o.resi || "belum ada")}</strong>
        </div>
        ${resiAda
          ? `<div class="aksi-baris">
               <button type="button" id="btn-salin-resi" class="btn-sekunder">Salin resi</button>
               <a class="btn" href="https://jet.co.id/track" target="_blank" rel="noopener noreferrer">Cek di situs J&amp;T</a>
             </div>`
          : ""}
      </div>
    `;

    if (resiAda) {
      $("btn-salin-resi").addEventListener("click", (ev) => salinTeks(o.resi, ev.currentTarget));
    }
  });
})();
