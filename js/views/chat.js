// js/views/chat.js - Chat internal: kelas per MK, DM dosen<->mahasiswa, DM admin<->user.
window.SiAkad = window.SiAkad || {};

(function (App) {
  const E = (s) => App.escapeHtml(s);
  const list = () => (App.db.chat = App.db.chat || []);
  const namaSaya = () => {
    if (App.S.role === "admin") return "Admin";
    if (App.S.role === "dosen") { const d = (App.db.dosen || []).find((x) => x.id == App.S.me); return d ? d.nama : "Dosen"; }
    const m = App.getMhs ? App.getMhs(App.S.me) : null; return m ? m.nama : "Mahasiswa";
  };
  const isAdmin = () => App.S.role === "admin";

  function canSee(ch) {
    if (isAdmin()) return true;
    const r = String(ch.ruang || ""), me = App.S.me;
    if (r.startsWith("mk:")) return (App.db.mk || []).some((k) => k.id == +r.slice(3));
    if (r.startsWith("dm:")) { const p = r.split(":"); return String(me) === p[1] || String(me) === p[2]; }
    if (r.startsWith("admin:mhs:")) return App.S.role === "mahasiswa" && String(me) === r.split(":")[2];
    if (r.startsWith("admin:dosen:")) return App.S.role === "dosen" && String(me) === r.split(":")[2];
    if (r === "admin:umum") return App.S.role !== "mahasiswa";
    return false;
  }

  function ruangList() {
    const out = [];
    const me = App.S.me, role = App.S.role;
    const mks = App.db.mk || [], mhss = App.db.mhs || [], dsns = App.db.dosen || [];

    if (role === "admin") {
      mks.forEach((k) => out.push({ id: "mk:" + k.id, label: "Kelas " + k.nama, sub: App.dosenNama ? App.dosenNama(k) : "" }));
      mhss.forEach((m) => out.push({ id: "admin:mhs:" + m.id, label: "DM " + m.nama, sub: m.nim || "" }));
      dsns.forEach((d) => out.push({ id: "admin:dosen:" + d.id, label: "DM " + d.nama, sub: "Dosen" }));
      out.push({ id: "admin:umum", label: "Pengumuman internal", sub: "Semua staf" });
    } else if (role === "dosen") {
      const mkSaya = App.mkSaya ? App.mkSaya() : mks.filter((k) => k.dosen_id == me);
      mkSaya.forEach((k) => out.push({ id: "mk:" + k.id, label: "Kelas " + k.nama, sub: App.dosenNama ? App.dosenNama(k) : "" }));
      const seen = new Set();
      list().forEach((ch) => {
        if (ch.ruang.startsWith("dm:") && ch.ruang.includes(":" + me)) {
          const p = ch.ruang.split(":");
          const other = p[1] == me ? p[2] : p[1];
          if (seen.has(other)) return; seen.add(other);
          const m = mhss.find((x) => x.id == other) || {};
          out.push({ id: "dm:" + Math.min(me, +other) + ":" + Math.max(me, +other), label: "DM " + (m.nama || ("Mahasiswa #" + other)), sub: m.nim || "" });
        }
      });
      out.push({ id: "admin:dosen:" + me, label: "DM Admin", sub: "Admin Akademik" });
    } else {
      mks.forEach((k) => out.push({ id: "mk:" + k.id, label: "Kelas " + k.nama, sub: App.dosenNama ? App.dosenNama(k) : "" }));
      const seen = new Set();
      list().forEach((ch) => {
        if (ch.ruang.startsWith("dm:") && ch.ruang.includes(":" + me)) {
          const p = ch.ruang.split(":");
          const other = p[1] == me ? p[2] : p[1];
          if (seen.has(other)) return; seen.add(other);
          const d = dsns.find((x) => x.id == other) || {};
          out.push({ id: "dm:" + Math.min(me, +other) + ":" + Math.max(me, +other), label: "DM " + (d.nama || ("Dosen #" + other)), sub: "Dosen" });
        }
      });
      out.push({ id: "admin:mhs:" + me, label: "DM Admin", sub: "Admin Akademik" });
    }

    const unread = {};
    list().forEach((ch) => {
      if (canSee(ch) && !(ch.baca && ch.baca[App.userKey()])) {
        unread[ch.ruang] = (unread[ch.ruang] || 0) + 1;
      }
    });
    return out.map((r) => Object.assign(r, { unread: r.id === (App.S.chat || {}).ruang ? 0 : (unread[r.id] || 0) }));
  }

  function renderChat() {
    const st = (App.S.chat = App.S.chat || { ruang: null });
    const ruangs = ruangList();
    const aktif = st.ruang && ruangs.find((r) => r.id === st.ruang) ? st.ruang : (ruangs[0] ? ruangs[0].id : null);
    st.ruang = aktif;

    if (!aktif) return `<div class="empty">Belum ada ruang chat.</div>`;

    // Tandai chat di ruang aktif sebagai dibaca, lalu SIMPAN ke server
    let adaPerubahan = false;
    list().forEach((ch) => {
      if (ch.ruang === aktif) {
        ch.baca = ch.baca || {};
        if (!ch.baca[App.userKey()]) { ch.baca[App.userKey()] = 1; adaPerubahan = true; }
      }
    });
    if (adaPerubahan && App.saveData) App.saveData();

    const pesan = list().filter((ch) => ch.ruang === aktif).sort((a, b) => (+a.id) - (+b.id));
    const aktifObj = ruangs.find((r) => r.id === aktif) || {};

    const html = `
      <div class="chat-wrap">
        <div class="chat-rooms">
          <div class="chat-rooms-title">Ruang (${ruangs.length})</div>
          ${ruangs.map((r) => `
            <button class="chat-room ${r.id === aktif ? "on" : ""}" onclick="chatPilih('${r.id}')">
              <span class="chat-room-lbl">${E(r.label)}</span>
              ${r.sub ? `<small class="chat-room-sub">${E(r.sub)}</small>` : ""}
              ${r.unread ? `<span class="chat-room-badge">${r.unread}</span>` : ""}
            </button>`).join("")}
        </div>
        <div class="chat-panel">
          <div class="chat-panel-head">${E(aktifObj.label || aktif)}</div>
          <div id="chat-pesan" class="chat-pesan">
            ${pesan.length ? pesan.map((ch) => {
              const saya = ch.dari === App.userKey();
              const bolehHapus = saya || isAdmin();
              return `<div class="chat-row ${saya ? "me" : "them"}">
                <div class="chat-bubble ${saya ? "me" : "them"}">
                  ${!saya ? `<div class="chat-from">${E(ch.nama || ch.role)}</div>` : ""}
                  <div class="chat-isi">${E(ch.isi)}</div>
                  <div class="chat-meta">${E(ch.d || "")} ${E(ch.w || "")}${bolehHapus ? ` <button class="chat-del" onclick="hapusChat(${+ch.id})" title="Hapus pesan">🗑️</button>` : ""}</div>
                </div>
              </div>`;
            }).join("") : `<div class="empty-s">Belum ada pesan. Mulai percakapan.</div>`}
          </div>
          <div class="chat-compose">
            <input id="chat-in" placeholder="Tulis pesan..." onkeydown="if(event.key==='Enter')chatKirim()">
            <button class="btn" onclick="chatKirim()">Kirim</button>
          </div>
        </div>
      </div>`;
    setTimeout(() => { const box = document.getElementById("chat-pesan"); if (box) box.scrollTop = box.scrollHeight; }, 50);
    return html;
  }

  function chatPilih(id) { App.S.chat = Object.assign({}, App.S.chat, { ruang: id }); App.renderApp(); }

  function hapusChat(id) {
    const ch = list().find((x) => x.id == id); if (!ch) return;
    if (!(ch.dari === App.userKey() || isAdmin())) return;
    if (!confirm("Hapus pesan ini?")) return;
    App.db.chat = list().filter((x) => x.id != id);
    App.saveData();
    App.renderApp();
  }

  function chatKirim() {
    const el = document.getElementById("chat-in");
    if (!el) return;
    const isi = el.value.trim();
    if (!isi) return;
    const ruang = (App.S.chat || {}).ruang;
    if (!ruang) return;
    const pesan = {
      id: App.nextId(list()),
      ruang, dari: App.userKey(), role: App.S.role,
      nama: namaSaya(), isi,
      d: App.today(), w: App.timeNow(), baca: {}
    };
    list().push(pesan);
    App.saveData();

    if (App.addNotification) {
      if (ruang.startsWith("dm:")) {
        const p = ruang.split(":");
        const other = String(p[1]) === String(App.S.me) ? p[2] : p[1];
        if (App.S.role === "mahasiswa") App.addNotification(`💬 Pesan baru dari ${namaSaya()}.`, "staff");
        else App.addNotification(`💬 Pesan baru dari ${namaSaya()}.`, other);
      } else if (ruang.startsWith("mk:")) {
        const mkId = +ruang.slice(3);
        const mk = (App.db.mk || []).find((k) => k.id == mkId);
        if (App.S.role === "mahasiswa") App.addNotification(`💬 Pesan baru di kelas ${mk ? mk.nama : ""} dari ${namaSaya()}.`, "staff");
        else App.addNotification(`💬 Pesan baru di kelas ${mk ? mk.nama : ""}.`, "all");
      } else if (ruang.startsWith("admin:")) {
        if (App.S.role === "admin") {
          const parts = ruang.split(":");
          const target = parts[1] === "mhs" || parts[1] === "dosen" ? parts[2] : null;
          if (target) App.addNotification(`💬 Pesan baru dari Admin.`, target);
        } else {
          App.addNotification(`💬 Pesan baru dari ${namaSaya()}.`, "staff");
        }
      }
    }
    el.value = "";
    App.renderApp();
  }

  function chatUnread() {
    const k = App.userKey();
    const aktif = (App.S.chat || {}).ruang;
    return list().filter((ch) => canSee(ch) && ch.ruang !== aktif && !(ch.baca && ch.baca[k])).length;
  }

  Object.assign(App, { renderChat, chatPilih, chatKirim, hapusChat, chatUnread });
})(window.SiAkad);
