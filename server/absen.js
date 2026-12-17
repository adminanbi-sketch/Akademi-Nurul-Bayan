// server/absen.js - Absensi dengan jam SERVER, kode presensi berputar, dan pemeriksaan hak akses.
// Hadir hanya tercatat bila: (1) sedang di dalam jendela jam kelas menurut jam server,
// (2) mahasiswa mengirim kode presensi yang sedang ditampilkan dosen (mode "kode"), dan
// (3) identitas diambil dari sesi login, bukan dari kiriman klien.
"use strict";
const crypto = require("crypto");
const { dbFile, secretFile, db: getDb } = require("./store");
const { clock, addDays, HttpError, safeEq, randHex } = require("./util");
const { cleanup } = require("./sync");

const STATUS = ["Hadir", "Izin", "Sakit", "Alpa"];
const STEP_MS = 60e3, MAX_NOSCHED_MS = 3 * 3600e3;
const S = () => secretFile.data;
// Cara absen: "kode" (dosen menampilkan kode), "kirim" (kode dikirim otomatis ke mahasiswa), "klik" (tanpa kode)
const modeOf = (d) => (["klik", "kirim", "otomatis"].includes(d.cfg.absenMode) ? d.cfg.absenMode : "kode");

function parseJadwal(str) {
  const m = /^\s*([A-Za-z]+)\s*,\s*(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})\s*$/.exec(str || "");
  return m ? { hari: m[1], s: +m[2] * 60 + +m[3], e: +m[4] * 60 + +m[5], jam: `${m[2]}:${m[3]}–${m[4]}:${m[5]}` } : null;
}
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");

function windowState(mk, now) {
  const cfg = getDb().cfg, awal = cfg.absenAwal ?? 15, akhir = cfg.absenAkhir ?? 15, j = parseJadwal(mk.jadwal);
  if (!j) return { buka: true, tanpa: true };
  if (j.hari.toLowerCase() !== now.hari.toLowerCase()) return { buka: false, msg: `Kelas ${mk.nama} dijadwalkan hari ${j.hari}, ${j.jam}.` };
  if (now.minutes < j.s - awal) return { buka: false, msg: `Absen dibuka pukul ${hhmm(Math.max(0, j.s - awal))} (${awal} menit sebelum kelas).` };
  if (now.minutes > j.e + akhir) return { buka: false, msg: `Absen sudah ditutup (kelas ${j.jam}).` };
  return { buka: true, tutupMs: now.ms + (j.e + akhir - now.minutes) * 60e3 };
}

// ---------- kode presensi ----------
const codeFor = (secret, step) => {
  const h = crypto.createHmac("sha256", Buffer.from(S().hmac, "hex")).update(secret + ":" + step).digest();
  return String(h.readUInt32BE(0) % 1e6).padStart(6, "0");
};
function sesiAktif(mkId, now) {
  const p = S().presensi[mkId];
  if (!p) return null;
  if (p.exp <= now.ms) { delete S().presensi[mkId]; secretFile.save(); return null; }
  return p;
}
const attempts = new Map();
function checkAttempts(id) { const a = attempts.get(id); if (a && a.until > Date.now()) throw new HttpError(429, "Terlalu banyak kode salah. Tunggu beberapa menit."); }
function noteWrong(id) {
  const a = attempts.get(id) || { n: 0, until: 0 };
  if (a.until && a.until <= Date.now()) { a.n = 0; a.until = 0; }
  a.n++; if (a.n >= 6) a.until = Date.now() + 5 * 60e3; attempts.set(id, a);
}

// ---------- helper ----------
const getMk = (id) => getDb().mk.find((k) => k.id == id);
function mustMk(id) { const k = getMk(id); if (!k) throw new HttpError(404, "Mata kuliah tidak ditemukan."); return k; }
const canManage = (sess, mk) => sess.role === "admin" || (sess.role === "dosen" && mk.dosen_id == sess.me);
function mustManage(sess, mk) { if (!canManage(sess, mk)) throw new HttpError(403, "Anda tidak berwenang atas mata kuliah ini."); }
const mustRole = (sess, ...roles) => { if (!roles.includes(sess.role)) throw new HttpError(403, "Tidak diizinkan untuk peran Anda."); };
const nextAbsenId = (d) => { d.seq = d.seq || {}; d.seq.absen = Math.max(+d.seq.absen || 0, d.absen.reduce((m, a) => Math.max(m, a.id || 0), 0)) + 1; return d.seq.absen; };

