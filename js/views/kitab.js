// js/views/kitab.js - Kartu kumpulan hadis & matan. Isi diketik/ditempel dosen atau admin (db.matan).
window.SiAkad = window.SiAkad || {};

(function(App) {
  const E = (s) => App.escapeHtml(s);
  const DASAR = ["Umdatul Ahkam", "Bulughul Maram", "Riyadhus Shalihin", "Matan Al-Ajurrumiyah", "Tuhfatul Athfal", "Matan Al-Jazariyah", "Al-Aqidah Al-Wasithiyah"];
  let buka = "";
  const rows = () => App.db.matan || (App.db.matan = []);
  const staf = () => App.S.role !== "mahasiswa";
  const semua = () => [...new Set(DASAR.concat(rows().map((r) => r.kitab)))];
  const kartu = (judul, ket, aksi) => `<button class="card" style="text-align:left;cursor:pointer;margin:0;font:inherit;color:inherit" onclick="${aksi}"><b>${E(judul)}</b><br><small style="color:var(--mu)">${ket}</small></button>`;

  function renderKitab() {
    if (buka) return isi();
    return `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px">
      ${kartu("Hadits Arba'in", "Arab dan terjemah", "go('arb')")}
      ${kartu("Kamus Mufradat", "Kosakata Arab", "go('kms')")}
      ${semua().map((k, i) => kartu(k, rows().filter((r) => r.kitab === k).length + " isi", `bukaKitab(${i})`)).join("")}
    </div>${staf() ? form("") : ""}`;
  }
  const form = (kitab) => `<div class="card" style="margin-top:12px"><div class="card-title">Tambah isi</div>
    <input id="kt-nama" placeholder="Nama kitab" value="${E(kitab)}" style="width:100%;margin-bottom:8px">
    <input id="kt-judul" placeholder="Judul / nomor / bab" style="width:100%;margin-bottom:8px">
    <textarea id="kt-arab" dir="rtl" rows="4" placeholder="Teks Arab" style="width:100%;margin-bottom:8px"></textarea>
    <textarea id="kt-arti" rows="3" placeholder="Terjemah / penjelasan (opsional)" style="width:100%;margin-bottom:8px"></textarea>
    <button class="btn" onclick="simpanMatan()">Simpan</button></div>`;
  function isi() {
    const list = rows().filter((r) => r.kitab === buka);
    return `<button class="btn g" onclick="bukaKitab(-1)">← Semua kitab</button><h3>${E(buka)}</h3>
      ${list.map((r) => `<div class="card"><b>${E(r.judul)}</b>
        <p dir="rtl" lang="ar" style="white-space:pre-wrap;font-size:1.4em;line-height:2">${E(r.arab)}</p>
        <p style="white-space:pre-wrap">${E(r.arti || "")}</p>
        ${staf() ? `<button class="btn g s" onclick="hapusMatan(${+r.id})">Hapus</button>` : ""}</div>`).join("") || `<div class="card">Belum ada isi.</div>`}
      ${staf() ? form(buka) : ""}`;
  }
  function bukaKitab(i) { buka = i < 0 ? "" : semua()[i]; App.renderApp(); }
  function simpanMatan() {
    const v = (id) => document.getElementById(id).value.trim();
    const x = { kitab: v("kt-nama"), judul: v("kt-judul"), arab: v("kt-arab"), arti: v("kt-arti") };
    if (!x.kitab || !x.judul || !x.arab) return alert("Isi nama kitab, judul, dan teks Arab.");
    rows().push(Object.assign({ id: App.nextId(rows()) }, x));
    App.saveData(); App.renderApp();
  }
  function hapusMatan(id) {
    if (!confirm("Hapus isi ini?")) return;
    App.db.matan = rows().filter((r) => r.id != id); App.saveData(); App.renderApp();
  }
  Object.assign(App, { renderKitab, bukaKitab, simpanMatan, hapusMatan });
})(window.SiAkad);
