(() => {
  const formLogin = $("f");
  const panelAdmin = $("panel-admin");
  const elError = $("pesan-error");
  const elInfoAkun = $("info-akun");
  const elRekap = $("rekap");
  const elCari = $("cari");
  const elFilter = $("filter-status");
  const elList = $("list");
  const btnMasuk = $("btn-masuk");
  const btnRefresh = $("btn-refresh");
  const btnKeluar = $("btn-keluar");

  let data = [];
  let filterStatus = "Semua";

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

  function cardStatusClass(status) {
    if (status === "Dikirim") return "card dikirim";
    if (status === "Lunas") return "card lunas";
    return "card";
  }

  function hitungToples(orders) {
    const prod = {};
    orders.forEach((o) => {
      Object.entries(o.isi || {}).forEach(([k, n]) => {
        prod[k] = (prod[k] || 0) + Number(n) * Number(o.qty);
      });
    });
    return prod;
  }

  function pesanWaOrder(o) {
    if (o.resi) {
      return `Halo ${o.nama}, pesanan kue Lebaran (${o.kode}) sudah dikirim dengan resi J&T: ${o.resi}. Lacak di: https://jet.co.id/track`;
    }
    if (o.status === "Lunas") {
      return `Halo ${o.nama}, pembayaran untuk pesanan (${o.kode}) sebesar ${rp(o.total)} sudah kami terima. Pesanan sedang disiapkan.`;
    }
    if (o.paket === "request" && o.total != null) {
      return `Halo ${o.nama}, total harga untuk pesanan request (${o.kode}) adalah ${rp(o.total)}. Silakan transfer ke ${CFG.rekening} lalu kirim bukti bayar di sini.`;
    }
    return `Halo ${o.nama}, menindaklanjuti pesanan kue Lebaran (${o.kode}) sejumlah ${o.qty} dus.`;
  }

  function render() {
    const q = elCari.value.trim().toLowerCase();

    const belum = data.filter((o) => o.status === "Belum bayar");
    const lunasSiap = data.filter((o) => o.status === "Lunas");
    const paid = data.filter((o) => o.status !== "Belum bayar");

    const dusLunas = paid.reduce((a, o) => a + Number(o.qty || 0), 0);
    const uangMasuk = paid.reduce((a, o) => a + Number(o.total || 0), 0);
    const dusBiasaLunas = paid
      .filter((o) => o.paket === "biasa")
      .reduce((a, o) => a + Number(o.qty || 0), 0);
    const modalBiasa = dusBiasaLunas * Number(CFG.modal || 0);

    const toplesSiap = hitungToples(lunasSiap);
    const toplesTotal = hitungToples(paid);

    elRekap.innerHTML = `
      <div class="angka">
        <div class="stat"><b>${belum.length}</b><span>order belum bayar</span></div>
        <div class="stat"><b>${dusLunas}</b><span>dus lunas &amp; dikirim</span></div>
        <div class="stat"><b>${rp(uangMasuk)}</b><span>uang masuk</span></div>
        <div class="stat"><b>${rp(modalBiasa)}</b><span>estimasi modal (biasa)</span></div>
      </div>
      <div class="card">
        <strong>Toples perlu disiapkan (status Lunas):</strong><br>
        ${esc(isiTeks(toplesSiap)) || "belum ada"}<br><br>
        <strong>Total produksi (Lunas + Dikirim):</strong><br>
        ${esc(isiTeks(toplesTotal)) || "belum ada"}
      </div>
    `;

    const filtered = data.filter((o) => {
      const matchStatus = filterStatus === "Semua" || o.status === filterStatus;
      const hay = `${o.kode} ${o.nama} ${o.hp}`.toLowerCase();
      return matchStatus && hay.includes(q);
    });

    elList.innerHTML = "";
    if (!filtered.length) {
      elList.innerHTML = '<div class="card">Tidak ada order yang cocok dengan filter.</div>';
      return;
    }

    filtered.forEach((o) => {
      const d = document.createElement("div");
      d.className = cardStatusClass(o.status);
      const checked = o.status !== "Belum bayar" ? "checked" : "";
      const waTarget = waHp(o.hp);

      d.innerHTML = `
        <div class="card-head">
          <span class="${badgeClass(o.status)}">${esc(o.status)}</span>
          <span class="waktu">${esc(formatTanggal(o.dibuat))}</span>
        </div>
        <div>${ringkas(o).map(esc).join("<br>")}</div>
        <label class="row">
          <span>Sudah bayar</span>
          <input type="checkbox" class="cb-lunas" ${checked}>
        </label>
        <label class="field">
          Total (Rp)
          <input class="t" type="number" min="0" value="${o.total ?? ""}" placeholder="Isi total harga">
        </label>
        <label class="field">
          Resi J&amp;T
          <input class="r" value="${esc(o.resi || "")}" placeholder="Isi nomor resi jika sudah dikirim">
        </label>
        <div class="catatan-simpan" hidden></div>
        <div class="aksi-baris">
          <button type="button" class="s">Simpan</button>
          <button type="button" class="g btn-sekunder">Gambar order</button>
        </div>
        <div class="aksi-baris">
          <a class="btn btn-sekunder" href="https://wa.me/${encodeURIComponent(waTarget)}?text=${encodeURIComponent(pesanWaOrder(o))}" target="_blank" rel="noopener noreferrer">Chat WA pembeli</a>
        </div>
      `;

      const statusMsg = d.querySelector(".catatan-simpan");
      const btnSimpan = d.querySelector(".s");

      d.querySelector(".g").addEventListener("click", () => gambar(o));

      btnSimpan.addEventListener("click", async () => {
        statusMsg.hidden = true;
        const tVal = d.querySelector(".t").value.trim();
        const resi = d.querySelector(".r").value.trim();
        const lunas = d.querySelector(".cb-lunas").checked;

        if (resi && !lunas) {
          statusMsg.className = "catatan-simpan pesan-error";
          statusMsg.textContent = "Centang 'Sudah bayar' terlebih dahulu sebelum mengisi resi.";
          statusMsg.hidden = false;
          return;
        }

        const total = tVal === "" ? null : Math.trunc(Number(tVal));
        if (total !== null && (Number.isNaN(total) || total < 0)) {
          statusMsg.className = "catatan-simpan pesan-error";
          statusMsg.textContent = "Total harga tidak valid.";
          statusMsg.hidden = false;
          return;
        }

        const u = {
          total,
          resi: resi || null,
          status: !lunas ? "Belum bayar" : resi ? "Dikirim" : "Lunas"
        };

        btnSimpan.disabled = true;
        btnSimpan.textContent = "Menyimpan...";

        const { error } = await db.from("orders").update(u).eq("kode", o.kode);
        if (error) {
          btnSimpan.disabled = false;
          btnSimpan.textContent = "Simpan";
          statusMsg.className = "catatan-simpan pesan-error";
          statusMsg.textContent = `Gagal simpan: ${error.message}`;
          statusMsg.hidden = false;
          return;
        }

        Object.assign(o, u);
        render();
      });

      elList.append(d);
    });
  }

  async function muat(userEmail) {
    tampilError("");
    btnRefresh.disabled = true;
    const r = await db.from("orders").select("*").order("dibuat", { ascending: false });
    btnRefresh.disabled = false;

    if (r.error) {
      tampilError(`Gagal memuat data order: ${r.error.message}`);
      return;
    }

    data = r.data || [];
    formLogin.hidden = true;
    panelAdmin.hidden = false;
    if (userEmail) {
      elInfoAkun.textContent = `Masuk sebagai: ${userEmail}`;
    }
    render();
  }

  elCari.addEventListener("input", render);

  elFilter.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-status]");
    if (!btn) return;
    filterStatus = btn.dataset.status;
    elFilter.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("aktif", b === btn);
    });
    render();
  });

  btnRefresh.addEventListener("click", () => muat());

  btnKeluar.addEventListener("click", async () => {
    if (!db) return;
    await db.auth.signOut();
    data = [];
    elList.innerHTML = "";
    elRekap.innerHTML = "";
    panelAdmin.hidden = true;
    formLogin.hidden = false;
    formLogin.reset();
    tampilError("");
  });

  formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    tampilError("");

    if (!isConfigured() || !db) {
      tampilError("Aplikasi belum dihubungkan ke Supabase. Isi supaUrl dan supaKey di config.js.");
      return;
    }

    btnMasuk.disabled = true;
    btnMasuk.textContent = "Memeriksa...";

    const email = $("email").value.trim();
    const password = $("pw").value;
    const { data: authData, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    btnMasuk.disabled = false;
    btnMasuk.textContent = "Masuk";

    if (error) {
      tampilError("Login gagal. Periksa email dan password owner.");
      return;
    }

    await muat(authData && authData.user ? authData.user.email : email);
  });

  async function init() {
    if (!isConfigured() || !db) return;
    const { data: sessData } = await db.auth.getSession();
    if (sessData && sessData.session) {
      await muat(sessData.session.user ? sessData.session.user.email : "");
    }
  }

  init();
})();