function nomorPertemuan(d, mkId, tgl, pilih) {
  if (pilih) return +pilih;
  const rows = d.absen.filter((a) => a.mk == mkId), sama = rows.find((a) => a.d === tgl && a.p);
  return sama ? sama.p : rows.reduce((mx, a) => Math.max(mx, a.p || 0), 0) + 1;
}
function addNotif(d, text, to, now) {
  d.seq = d.seq || {};
  d.seq.notif = Math.max(+d.seq.notif || 0, d.notif.reduce((m, n) => Math.max(m, n.id || 0), 0)) + 1;
  d.notif.unshift({ id: d.seq.notif, t: text, d: now.date, w: now.hhmm, r: 0, to });
}
const cleanLamp = (l) => (l && typeof l === "object" && typeof l.fid === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(l.fid) ? { fid: l.fid, n: String(l.n || "lampiran").slice(0, 200) } : undefined);

// ---------- endpoint ----------
function status(sess) {
  const now = clock(), d = getDb();
  const list = sess.role === "mahasiswa" ? d.mk : d.mk.filter((k) => canManage(sess, k));
  return {
    now: { date: now.date, hhmm: now.hhmm, hari: now.hari, ms: now.ms }, mode: modeOf(d),
    items: list.map((k) => {
      const w = windowState(k, now), p = sesiAktif(k.id, now);
      const it = { mk: k.id, buka: w.buka || !!p, tanpa: !!w.tanpa, msg: w.msg || "", kodeAktif: !!p };
      it.dalamJam = !!w.buka && !w.tanpa;                                   // sedang di dalam jam kelas (menurut jadwal)
      if (sess.role === "mahasiswa") it.sudah = d.absen.some((a) => a.m == sess.me && a.mk == k.id && a.d === now.date);
      if (sess.role === "mahasiswa") it.tepat = p && p.batas ? Math.max(0, Math.round((p.batas - now.ms) / 1000)) : 0;
      else {
        it.diminta = Object.keys((p && p.minta) || {}).length;                // mahasiswa yang sudah menerima kode (mode kirim)
        it.hadirHariIni = d.absen.filter((a) => a.mk == k.id && a.d === now.date && (a.st || "Hadir") === "Hadir").length;
      }
      return it;
    })
  };
}

function hadir(sess, b) {
  mustRole(sess, "mahasiswa");
  const d = getDb(), now = clock(), mk = mustMk(b.mk), w = windowState(mk, now), mode = modeOf(d);
  const dibukaDosen = mode !== "klik" && !!sesiAktif(mk.id, now);   // dosen membuka presensi (mis. kelas pengganti)
  if (!w.buka && !dibukaDosen) return { ok: false, tercatat: false, msg: w.msg };
  if (d.absen.some((a) => a.m == sess.me && a.mk == mk.id && a.d === now.date)) return { ok: true, tercatat: false, msg: "Kehadiran hari ini sudah tercatat." };
  let via, telat = false;
  const auto = mode === "otomatis" ? sesiAktif(mk.id, now) : null;
  if (auto && now.ms <= auto.batas) { via = "Notifikasi"; }   // tepat waktu: tanpa kode
  else   if (mode !== "klik") {
    telat = mode === "otomatis";
    const p = sesiAktif(mk.id, now);
    if (!p) return { ok: false, tercatat: false, msg: mode !== "kode" ? "Dosen belum membuka presensi. Setelah dibuka, tekan Gabung Zoom atau Terima kode." : "Dosen belum membuka presensi. Tunggu hingga kode ditampilkan di kelas." };
    const id = sess.key + "|" + mk.id; checkAttempts(id);
    const kode = String(b.kode || "").replace(/\s+/g, ""), step = Math.floor(now.ms / STEP_MS);
    const rahasia = mode !== "kode" ? p.secret + ":" + sess.me : p.secret;   // mode kirim: kode khusus per mahasiswa
    const ok = (mode === "otomatis" ? [step, step - 1, 0] : [step, step - 1]).some((s) => safeEq(codeFor(rahasia, s), kode));
    if (!ok) { noteWrong(id); return { ok: false, tercatat: false, msg: "Kode presensi salah atau sudah kedaluwarsa." }; }
    attempts.delete(id); via = "Kode";
  } else {
    via = ["Zoom", "YouTube", "Auto-Join"].includes(b.via) ? b.via : "Klik";
  }
  d.absen.push({ id: nextAbsenId(d), m: sess.me, mk: mk.id, d: now.date, w: now.hhmm, via, st: "Hadir", p: nomorPertemuan(d, mk.id, now.date), v: 1, ...(telat ? { telat: 1 } : {}) });
  dbFile.save();
  return { ok: true, tercatat: true, msg: "Kehadiran tercatat pukul " + now.hhmm + "." };
}

