// Internasionalisasi antarmuka ANBI: terjemahan teks (id → en/ar), dukungan RTL, ukuran teks.
// Kamus Arab lengkap ada di i18n-ar.js. Teks sumber selalu bahasa Indonesia; mesin ini menerjemahkan
// simpul teks, atribut (placeholder/title/aria-label), dialog alert/confirm/prompt, dan konten yang muncul belakangan.
window.SiAkad = window.SiAkad || {};
(function (App) {
  const EN = {
      "Dashboard":"Dashboard", "Pengumuman":"Announcements", "Mahasiswa":"Students", "Dosen":"Lecturers", "ID Card":"ID Card", "Mata Kuliah":"Courses", "Materi Kuliah":"Course Materials", "Absensi":"Attendance", "Kuis & Soal":"Quizzes & Questions", "UTS / Evaluasi":"Midterm / Assessment", "Setoran Tilawah":"Qur'an Recitation", "Latihan Baca":"Reading Practice", "Kamus Mufradat":"Vocabulary Dictionary", "Berkas":"Files", "Laporan":"Reports", "Notifikasi":"Notifications", "Pengaturan":"Settings", "Utama":"Main", "Data akademik":"Academic Data", "Perkuliahan":"Lectures", "Pembelajaran":"Learning", "Sistem":"System", "Menu":"Menu", "Perkecil menu":"Collapse menu", "Keluar":"Sign out", "Cari":"Search", "Cari materi...":"Search materials...", "Cari mata kuliah...":"Search courses...", "Preferensi tampilan & bahasa":"Appearance & language preferences", "Pengaturan ini tersimpan pada perangkat dan akun yang sedang digunakan.":"These preferences are saved on this device for the current account.", "Tema tampilan":"Appearance theme", "Ikuti sistem":"System default", "Terang":"Light", "Gelap":"Dark", "Ukuran teks":"Text size", "Kecil":"Small", "Normal":"Normal", "Besar":"Large", "Sangat besar":"Extra large", "Bahasa antarmuka":"Interface language", "Bahasa Indonesia":"Indonesian", "Aksesibilitas":"Accessibility", "Kurangi animasi":"Reduce motion", "Akun & keamanan":"Account & security", "Mode demo masih aktif.":"Demo mode is still active.", "Manajemen akun pengguna":"User account management", "Identitas & Aturan Akademik":"Institution & Academic Rules", "Nama Lembaga / Kampus":"Institution / Campus Name", "Tahun akademik / semester aktif":"Academic year / active semester", "Jumlah pertemuan per MK":"Sessions per course", "Minimal kehadiran (%)":"Minimum attendance (%)", "Bobot nilai akhir (total harus 100%)":"Final grade weights (total must be 100%)", "Simpan Pengaturan Akademik":"Save Academic Settings", "Backup & Pemulihan Data":"Data Backup & Restore", "Unduh backup (JSON)":"Download backup (JSON)", "Reset Semua Data":"Reset All Data", "Pilih mata kuliah":"Select a course", "Jadwal belum diatur":"Schedule not set", "Tambah materi":"Add material", "Simpan materi":"Save material", "Batal":"Cancel", "Pertemuan":"Session", "Berkas umum":"General files", "Kosong":"Empty", "materi":"materials", "Unduh":"Download", "Buka":"Open", "Tampilkan pertemuan kosong":"Show empty sessions", "Sembunyikan pertemuan kosong":"Hide empty sessions", "Belum ada materi untuk pertemuan ini.":"No materials for this session yet.", "Materi tidak ditemukan.":"No materials found.", "Gabung Zoom":"Join Zoom", "Tonton YouTube":"Watch YouTube", "Kehadiran":"Attendance", "Dosen belum membagikan materi untuk mata kuliah ini.":"The lecturer has not shared materials for this course yet.", "Belum ada mata kuliah.":"No courses available.", "Akun masuk:":"Signed-in account:", "Ubah kata sandi":"Change password", "Kata sandi baru":"New password", "Ulangi kata sandi baru":"Confirm new password", "Akses cepat dosen":"Lecturer shortcuts", "Akses cepat mahasiswa":"Student shortcuts", "Akses cepat":"Quick access", "Jadwal mengajar":"Teaching schedule", "Presensi":"Attendance entry", "Materi kuliah":"Course materials", "Penilaian":"Grading", "Jadwal saya":"My schedule", "Kehadiran per mata kuliah":"Attendance by course", "Mata kuliah saya":"My courses", "Daftar mata kuliah":"Course list", "Tugas & kuis":"Assignments & quizzes", "Nilai akademik":"Academic grades", "Total mahasiswa":"Total students", "Total dosen":"Total lecturers", "Kehadiran rata-rata":"Average attendance", "Aktivitas terbaru":"Recent activity", "Ringkasan akademik":"Academic overview", "Belum ada data":"No data available"
  };
  const SOURCES = { en: { dict: EN, patterns: [], glossary: {} }, ar: (App.I18N && App.I18N.ar) || { dict: {}, patterns: [], glossary: {} } };

  // ---------- Mesin terjemah ----------
  const norm = (s) => String(s).replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
  const states = {};
  function build(lang) {
    const src = SOURCES[lang]; if (!src) return null;
    const dict = new Map(), phrases = new Map();
    Object.keys(src.dict).forEach((k) => {
      const key = norm(k); dict.set(key, src.dict[k]);
      if (key.length >= 3 && !/\{\d+\}/.test(key) && /[A-Za-z]/.test(key) && !/^[a-z]+$/.test(key)) phrases.set(key.toLowerCase(), src.dict[k]);
    });
    Object.keys(src.glossary || {}).forEach((k) => phrases.set(norm(k).toLowerCase(), src.glossary[k]));
    const keys = [...phrases.keys()].sort((a, b) => b.length - a.length);
    const re = keys.length ? new RegExp("(?<![\\p{L}\\p{N}_'])(?:" + keys.map(esc).join("|") + ")(?![\\p{L}\\p{N}_])", "giu") : null;
    return { lang, dict, phrases, re, patterns: src.patterns || [], ctx: src.ctx || {}, cache: new Map() };
  }
  const stateFor = (lang) => states[lang] || (states[lang] = build(lang));

  const fill = (s, nums) => s.replace(/\{(\d+)\}/g, (_, i) => (nums[i] !== undefined ? nums[i] : ""));
  const hasArabic = (s) => /[؀-ۿ]/.test(s);
  function tidy(st, s) {
    if (st.lang !== "ar") return s;
    return s.replace(/([؀-ۿ\)\]]),/g, "$1،").replace(/([؀-ۿ\)\]])\?/g, "$1؟");
  }
  // Sisa kata Indonesia huruf kecil berarti terjemahan sebagian tidak utuh: lebih baik biarkan aslinya.
  function leftoverOk(s) {
    const t = s.replace(/\{\d+\}/g, " ").replace(/\S*[@\/:]\S*/g, " ").replace(/[؀-ۿ]+/g, " ");
    return !/(^|[^A-Za-z'])[a-z][A-Za-z']*/.test(t.replace(/\b(?:mb|kb|rp|csv|json|pdf|zoom|youtube)\b/gi, " "));
  }
  function core(st, text, depth) {
    const key = norm(text);
    if (st.cache.has(key)) return st.cache.get(key);
    let res = null;
    if (st.dict.has(key)) res = st.dict.get(key);
    if (res == null) {
      const nums = [];
      const abs = key.replace(/\d+(?:[.,]\d+)?/g, (m) => { nums.push(m); return "{" + (nums.length - 1) + "}"; });
      if (nums.length && st.dict.has(abs)) res = fill(st.dict.get(abs), nums);
      if (res == null) {
        for (const [re, fn] of st.patterns) {
          const m = key.match(re);
          if (m) { const r = fn(m, (x) => tr(st, x, (depth || 0) + 1)); if (r != null) { res = r; break; } }
        }
      }
      if (res == null && !(depth > 4)) {
        const pm = key.match(/^([^\p{L}\p{N}{]*)(.*?)([\s:.…!?]*)$/su);
        if (pm && (pm[1] || pm[3]) && pm[2]) {
          const inner = core(st, pm[2], (depth || 0) + 1);
          if (inner != null) res = pm[1] + inner + pm[3].replace(/\?/g, st.lang === "ar" ? "؟" : "?");
        }
      }
      if (res == null && st.re && key.length <= 400) {
        let hit = 0;
        const out = abs.replace(st.re, (m) => { const v = st.phrases.get(m.toLowerCase()); if (v == null) return m; hit++; return v; });
        if (hit && leftoverOk(out)) res = fill(out, nums);
      }
    }
    if (res != null) res = tidy(st, res);
    st.cache.set(key, res);
    return res;
  }
  // tr: kembalikan terjemahan, atau teks asli bila tidak ada
  function tr(st, raw, depth) {
    const s = String(raw);
    if (!/[A-Za-z]/.test(s)) return s;
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], body = s.slice(lead.length, s.length - trail.length);
    if (!body) return s;
    const r = core(st, body, depth);
    return r == null ? s : lead + r + trail;
  }
  function translate(text, lang) {
    const st = stateFor(lang); if (!st) return text;
    return tr(st, text, 0);
  }
  App.translateText = translate;
  App.t = (text) => translate(text, currentLang());

  // ---------- Penerapan pada DOM ----------
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE|NOSCRIPT)$/;
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  const textState = new WeakMap(), attrState = new WeakMap();
  const currentLang = () => { try { return (App.getPrefs ? App.getPrefs().language : "id") || "id"; } catch (e) { return "id"; } };

  function ctxFor(node, st) {
    const el = node.parentElement;
    if (el && st.ctx.role && el.matches && el.matches(".user-meta small")) return st.ctx.role;
    return null;
  }
  function applyNode(node, lang, st) {
    const el = node.parentElement;
    if (el && SKIP.test(el.tagName)) return;
    const cur = node.nodeValue, prev = textState.get(node);
    const src = prev && cur === prev.out ? prev.src : cur;
    let out = src;
    if (lang !== "id" && st) {
      const c = ctxFor(node, st), k = norm(src);
      out = c && c[k] ? src.replace(src.trim(), c[k]) : tr(st, src, 0);
    }
    if (out !== cur) node.nodeValue = out;
    textState.set(node, { src, out });
  }
  function applyAttrs(el, lang, st) {
    let m = attrState.get(el); if (!m) { m = {}; attrState.set(el, m); }
    const names = ATTRS.slice();
    if (el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type)) names.push("value");
    names.forEach((a) => {
      const cur = el.getAttribute(a); if (cur == null) return;
      const prev = m[a], src = prev && cur === prev.out ? prev.src : cur;
      const out = lang !== "id" && st ? tr(st, src, 0) : src;
      if (out !== cur) el.setAttribute(a, out);
      m[a] = { src, out };
    });
  }
  function applyTree(root, lang) {
    const st = lang === "id" ? null : stateFor(lang);
    if (lang !== "id" && !st) return;
    if (root.nodeType === 3) { applyNode(root, lang, st); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) applyAttrs(root, lang, st);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => applyNode(n, lang, st));
    if (root.querySelectorAll) root.querySelectorAll("[placeholder],[title],[aria-label],[alt],input[type=button],input[type=submit]").forEach((el) => applyAttrs(el, lang, st));
  }

  // Elemen yang muncul belakangan (modal, toast, hasil render parsial) ikut diterjemahkan otomatis.
  let observer = null, queued = new Set(), timer = 0;
  function flush() {
    timer = 0;
    const lang = currentLang(); const items = [...queued]; queued.clear();
    if (lang === "id") return;
    items.forEach((n) => { if (n.isConnected) applyTree(n, lang); });
    if (observer) observer.takeRecords(); // abaikan perubahan yang kita buat sendiri
  }
  function watch() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver((muts) => {
      if (currentLang() === "id") return;
      muts.forEach((m) => {
        if (m.type === "childList") m.addedNodes.forEach((n) => queued.add(n));
        else queued.add(m.type === "characterData" ? m.target : m.target);
      });
      if (!timer) timer = setTimeout(flush, 30);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat("value") });
  }

  // alert / confirm / prompt asli browser ikut diterjemahkan
  ["alert", "confirm", "prompt"].forEach((fn) => {
    const native = window[fn] && window[fn].bind(window); if (!native) return;
    window[fn] = function (msg, def) {
      const lang = currentLang();
      const m = lang === "id" || msg == null ? msg : String(msg).split("\n").map((l) => translate(l, lang)).join("\n");
      return fn === "prompt" ? native(m, def) : native(m);
    };
  });

  const baseTitle = document.title;
  const TITLES = { ar: "نظام ANBI الأكاديمي – أكاديمية نور البيان إندونيسيا", en: "ANBI Academic System – Nurul Bayan Academy Indonesia" };

  function scaleFonts(root, scale) {
    const nodes = [root, ...root.querySelectorAll("*")];
    // Pulihkan nilai asli terlebih dahulu agar pengubahan berulang tidak menumpuk.
    nodes.forEach(el => {
      if (originalInline.has(el)) el.style.fontSize = originalInline.get(el);
    });
    nodes.forEach(el => {
      if (!originalInline.has(el)) originalInline.set(el, el.style.fontSize || "");
    });
    // Ukur pada skala dasar, kemudian terapkan skala secara konsisten termasuk px inline.
    const old = document.documentElement.style.getPropertyValue("--font-scale");
    document.documentElement.style.setProperty("--font-scale", "1");
    nodes.forEach(el => {
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (Number.isFinite(size) && size > 0) el.style.fontSize = `${Math.round(size * scale * 100) / 100}px`;
    });
    document.documentElement.style.setProperty("--font-scale", old || "1");
  }
  const originalInline = new WeakMap();

  function refreshInterface() {
    const prefs = App.getPrefs ? App.getPrefs() : { language: "id", font: "normal" };
    const lang = prefs.language || "id", root = document.getElementById("root");
    const rtl = lang === "ar";
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.title = TITLES[lang] || baseTitle;
    watch();
    if (root) {
      root.dir = rtl ? "rtl" : "ltr";
      applyTree(root, lang);
      scaleFonts(root, ({ small: .82, normal: 1, large: 1.12, xlarge: 1.24 })[prefs.font] || 1);
      if (observer) observer.takeRecords();
    }
    document.body.classList.toggle("reduce-motion", !!prefs.reduceMotion);
  }
  App.refreshInterface = refreshInterface;
})(window.SiAkad);
