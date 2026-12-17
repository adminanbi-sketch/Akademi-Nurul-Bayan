// js/views/rekap.js - Pesan kode presensi, serta rapor & absen per mahasiswa di menu Berkas
window.SiAkad = window.SiAkad || {};

(function(App) {
  const E = (s) => App.escapeHtml(s);

  function renderPesan() {
    const list = App.db.notif.filter((n) => n.kode && n.to == App.S.me);
    return list.map((n) => `<div class="card"><small style="color:var(--mu)">${E(App.getMk(n.abs).nama)} · ${n.d} ${n.w || ""}</small>
      <p>${E(n.t)}</p>${n.d === App.today() && App.presensiAktif(n.abs) ? `<button class="btn s" onclick="openZoom(${+n.abs})">Gabung Zoom</button>` : `<small style="color:var(--mu)">Presensi sudah berakhir atau Anda sudah hadir.</small>`}</div>`).join("")
      || `<div class="card">Belum ada pesan kode presensi.</div>`;
  }

  // Disusun langsung dari data terbaru saat diunduh, jadi selalu mutakhir
  const mkList = () => (App.S.role === "dosen" ? App.mkSaya() : App.db.mk);
  function unduhRekap(id) {
    const m = App.getMhs(id), v = (x) => (x === null ? "-" : x);
    const sel = (a) => a.map((x) => { let t = String(x); if (/^[=+@]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }).join(",");
    const out = [["Nama", m.nama], ["NIM", m.nim], [], ["Mata kuliah", ...App.JENIS_NILAI.map((j) => j[1]), "Nilai akhir", "Hadir", "Izin", "Sakit", "Alpa"]];
    mkList().forEach((k) => {
      const n = (st) => App.db.absen.filter((a) => a.m == id && a.mk == k.id && (a.st || "Hadir") === st).length;
      out.push([k.nama, ...App.JENIS_NILAI.map((j) => v(App.nilaiKomp(id, k.id, j[0]))), v(App.nilaiAkhir(id, k.id)), n("Hadir"), n("Izin"), n("Sakit"), n("Alpa")]);
    });
    out.push([], ["Tanggal", "Jam", "Mata kuliah", "Status", "Terlambat"]);
    const ids = mkList().map((k) => k.id);
    App.db.absen.filter((a) => a.m == id && ids.includes(a.mk)).forEach((a) => out.push([a.d, a.w || "", App.getMk(a.mk).nama, a.st || "Hadir", a.telat ? "Ya" : ""]));
    App.saveBlobAs(new Blob(["\ufeff" + out.map(sel).join("\r\n")], { type: "text/csv" }), `Rapor-Absen-${m.nim}-${String(m.nama).replace(/[^\w]+/g, "_")}.csv`);
  }

  const asli = App.renderBerkas;
  App.renderBerkas = () => {
    const list = App.S.role === "mahasiswa" ? [App.getMhs(App.S.me)] : App.db.mhs;
    return `<div class="card"><div class="card-title">Rapor, nilai &amp; absen per mahasiswa</div>
      ${list.map((m) => `<div class="lrow"><div class="grow"><b>${E(m.nama)}</b><small>${E(m.nim)}</small></div><button class="btn g s" onclick="unduhRekap(${+m.id})">Unduh</button></div>`).join("")}</div>` + asli();
  };
  Object.assign(App, { renderPesan, unduhRekap });
})(window.SiAkad);