function buka(sess, b) {
  mustRole(sess, "admin", "dosen");
  const now = clock(), mk = mustMk(b.mk); mustManage(sess, mk);
  const w = windowState(mk, now);
  let p = sesiAktif(mk.id, now);
  if (!p) {
    // Di dalam jam kelas: tutup otomatis saat jendela absen berakhir.
    // Di luar jam kelas (kelas pengganti / jadwal bergeser): tetap boleh dibuka, tutup otomatis 3 jam.
    p = { secret: randHex(16), open: now.ms, by: sess.key, exp: w.buka && !w.tanpa ? w.tutupMs : now.ms + MAX_NOSCHED_MS };
    S().presensi[mk.id] = p;
    const d = getDb();
    if (modeOf(d) === "otomatis") {
      const menit = d.cfg.absenBatas ?? 15;
      p.batas = now.ms + menit * 60e3;
      d.mhs.forEach((m) => { const k = codeFor(p.secret + ":" + m.id, 0); addNotif(d, `Presensi ${mk.nama} dibuka. Gabung Zoom dalam ${menit} menit agar hadir tanpa kode. Jika terlambat, masukkan kode ${k}.`, m.id, now); Object.assign(d.notif[0], { abs: mk.id, kode: k }); });
      dbFile.save();
    }
    secretFile.save();
  }
  return kode(sess, { mk: mk.id });
}
function tutup(sess, b) {
  mustRole(sess, "admin", "dosen");
  const mk = mustMk(b.mk); mustManage(sess, mk);
  delete S().presensi[mk.id]; secretFile.save();
  return { ok: true };
}
function kode(sess, q) {
  mustRole(sess, "admin", "dosen");
  const now = clock(), mk = mustMk(q.mk); mustManage(sess, mk);
  const p = sesiAktif(mk.id, now);
  if (!p) return { aktif: false };
  if (modeOf(getDb()) !== "kode") return { aktif: true, kirim: true, diminta: Object.keys(p.minta || {}).length, tutupDalam: Math.round((p.exp - now.ms) / 1000) };
  const step = Math.floor(now.ms / STEP_MS);
  return { aktif: true, kode: codeFor(p.secret, step), sisa: Math.ceil((STEP_MS - (now.ms % STEP_MS)) / 1000), tutupDalam: Math.round((p.exp - now.ms) / 1000) };
}

// Mode "kirim": mahasiswa menekan Gabung Zoom / Terima kode -> server mengirim kode miliknya sendiri.
// Hanya berlaku saat dosen sudah membuka presensi. Kode berlaku sekitar 1-2 menit dan tidak bisa dipakai akun lain.
const askAt = new Map();
function minta(sess, b) {
  mustRole(sess, "mahasiswa");
  const d = getDb(), now = clock(), mk = mustMk(b.mk);
  if (!["kirim", "otomatis"].includes(modeOf(d))) throw new HttpError(409, "Pengiriman kode otomatis tidak aktif. Minta admin mengaktifkannya di Pengaturan.");
  if (d.absen.some((a) => a.m == sess.me && a.mk == mk.id && a.d === now.date)) return { ok: true, sudah: true, msg: "Kehadiran hari ini sudah tercatat." };
  const p = sesiAktif(mk.id, now);
  if (!p) return { ok: false, msg: "Dosen belum membuka presensi. Setelah kelas dimulai dan presensi dibuka, tekan Gabung Zoom lagi." };
  const key = sess.key + "|" + mk.id, last = askAt.get(key) || 0;
  if (Date.now() - last < 2000) throw new HttpError(429, "Tunggu sebentar sebelum meminta kode lagi.");
  askAt.set(key, Date.now());
  p.minta = p.minta || {};
  if (!p.minta[sess.me]) { p.minta[sess.me] = now.ms; secretFile.save(); }
  const step = Math.floor(now.ms / STEP_MS);
  return { ok: true, kode: codeFor(p.secret + ":" + sess.me, step), sisa: Math.ceil((STEP_MS - (now.ms % STEP_MS)) / 1000), msg: "Kode presensi dikirim untuk akun Anda." };
}

function manual(sess, b) {
  mustRole(sess, "admin", "dosen");
  const d = getDb(), now = clock(), mk = mustMk(b.mk); mustManage(sess, mk);
  const mhs = d.mhs.find((m) => m.id == b.m); if (!mhs) throw new HttpError(404, "Mahasiswa tidak ditemukan.");
  const tgl = /^\d{4}-\d{2}-\d{2}$/.test(b.d || "") ? b.d : now.date;
  if (tgl > now.date) throw new HttpError(400, "Tanggal tidak boleh di masa depan (jam server: " + now.date + ").");
  const st = STATUS.includes(b.st) ? b.st : "Hadir", alasan = String(b.alasan || "").trim().slice(0, 500);
  if ((st === "Izin" || st === "Sakit") && !alasan) throw new HttpError(400, "Isi keterangan untuk status " + st + ".");
  const p = b.p ? Math.max(1, Math.min(60, +b.p || 0)) || undefined : undefined, lamp = cleanLamp(b.lamp);
  const ada = d.absen.find((a) => a.m == mhs.id && a.mk == mk.id && a.d === tgl);
  if (ada) {
    Object.assign(ada, { st, via: "Manual", v: 1, w: ada.w || now.hhmm });
    if (p) ada.p = p; ada.alasan = alasan || undefined; if (lamp) ada.lamp = lamp;
  } else {
    const r = { id: nextAbsenId(d), m: mhs.id, mk: mk.id, d: tgl, w: now.hhmm, via: "Manual", st, p: nomorPertemuan(d, mk.id, tgl, p), v: 1 };
    if (alasan) r.alasan = alasan; if (lamp) r.lamp = lamp; d.absen.push(r);
  }
  dbFile.save();
  return { ok: true, msg: ada ? "Status kehadiran diperbarui." : "Kehadiran disimpan." };
}

