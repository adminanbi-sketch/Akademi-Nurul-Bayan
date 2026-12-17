// js/views/notifikasi.js - Notifikasi bertarget (per peran / per mahasiswa), status baca per pengguna
window.SiAkad = window.SiAkad || {};

(function(App) {
  function renderNotifikasi() {
    const list = App.db.notif.filter(App.notifVisible).slice(0, 100);
    return `
      <div class="card"><button class="btn g" onclick="markAllNotificationsRead()">Tandai semua dibaca</button></div>
      ${list.length ? list.map((n) => `
        <div class="nt" role="button" tabindex="0" onclick="bukaNotif(${+n.id})" onkeydown="if(event.key==='Enter')bukaNotif(${+n.id})" style="cursor:pointer;${App.notifUnread(n) ? "" : "opacity:0.6"}">
          ${App.escapeHtml(n.t)}<br>
          ${n.abs && App.S.role === "mahasiswa" && n.d === App.today() && App.presensiAktif && App.presensiAktif(n.abs) ? `<button class="btn s" onclick="event.stopPropagation();openZoom(${+n.abs})">Gabung Zoom</button><br>` : ""}
          <small style="color:var(--mu)">${n.d}${n.w ? " " + n.w : ""}</small>
        </div>`).join("") : `<div class="card" style="text-align:center;color:var(--mu);padding:40px">Tidak ada notifikasi.</div>`}
    `;
  }
  // Klik notifikasi: tandai dibaca lalu buka menu yang sesuai
  const TUJUAN = [[/berkas/i, "fil"], [/Pengumuman/, "inf"], [/Materi baru/, "materi"], [/kuis/i, "kz"], [/Setoran/, "set"], [/UTS|Nilai/, "uts"], [/Pembayaran/, "byr"], [/presensi|mengajukan|Pengajuan|Kelas /i, "abs"]];
  function folderTerbaru() {
    let pilih = "umum", tgl = "";
    [["umum", App.db.umum], ...App.db.mk.map((k) => [String(k.id), k.files])].forEach(([s, arr]) => (arr || []).forEach((f) => { if (String(f.d || "") > tgl) { tgl = String(f.d); pilih = s; } }));
    return pilih;
  }
  function bukaNotif(id) {
    const n = App.db.notif.find((x) => x.id == id); if (!n) return;
    n.rb = n.rb || {}; n.rb[App.S.role + ":" + App.S.me] = 1; App.saveData();
    let v = n.kode && App.S.role === "mahasiswa" ? "psn" : (TUJUAN.find(([r]) => r.test(n.t)) || [])[1];
    if (!v) return App.renderApp();
    if (v === "fil") App.S.fscope = folderTerbaru();
    App.go(v);
  }
  function markAllNotificationsRead() { App.markAllRead(); App.renderApp(); }
  Object.assign(App, { bukaNotif, renderNotifikasi, markAllNotificationsRead });
})(window.SiAkad);
