// js/views/notifikasi.js - Notifikasi bertarget (per peran / per mahasiswa), status baca per pengguna
window.SiAkad = window.SiAkad || {};

(function(App) {
  function renderNotifikasi() {
    const list = App.db.notif.filter(App.notifVisible).slice(0, 100);
    return `
      <div class="card" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <button class="btn g" onclick="markAllNotificationsRead()">Tandai semua dibaca</button>
        ${list.length ? `<button class="btn d" onclick="hapusSemuaNotif()">Hapus semua</button>` : ""}
      </div>
      ${list.length ? list.map((n) => {
        const unread = App.notifUnread(n);
        return `
        <div class="nt" role="button" tabindex="0" onclick="bukaNotif(${+n.id})" onkeydown="if(event.key==='Enter')bukaNotif(${+n.id})" style="cursor:pointer;${unread ? "" : "opacity:0.6"}">
          <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
            <div style="flex:1;min-width:0">${App.escapeHtml(n.t)}</div>
            <button class="btn d s" title="Hapus notifikasi" onclick="event.stopPropagation();hapusNotif(${+n.id})">🗑️</button>
          </div>
          ${n.abs && App.S.role === "mahasiswa" && n.d === App.today() && App.presensiAktif && App.presensiAktif(n.abs) ? `<button class="btn s" onclick="event.stopPropagation();openZoom(${+n.abs})">Gabung Zoom</button>` : ""}
          <small style="color:var(--mu)">${n.d}${n.w ? " " + n.w : ""}${unread ? " • belum dibaca" : " • sudah dibaca"}</small>
        </div>`;
      }).join("") : `<div class="card" style="text-align:center;color:var(--mu);padding:40px">Tidak ada notifikasi.</div>`}
    `;
  }

  const TUJUAN = [[/berkas/i, "fil"], [/Pengumuman/, "inf"], [/Materi baru/, "materi"], [/kuis/i, "kz"], [/Setoran/, "set"], [/UTS|Nilai/, "uts"], [/Pembayaran/, "byr"], [/presensi|mengajukan|Pengajuan|Kelas /i, "abs"], [/Pesan baru|Chat/i, "chat"]];

  function folderTerbaru() {
    let pilih = "umum", tgl = "";
    [["umum", App.db.umum], ...App.db.mk.map((k) => [String(k.id), k.files])].forEach(([s, arr]) => (arr || []).forEach((f) => { if (String(f.d || "") > tgl) { tgl = String(f.d); pilih = s; } }));
    return pilih;
  }

  function bukaNotif(id) {
    const n = App.db.notif.find((x) => x.id == id); if (!n) return;
    n.rb = n.rb || {};
    n.rb[App.userKey()] = 1;
    App.saveData();
    let v = n.kode && App.S.role === "mahasiswa" ? "psn" : (TUJUAN.find(([r]) => r.test(n.t)) || [])[1];
    if (!v) { App.renderApp(); return; }
    if (v === "fil") App.S.fscope = folderTerbaru();
    App.go(v);
  }

  function markAllNotificationsRead() {
    App.db.notif.filter(App.notifVisible).forEach((n) => {
      n.rb = n.rb || {};
      n.rb[App.userKey()] = 1;
    });
    App.saveData(); App.renderApp();
  }

  function hapusNotif(id) {
    const n = App.db.notif.find((x) => x.id == id); if (!n) return;
    App.db.notif = App.db.notif.filter((x) => x.id != id);
    App.saveData(); App.renderApp();
  }

  function hapusSemuaNotif() {
    if (!confirm("Hapus semua notifikasi yang terlihat oleh Anda?")) return;
    const terlihat = new Set(App.db.notif.filter(App.notifVisible).map((x) => x.id));
    App.db.notif = App.db.notif.filter((x) => !terlihat.has(x.id));
    App.saveData(); App.renderApp();
  }

  Object.assign(App, { bukaNotif, renderNotifikasi, markAllNotificationsRead, hapusNotif, hapusSemuaNotif });
})(window.SiAkad);