function ajukan(sess, b) {
  mustRole(sess, "mahasiswa");
  const d = getDb(), now = clock(), mk = mustMk(b.mk);
  if (!["Izin", "Sakit"].includes(b.st)) throw new HttpError(400, "Jenis pengajuan harus Izin atau Sakit.");
  const tgl = /^\d{4}-\d{2}-\d{2}$/.test(b.d || "") ? b.d : now.date;
  if (tgl > now.date) throw new HttpError(400, "Tanggal tidak boleh di masa depan.");
  if (tgl < addDays(now.date, -60)) throw new HttpError(400, "Pengajuan maksimal 60 hari ke belakang.");
  const alasan = String(b.alasan || "").trim().slice(0, 500); if (!alasan) throw new HttpError(400, "Isi keterangan.");
  if (d.absen.some((a) => a.m == sess.me && a.mk == mk.id && a.d === tgl)) throw new HttpError(409, "Pada tanggal itu sudah ada catatan kehadiran.");
  const r = { id: nextAbsenId(d), m: sess.me, mk: mk.id, d: tgl, w: now.hhmm, via: "Pengajuan", st: b.st, p: nomorPertemuan(d, mk.id, tgl), v: 0, alasan };
  const lamp = cleanLamp(b.lamp); if (lamp) r.lamp = lamp;
  d.absen.push(r);
  const nama = (d.mhs.find((m) => m.id == sess.me) || {}).nama || "Mahasiswa";
  addNotif(d, `${nama} mengajukan ${b.st.toLowerCase()} di ${mk.nama} (${tgl}).`, "staff", now);
  dbFile.save();
  return { ok: true, msg: "Pengajuan terkirim. Menunggu verifikasi dosen." };
}

function verifikasi(sess, b) {
  mustRole(sess, "admin", "dosen");
  const d = getDb(), now = clock(), i = d.absen.findIndex((a) => a.id == b.id);
  if (i < 0) throw new HttpError(404, "Catatan tidak ditemukan.");
  const a = d.absen[i], mk = getMk(a.mk); if (!mk) throw new HttpError(404, "Mata kuliah tidak ditemukan."); mustManage(sess, mk);
  if (b.aksi === "setuju") { a.v = 1; addNotif(d, `Pengajuan ${a.st.toLowerCase()} Anda untuk ${mk.nama} (${a.d}) disetujui.`, a.m, now); }
  else if (b.aksi === "tolak") { d.absen.splice(i, 1); addNotif(d, `Pengajuan ${a.st.toLowerCase()} Anda untuk ${mk.nama} (${a.d}) ditolak. Hubungi dosen.`, a.m, now); }
  else throw new HttpError(400, "Aksi tidak dikenal.");
  dbFile.save();
  return { ok: true };
}

function hapus(sess, b) {
  mustRole(sess, "admin", "dosen");
  const d = getDb(), i = d.absen.findIndex((a) => a.id == b.id);
  if (i < 0) throw new HttpError(404, "Catatan tidak ditemukan.");
  const mk = getMk(d.absen[i].mk); if (!mk) throw new HttpError(404, "Mata kuliah tidak ditemukan."); mustManage(sess, mk);
  d.absen.splice(i, 1); dbFile.save();
  return { ok: true };
}

// beri id & kolom wajib pada catatan absensi dari cadangan lama
function normalize(d) {
  d.seq = d.seq || {};
  let n = Math.max(+d.seq.absen || 0, d.absen.reduce((m, a) => Math.max(m, +a.id || 0), 0));
  d.absen.forEach((a) => { if (!a.id) a.id = ++n; if (a.v === undefined) a.v = 1; if (!a.st) a.st = "Hadir"; });
  d.seq.absen = n;
}

module.exports = { status, hadir, minta, buka, tutup, kode, manual, ajukan, verifikasi, hapus, normalize, parseJadwal, windowState };
