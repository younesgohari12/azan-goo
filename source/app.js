/* ============================================================
   GodUpload Online Viewer — Vanilla JS
   ============================================================ */
(function(){
  "use strict";

  /* ---------- Production config (replace from PHP) ---------- */
  const GODUPLOAD_CONFIG = {
    demo: true,
    kind: null,            // online_view_media_kind($file)
    onlineUrl: null,       // online_view_url($file)
    downloadUrl: null,     // existing download page workflow
    mediaUrl: null,        // signed media URL (download host)
    file: null,            // public metadata only
    uploader: null
  };

  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  const fa = v => String(v).replace(/[0-9]/g, d => FA_DIGITS[+d]);
  const faNum = n => new Intl.NumberFormat("fa-IR").format(n);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function formatBytes(bytes){
    if (bytes == null || isNaN(bytes)) return "—";
    if (bytes < 1024) return faNum(bytes) + " بایت";
    const units = ["کیلوبایت", "مگابایت", "گیگابایت", "ترابایت"];
    let v = bytes / 1024, i = 0;
    while (v >= 1024 && i < units.length - 1){ v /= 1024; i++; }
    const num = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);
    return num + " " + units[i];
  }

  function formatTime(sec){
    if (!isFinite(sec) || sec < 0) return "—";
    sec = Math.floor(sec);
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    const mm = h ? String(m).padStart(2, "0") : String(m);
    const out = h ? (h + ":" + mm + ":" + String(s).padStart(2, "0"))
                  : (mm + ":" + String(s).padStart(2, "0"));
    return fa(out);
  }

  const KIND_LABEL = { video:"ویدیو", audio:"صدا", image:"تصویر", pdf:"سند PDF" };
  const KIND_ICON  = { video:"i-video", audio:"i-music", image:"i-image", pdf:"i-file-text" };

  /* ---------- Toast ---------- */
  const toastWrap = $("#toastWrap");
  function toast(message, isError){
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' +
      (isError ? "i-alert-circle" : "i-check") + '"/></svg><span></span>';
    el.lastElementChild.textContent = message;
    toastWrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 240);
    }, 2600);
  }

  /* ---------- Theme ---------- */
  const themeIcon = $("#themeIcon");
  function applyTheme(theme){
    document.documentElement.dataset.theme = theme;
    themeIcon.innerHTML = '<use href="#' + (theme === "dark" ? "i-sun" : "i-moon") + '"/>';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#09090D" : "#F5F5F8");
  }
  (function initTheme(){
    let saved = null;
    try { saved = localStorage.getItem("gu-theme"); } catch(e){}
    applyTheme(saved === "light" ? "light" : "dark");
  })();
  $("#themeToggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem("gu-theme", next); } catch(e){}
  });

  /* ---------- Auth demo state (production renders the real state) ---------- */
  function setAuth(mode){
    document.body.dataset.auth = mode;
    $$("[data-auth]").forEach(el => {
      if (el === document.body) return;
      el.hidden = el.dataset.auth !== mode;
    });
    const btn = $("#authToggle");
    if (btn) btn.setAttribute("aria-pressed", String(mode === "user"));
  }
  setAuth("guest");
  const authToggle = $("#authToggle");
  if (authToggle) authToggle.addEventListener("click", () => {
    setAuth(document.body.dataset.auth === "user" ? "guest" : "user");
  });

  /* ---------- Mobile nav ---------- */
  const navToggle = $("#navToggle");
  const mobileNav = $("#mobileNav");
  function closeNav(){
    mobileNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  }
  navToggle.addEventListener("click", e => {
    e.stopPropagation();
    const open = mobileNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
  });
  document.addEventListener("click", e => {
    if (mobileNav.classList.contains("open") && !mobileNav.contains(e.target) && !navToggle.contains(e.target)) closeNav();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeNav(); });

  /* ---------- Stable online-view link (demo token) ---------- */
  const ONLINE_URL = (function(){
    const base = location.protocol === "file:" ? "online.php" : (location.origin + "/online.php");
    return base + "?t=DEMO7F3A9C21";
  })();

  /* ---------- Demonstration assets ---------- */
  const DEMO = {};

  function demoImageSrc(){
    if (DEMO.image) return DEMO.image;
    const c = document.createElement("canvas");
    c.width = 1600; c.height = 1000;
    const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 1600, 1000);
    g.addColorStop(0, "#1B1030"); g.addColorStop(.48, "#2A1A4C"); g.addColorStop(1, "#0A0910");
    x.fillStyle = g; x.fillRect(0, 0, 1600, 1000);

    [[1160, 240, 560, "rgba(167,139,250,.55)"],
     [340, 800, 620, "rgba(109,40,217,.55)"],
     [860, 560, 420, "rgba(236,72,153,.20)"]].forEach(function(b){
      const rg = x.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      rg.addColorStop(0, b[3]); rg.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = rg; x.beginPath(); x.arc(b[0], b[1], b[2], 0, Math.PI * 2); x.fill();
    });

    x.strokeStyle = "rgba(196,181,253,.28)"; x.lineWidth = 1.2;
    for (let i = 0; i < 8; i++){
      x.beginPath(); x.arc(1160, 280, 110 + i * 62, 0, Math.PI * 2); x.stroke();
    }

    x.fillStyle = "rgba(11,10,18,.78)";
    x.beginPath(); x.moveTo(0, 760);
    x.lineTo(240, 620); x.lineTo(430, 720); x.lineTo(640, 560);
    x.lineTo(880, 730); x.lineTo(1120, 640); x.lineTo(1360, 760);
    x.lineTo(1600, 680); x.lineTo(1600, 1000); x.lineTo(0, 1000); x.closePath(); x.fill();

    x.fillStyle = "rgba(20,16,32,.9)";
    x.beginPath(); x.moveTo(0, 860);
    x.lineTo(300, 770); x.lineTo(560, 860); x.lineTo(820, 780);
    x.lineTo(1080, 880); x.lineTo(1340, 800); x.lineTo(1600, 870);
    x.lineTo(1600, 1000); x.lineTo(0, 1000); x.closePath(); x.fill();

    x.fillStyle = "rgba(255,255,255,.55)";
    for (let i = 0; i < 1600; i += 1){
      const sx = Math.random() * 1600, sy = Math.random() * 520;
      const a = Math.random() * .5;
      x.globalAlpha = a;
      x.fillRect(sx, sy, 1.4, 1.4);
    }
    x.globalAlpha = 1;

    const vg = x.createRadialGradient(800, 500, 260, 800, 500, 980);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.55)");
    x.fillStyle = vg; x.fillRect(0, 0, 1600, 1000);

    DEMO.image = c.toDataURL("image/jpeg", .86);
    return DEMO.image;
  }

  function demoAudioBlob(){
    if (DEMO.audio) return DEMO.audio;
    const sr = 22050, dur = 20, n = sr * dur;
    const buf = new Float32Array(n);
    const chords = [
      [220.00, 261.63, 329.63],
      [174.61, 220.00, 261.63],
      [261.63, 329.63, 392.00],
      [196.00, 246.94, 293.66]
    ];
    for (let i = 0; i < n; i++){
      const t = i / sr;
      const seg = 5;
      const chord = chords[Math.floor(t / seg) % chords.length];
      const local = t % seg;
      const env = Math.min(1, local / .5) * Math.max(0, 1 - Math.max(0, local - 4.2) / .8);
      let v = 0;
      for (let k = 0; k < chord.length; k++){
        v += Math.sin(2 * Math.PI * chord[k] * t + k * 1.7) * .085;
      }
      const arp = chord[Math.floor(t * 2) % chord.length] * 2;
      v += Math.sin(2 * Math.PI * arp * t) * .04 * Math.max(0, Math.sin(2 * Math.PI * .5 * t));
      v *= env * .72;
      const fade = Math.min(1, t / 1.2, (dur - t) / 1.2);
      buf[i] = v * Math.max(0, fade);
    }

    const bytes = 44 + n * 2;
    const ab = new ArrayBuffer(bytes);
    const dv = new DataView(ab);
    const str = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
    str(0, "RIFF"); dv.setUint32(4, bytes - 8, true); str(8, "WAVE");
    str(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true);
    dv.setUint16(22, 1, true); dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    str(36, "data"); dv.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++){
      const s = clamp(buf[i], -1, 1);
      dv.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    DEMO.audio = new Blob([ab], { type: "audio/wav" });
    return DEMO.audio;
  }

  function demoPdfBlob(){
    if (DEMO.pdf) return DEMO.pdf;
    const esc = s => s.replace(/[\\()]/g, m => "\\" + m);
    const text = (x, y, size, s, bold) =>
      "BT /" + (bold ? "F2" : "F1") + " " + size + " Tf " + x + " " + y + " Td (" + esc(s) + ") Tj ET";
    const stream = [
      "0.545 0.361 0.965 rg 0 772 595 70 re f",
      "1 1 1 rg",
      text(48, 812, 24, "GodUpload", true),
      text(48, 790, 11, "Online Viewer - document preview"),
      "0.15 0.15 0.2 rg",
      text(48, 712, 16, "Product guide (demo document)", true),
      text(48, 684, 11, "This PDF is generated locally inside the browser for the viewer demo."),
      text(48, 666, 11, "In production the original file is streamed from the download host."),
      text(48, 630, 13, "What you can do here", true),
      text(48, 606, 11, "- Read the document without leaving the page"),
      text(48, 588, 11, "- Open the file in a new tab or download it"),
      text(48, 570, 11, "- Switch to a distraction-free fullscreen reading mode"),
      text(48, 534, 13, "Performance notes", true),
      text(48, 510, 11, "- Media is never proxied through the application server"),
      text(48, 492, 11, "- Range requests and seeking stay available"),
      text(48, 474, 11, "- Large files are streamed by the browser, not loaded into memory"),
      text(48, 430, 11, "GodUpload - online.php"),
      "0.545 0.361 0.965 rg 48 396 499 1.2 re f"
    ].join("\n");

    const objs = [];
    objs[1] = "<</Type/Catalog/Pages 2 0 R>>";
    objs[2] = "<</Type/Pages/Kids[3 0 R]/Count 1>>";
    objs[3] = "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 4 0 R/F2 5 0 R>>>>/Contents 6 0 R>>";
    objs[4] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>";
    objs[5] = "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>";
    objs[6] = "<</Length " + stream.length + ">>stream\n" + stream + "\nendstream";

    let out = "%PDF-1.4\n";
    const offsets = [0];
    for (let i = 1; i < objs.length; i++){
      offsets[i] = out.length;
      out += i + " 0 obj\n" + objs[i] + "\nendobj\n";
    }
    const xref = out.length;
    out += "xref\n0 " + objs.length + "\n0000000000 65535 f \n";
    for (let i = 1; i < objs.length; i++){
      out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    out += "trailer\n<</Size " + objs.length + "/Root 1 0 R>>\nstartxref\n" + xref + "\n%%EOF";

    DEMO.pdf = new Blob([out], { type: "application/pdf" });
    return DEMO.pdf;
  }

  /* ---------- Demonstration dataset ---------- */
  const DEMOS = {
    video: {
      kind: "video",
      src: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
      file: {
        name: "تیزر-معرفی-سرویس-GodUpload.mp4",
        ext: "mp4", kind: "video", size: 1128375,
        views: 18432, downloads: 2417,
        date: "۱۴۰۴/۰۸/۱۲", retention: "فعال — ۲۶ روز باقی‌مانده"
      }
    },
    audio: {
      kind: "audio",
      src: () => URL.createObjectURL(demoAudioBlob()),
      file: {
        name: "پادکست-گفتگو-درباره-فضای-ابری-GodUpload.mp3",
        ext: "mp3", kind: "audio", size: null,
        views: 7321, downloads: 986,
        date: "۱۴۰۴/۰۸/۰۹", retention: "فعال — ۲۳ روز باقی‌مانده"
      }
    },
    image: {
      kind: "image",
      src: demoImageSrc,
      file: {
        name: "کاور-پروژه-طراحی-محصول.jpg",
        ext: "jpg", kind: "image", size: null,
        views: 2456, downloads: 312,
        date: "۱۴۰۴/۰۸/۱۴", retention: "فعال — ۲۸ روز باقی‌مانده"
      }
    },
    pdf: {
      kind: "pdf",
      src: () => URL.createObjectURL(demoPdfBlob()),
      file: {
        name: "راهنمای-استفاده-از-GodUpload.pdf",
        ext: "pdf", kind: "pdf", size: null,
        views: 5120, downloads: 1740,
        date: "۱۴۰۴/۰۸/۰۲", retention: "فعال — ۱۶ روز باقی‌مانده"
      }
    }
  };

  const UPLOADER = { name: "آرش محمدی", premium: true, profileUrl: "#" };

  /* ---------- Shared state ---------- */
  const state = {
    view: "video",
    mediaUrl: null,
    onlineUrl: ONLINE_URL,
    file: null,
    tech: "",
    objectUrl: null,
    lastGood: null
  };

  /* ---------- Element refs ---------- */
  const panels = {
    video: $("#panelVideo"), audio: $("#panelAudio"),
    image: $("#panelImage"), pdf: $("#panelPdf"), error: $("#panelError")
  };
  const mediaTitle = $("#mediaTitle"), mediaChips = $("#mediaChips"), crumbFile = $("#crumbFile");
  const shareUrl = $("#shareUrl");
  const downloadBtn = $("#downloadBtn");
  const imageEl = $("#image");

  /* ---------- Render metadata ---------- */
  function chip(icon, text, accent){
    return '<span class="chip' + (accent ? " accent" : "") + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + icon + '"/></svg>' +
      '<span>' + text + "</span></span>";
  }

  function renderMeta(file){
    const kind = file.kind;
    state.file = file;
    mediaTitle.textContent = file.name;
    crumbFile.textContent = file.name;
    document.title = file.name + " | مشاهده آنلاین GodUpload";

    const chips = [chip(KIND_ICON[kind], KIND_LABEL[kind], true)];
    if (file.ext) chips.push(chip("i-file-text", '<span class="num">' + file.ext.toUpperCase() + "</span>"));
    if (file.size != null) chips.push(chip("i-hard-drive", formatBytes(file.size)));
    if (file.views != null) chips.push(chip("i-eye", faNum(file.views) + " بازدید"));
    if (file.downloads != null) chips.push(chip("i-download", faNum(file.downloads) + " دانلود"));
    if (file.date) chips.push(chip("i-calendar", file.date));
    mediaChips.innerHTML = chips.join("");

    const set = (id, val) => { const el = $("#" + id); if (el) el.textContent = val; };
    set("dName", file.name);
    set("dType", KIND_LABEL[kind]);
    set("dExt", (file.ext || "—").toUpperCase());
    set("dSize", file.size != null ? formatBytes(file.size) : "—");
    set("dDate", file.date || "—");
    set("dViews", file.views != null ? faNum(file.views) : "—");
    set("dDownloads", file.downloads != null ? faNum(file.downloads) : "—");
    set("dRetention", file.retention || "—");
    set("dTech", state.tech || "—");
    set("vtName", file.name);
    set("audioTitle", file.name);
    set("audioFormat", (file.ext || "").toUpperCase());
    set("pdfName", file.name);
    set("pdfSize", file.size != null ? formatBytes(file.size) : "");

    const audioTags = $("#audioTags");
    if (audioTags){
      audioTags.innerHTML =
        '<span class="chip"><svg viewBox="0 0 24 24"><use href="#i-file-text"/></svg><span class="num">' +
        (file.ext || "").toUpperCase() + "</span></span>" +
        (file.size != null ? '<span class="chip"><svg viewBox="0 0 24 24"><use href="#i-hard-drive"/></svg>' + formatBytes(file.size) + "</span>" : "");
    }

    shareUrl.value = state.onlineUrl;
    downloadBtn.href = state.mediaUrl || "#";
    downloadBtn.setAttribute("download", file.name);
    const imgDl = $("#imgDownload");
    if (imgDl){ imgDl.href = state.mediaUrl || "#"; imgDl.setAttribute("download", file.name); }
    const imgErrDl = $("#imageErrorDownload");
    if (imgErrDl){ imgErrDl.href = state.mediaUrl || "#"; imgErrDl.setAttribute("download", file.name); }
    const vErrDl = $("#videoErrorDownload");
    if (vErrDl){ vErrDl.href = state.mediaUrl || "#"; vErrDl.setAttribute("download", file.name); }
    const errDl = $("#errorDownload");
    if (errDl){ errDl.href = state.mediaUrl || "#"; errDl.setAttribute("download", file.name); }
    const pdfOpen = $("#pdfOpen");
    if (pdfOpen) pdfOpen.href = state.mediaUrl || "#";
    const pdfDl = $("#pdfDownload");
    if (pdfDl){ pdfDl.href = state.mediaUrl || "#"; pdfDl.setAttribute("download", file.name); }
    const pdfFO = $("#pdfFallbackOpen");
    if (pdfFO) pdfFO.href = state.mediaUrl || "#";
    const pdfFD = $("#pdfFallbackDownload");
    if (pdfFD){ pdfFD.href = state.mediaUrl || "#"; pdfFD.setAttribute("download", file.name); }

    if (UPLOADER){
      $("#upName").textContent = UPLOADER.name;
      $("#upAvatar").textContent = UPLOADER.name.charAt(0);
      $("#upBadge").hidden = !UPLOADER.premium;
      $("#upProfile").href = UPLOADER.profileUrl;
      $("#uploaderCard").hidden = false;
    } else {
      $("#uploaderCard").hidden = true;
    }
  }

  function setTech(text){
    state.tech = text;
    const el = $("#dTech");
    if (el) el.textContent = text || "—";
  }

  /* ---------- Viewer switching ---------- */
  function setView(kind){
    Object.keys(panels).forEach(k => panels[k].classList.toggle("active", k === kind));
    state.view = kind;
    if (kind !== "video" && !video.paused) video.pause();
    if (kind !== "audio" && !audioEl.paused) audioEl.pause();
  }

  function applySource(kind, file, src){
    state.mediaUrl = src;
    state.tech = "";
    state.file = file;
    state.lastGood = { kind: kind, file: file, src: src };
    renderMeta(file);
    setView(kind);
    if (kind === "video") loadVideo(src);
    if (kind === "audio") loadAudio(src);
    if (kind === "image") loadImage(src);
    if (kind === "pdf") loadPdf(src);
    if (window.innerWidth < 760) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function revokeObjectUrl(){
    if (state.objectUrl){
      URL.revokeObjectURL(state.objectUrl);
      state.objectUrl = null;
    }
  }

  function openDemo(key){
    $$(".demo-pill[data-demo]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.demo === key)));
    if (key === "error"){ showError("expired"); return; }
    const demo = DEMOS[key];
    if (!demo) return;
    revokeObjectUrl();
    let src = demo.src;
    if (typeof src === "function"){
      src = src();
      if (key === "audio" || key === "pdf") state.objectUrl = src;
    }
    const file = Object.assign({}, demo.file);
    if (key === "audio" && DEMO.audio) file.size = DEMO.audio.size;
    if (key === "pdf" && DEMO.pdf) file.size = DEMO.pdf.size;
    if (key === "image"){
      const probe = new Image();
      probe.onload = () => { setTech(fa(probe.naturalWidth) + " × " + fa(probe.naturalHeight) + " پیکسل"); };
      probe.src = src;
    }
    applySource(key, file, src);
  }

  /* ---------- Local files ---------- */
  const localInput = $("#localFile");
  function detectKind(file){
    const type = (file.type || "").toLowerCase();
    if (type.indexOf("video/") === 0) return "video";
    if (type.indexOf("audio/") === 0) return "audio";
    if (type.indexOf("image/") === 0) return "image";
    if (type === "application/pdf") return "pdf";
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (["mp4", "webm"].indexOf(ext) > -1) return "video";
    if (["mp3", "ogg", "wav"].indexOf(ext) > -1) return "audio";
    if (["jpg", "jpeg", "png", "gif", "webp"].indexOf(ext) > -1) return "image";
    if (ext === "pdf") return "pdf";
    return null;
  }

  localInput.addEventListener("change", function(){
    const f = this.files && this.files[0];
    this.value = "";
    if (!f) return;
    const kind = detectKind(f);
    if (!kind){
      toast("این قالب فایل پشتیبانی نمی‌شود", true);
      showError("format");
      return;
    }
    revokeObjectUrl();
    const url = URL.createObjectURL(f);
    state.objectUrl = url;
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    const file = {
      name: f.name, ext: ext, kind: kind, size: f.size,
      views: null, downloads: null, date: null, retention: null
    };
    $$(".demo-pill[data-demo]").forEach(b => b.setAttribute("aria-pressed", "false"));
    applySource(kind, file, url);
    toast("فایل محلی با موفقیت باز شد");
  });

  /* ---------- Copy / share ---------- */
  async function copyText(text){
    try {
      if (navigator.clipboard && window.isSecureContext){
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e){}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e){ return false; }
  }

  async function copyOnlineLink(){
    const ok = await copyText(state.onlineUrl);
    if (ok) toast("لینک مشاهده آنلاین کپی شد");
    else toast("کپی لینک ممکن نشد؛ لطفاً دستی انتخاب کنید", true);
  }

  $("#copyBtn").addEventListener("click", copyOnlineLink);
  $("#shareCopy").addEventListener("click", copyOnlineLink);
  $("#shareCopyBtn").addEventListener("click", copyOnlineLink);

  async function nativeShare(){
    const data = { title: state.file ? state.file.name : "GodUpload", url: state.onlineUrl };
    if (navigator.share){
      try { await navigator.share(data); return; }
      catch (e){ if (e && e.name === "AbortError") return; }
    }
    const ok = await copyText(state.onlineUrl);
    if (ok) toast("لینک اشتراک‌گذاری کپی شد");
    else toast("اشتراک‌گذاری در این مرورگر پشتیبانی نمی‌شود", true);
  }
  $("#shareBtn").addEventListener("click", nativeShare);
  $("#shareNative").addEventListener("click", nativeShare);

  /* ---------- Demo dock ---------- */
  $$(".demo-pill[data-demo]").forEach(btn => {
    btn.addEventListener("click", () => openDemo(btn.dataset.demo));
  });
  const demoDock = $("#demoDock");
  $("#demoCollapse").addEventListener("click", () => {
    const collapsed = demoDock.classList.toggle("collapsed");
    $("#demoCollapse").setAttribute("aria-expanded", String(!collapsed));
  });
  if (window.innerWidth < 700) {
    demoDock.classList.add("collapsed");
    $("#demoCollapse").setAttribute("aria-expanded", "false");
  }

  /* ---------- Hide empty ad slots (production rules preserved) ---------- */
  $$("[data-ad-slot]").forEach(slot => {
    if (!slot.querySelector("img,iframe,inset,.ad-demo") && !slot.textContent.trim()) slot.remove();
  });

  /* ---------- Error states ---------- */
  const ERRORS = {
    notfound: { title: "فایل موردنظر پیدا نشد", desc: "ممکن است فایل حذف شده باشد یا لینک مشاهده آنلاین معتبر نباشد." },
    expired: { title: "مهلت نگهداری این فایل به پایان رسیده است", desc: "این فایل بر اساس سیاست نگهداری GodUpload حذف شده است. می‌توانید فایل دیگری را باز کنید." },
    invalid: { title: "لینک مشاهده آنلاین معتبر نیست", desc: "نشانهٔ لینک (token) نادرست یا منقضی شده است. لینک تازه را از صفحه دانلود دریافت کنید." },
    auth: { title: "مهلت دسترسی به فایل به پایان رسیده است", desc: "لینک پخش موقت منقضی شده است. صفحه را دوباره بارگذاری کنید یا فایل را دانلود کنید." },
    codec: { title: "امکان پخش این فایل در مرورگر شما وجود ندارد", desc: "قالب یا کدک این فایل توسط مرورگر پشتیبانی نمی‌شود. فایل را دانلود کنید یا در مرورگر دیگری امتحان کنید." },
    format: { title: "قالب این فایل پشتیبانی نمی‌شود", desc: "GodUpload تنها ویدیوهای MP4 و WebM، صداهای MP3، OGG و WAV، تصاویر JPG، PNG، GIF و WebP و سندهای PDF را نمایش می‌دهد." },
    host: { title: "ارتباط با هاست دانلود برقرار نشد", desc: "سرور مستقل دانلود در دسترس نیست. چند لحظه دیگر دوباره تلاش کنید." },
    network: { title: "اتصال شبکه قطع شد", desc: "اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید." },
    server: { title: "خطای موقت سرور", desc: "مشکلی در پردازش درخواست پیش آمد. لطفاً دوباره تلاش کنید." }
  };

  function showError(type){
    const info = ERRORS[type] || ERRORS.notfound;
    $("#errorTitle").textContent = info.title;
    $("#errorDesc").textContent = info.desc;
    $("#errorPanel").className = "state-panel " + (type === "expired" || type === "auth" ? "is-warn" : "is-error");
    setView("error");
    if (state.lastGood && state.lastGood.src) state.mediaUrl = state.lastGood.src;
    $$(".demo-pill[data-demo]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.demo === "error")));
    const errDl = $("#errorDownload");
    if (errDl){
      errDl.href = state.mediaUrl || "#";
      errDl.setAttribute("download", state.file ? state.file.name : "");
    }
  }

  $("#errorRetry").addEventListener("click", () => {
    $$(".demo-pill[data-demo]").forEach(b => b.setAttribute("aria-pressed", "false"));
    if (state.lastGood) applySource(state.lastGood.kind, state.lastGood.file, state.lastGood.src);
    else openDemo("video");
  });

  /* ============================================================
     Popover menus (shared by speed / subtitles)
     ============================================================ */
  let popoverEl = null, popoverAnchor = null;

  function closePopover(){
    if (!popoverEl) return;
    const el = popoverEl;
    el.classList.remove("open");
    popoverEl = null;
    popoverAnchor = null;
    setTimeout(() => el.remove(), 180);
    $$(".video-shell, .audio-shell").forEach(s => s.classList.remove("menu-open"));
    $$('[aria-expanded="true"]').forEach(b => b.setAttribute("aria-expanded", "false"));
  }

  function openPopover(anchor, opts){
    const wasSame = popoverAnchor === anchor;
    closePopover();
    if (wasSame) return;

    const el = document.createElement("div");
    el.className = "popover";
    el.setAttribute("role", "menu");
    if (opts.title){
      const t = document.createElement("div");
      t.className = "pop-title";
      t.textContent = opts.title;
      el.appendChild(t);
    }
    opts.items.forEach(item => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitemradio");
      b.setAttribute("aria-checked", String(!!item.checked));
      b.innerHTML = "<span></span>" + (item.hint ? '<span class="pop-value">' + item.hint + "</span>" : "") +
        '<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-check"/></svg>';
      b.firstChild.textContent = item.label;
      b.addEventListener("click", () => { closePopover(); item.onSelect(); });
      el.appendChild(b);
    });

    (document.fullscreenElement || document.body).appendChild(el);
    popoverEl = el;
    popoverAnchor = anchor;
    anchor.setAttribute("aria-expanded", "true");
    const owner = anchor.closest(".video-shell, .audio-shell");
    if (owner) owner.classList.add("menu-open");

    const r = anchor.getBoundingClientRect();
    const w = el.offsetWidth, h = el.offsetHeight;
    let left = r.left + r.width / 2 - w / 2;
    left = clamp(left, 8, Math.max(8, window.innerWidth - w - 8));
    let top = r.top - h - 8;
    if (top < 8) top = Math.min(window.innerHeight - h - 8, r.bottom + 8);
    el.style.left = left + "px";
    el.style.top = Math.max(8, top) + "px";
    requestAnimationFrame(() => el.classList.add("open"));
  }

  document.addEventListener("pointerdown", e => {
    if (!popoverEl) return;
    if (popoverEl.contains(e.target)) return;
    if (popoverAnchor && popoverAnchor.contains(e.target)) return;
    if (e.target.closest && e.target.closest("[aria-haspopup]")) return;
    closePopover();
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePopover(); });
  window.addEventListener("resize", closePopover);
  window.addEventListener("scroll", closePopover, { passive: true });

  /* ============================================================
     Video player
     ============================================================ */
  const video = $("#video");
  const videoShell = $("#videoShell");
  const vTimeline = $("#videoTimeline");
  const vTip = $("#vTip");
  const vPlayBtn = $("#vPlay");
  const vPlayIcon = $("#vPlayIcon");
  const vVolume = $("#vVolume");
  const vSpeedBtn = $("#vSpeed");
  const vTheater = $("#vTheater");
  const vError = $("#videoError");

  const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  const SPEED_LABEL = { "0.5": "۰٫۵×", "0.75": "۰٫۷۵×", "1": "۱×", "1.25": "۱٫۲۵×", "1.5": "۱٫۵×", "2": "۲×" };
  let vRate = 1;
  let vLastVolume = 1;
  let vIdleTimer = null;
  let vScrubbing = false;

  function vShowControls(){
    videoShell.classList.remove("idle");
    clearTimeout(vIdleTimer);
    if (!video.paused && !video.ended && !videoShell.classList.contains("menu-open")){
      vIdleTimer = setTimeout(() => videoShell.classList.add("idle"), 2800);
    }
  }

  function vSyncPlay(){
    const playing = !video.paused && !video.ended;
    vPlayIcon.innerHTML = '<use href="#' + (playing ? "i-pause" : "i-play") + '"/>';
    vPlayBtn.setAttribute("aria-label", playing ? "توقف" : "پخش");
    vPlayBtn.setAttribute("data-tip", playing ? "توقف (K)" : "پخش (K)");
    videoShell.classList.toggle("is-playing", playing);
    videoShell.classList.toggle("is-paused", !playing);
    if (!playing) videoShell.classList.remove("idle");
    vShowControls();
  }

  function vToggle(){
    if (video.paused || video.ended){
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      video.pause();
    }
  }

  function vSeekTo(sec){
    if (!isFinite(video.duration)) return;
    video.currentTime = clamp(sec, 0, video.duration);
    vUpdateProgress();
  }

  function vUpdateProgress(){
    const d = video.duration;
    const cur = video.currentTime || 0;
    $("#vCurrent").textContent = formatTime(cur);
    $("#vDuration").textContent = isFinite(d) && d > 0 ? formatTime(d) : "—";
    const pct = isFinite(d) && d > 0 ? clamp(cur / d * 100, 0, 100) : 0;
    $("#vProgress").style.width = pct + "%";
    $("#vThumb").style.left = pct + "%";
    vTimeline.setAttribute("aria-valuenow", String(Math.round(pct)));
    vTimeline.setAttribute("aria-valuemax", String(isFinite(d) ? Math.round(d) : 0));
  }

  function vUpdateBuffer(){
    const d = video.duration;
    if (!isFinite(d) || !d) return;
    let end = 0;
    for (let i = 0; i < video.buffered.length; i++){
      if (video.buffered.start(i) <= (video.currentTime || 0) + 1){
        end = Math.max(end, video.buffered.end(i));
      }
    }
    $("#vBuffer").style.width = clamp(end / d * 100, 0, 100) + "%";
  }

  function vSyncVolume(){
    const vol = video.muted ? 0 : video.volume;
    vVolume.value = vol;
    vVolume.style.setProperty("--vol", (vol * 100) + "%");
    const icon = video.muted || video.volume === 0 ? "i-volume-x" : video.volume < 0.5 ? "i-volume-1" : "i-volume";
    $("#vVolIcon").innerHTML = '<use href="#' + icon + '"/>';
    $("#vMute").setAttribute("aria-label", video.muted || video.volume === 0 ? "باصدا" : "بی‌صدا");
  }

  function vSetSpeed(rate){
    vRate = rate;
    video.playbackRate = rate;
    vSpeedBtn.textContent = SPEED_LABEL[String(rate)] || (fa(rate) + "×");
    vSpeedBtn.setAttribute("aria-label", "سرعت پخش: " + (SPEED_LABEL[String(rate)] || fa(rate)));
  }

  function openSpeedMenu(anchor, current, onPick){
    openPopover(anchor, {
      title: "سرعت پخش",
      items: SPEEDS.map(s => ({
        label: SPEED_LABEL[String(s)],
        checked: Math.abs(s - current) < 0.001,
        onSelect: () => onPick(s)
      }))
    });
  }

  function showVideoError(type){
    const info = ERRORS[type] || ERRORS.codec;
    $("#videoError h3").textContent = info.title;
    $("#videoErrorText").textContent = info.desc;
    vError.classList.add("show");
    videoShell.classList.remove("is-waiting", "is-playing");
    videoShell.classList.add("is-paused");
    const dl = $("#videoErrorDownload");
    dl.href = state.mediaUrl || "#";
    if (state.file) dl.setAttribute("download", state.file.name);
  }

  function hideVideoError(){ vError.classList.remove("show"); }

  function loadVideo(src){
    hideVideoError();
    video.pause();
    videoShell.classList.remove("is-playing", "is-waiting");
    videoShell.classList.add("is-paused");
    video.src = src;
    video.load();
    vSetSpeed(1);
    video.volume = 1;
    video.muted = false;
    vSyncVolume();
    vUpdateProgress();
    $("#vBuffer").style.width = "0%";
    $("#vCurrent").textContent = "۰:۰۰";
    $("#vDuration").textContent = "—";
    setTech("—");
  }

  vPlayBtn.addEventListener("click", vToggle);
  $("#centerPlay").addEventListener("click", vToggle);
  $("#vBack").addEventListener("click", () => vSeekTo((video.currentTime || 0) - 10));
  $("#vFwd").addEventListener("click", () => vSeekTo((video.currentTime || 0) + 10));

  vVolume.addEventListener("input", function(){
    const val = parseFloat(this.value);
    video.volume = val;
    video.muted = val === 0;
    if (val > 0) vLastVolume = val;
    vSyncVolume();
  });
  $("#vMute").addEventListener("click", () => {
    if (video.muted || video.volume === 0){
      video.muted = false;
      if (video.volume === 0) video.volume = vLastVolume || 0.7;
    } else {
      vLastVolume = video.volume;
      video.muted = true;
    }
    vSyncVolume();
  });

  vSpeedBtn.addEventListener("click", () => openSpeedMenu(vSpeedBtn, vRate, vSetSpeed));

  vTheater.addEventListener("click", () => {
    const on = document.body.classList.toggle("theater");
    vTheater.setAttribute("aria-pressed", String(on));
    vShowControls();
  });

  function toggleFullscreen(el){
    if (document.fullscreenElement || document.webkitFullscreenElement){
      const p = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen();
      if (p && p.catch) p.catch(function(){});
      return;
    }
    if (el.requestFullscreen){
      el.requestFullscreen().catch(() => toast("تمام‌صفحه در دسترس نیست", true));
    } else if (video.webkitEnterFullscreen){
      video.webkitEnterFullscreen();
    } else {
      toast("تمام‌صفحه در این مرورگر پشتیبانی نمی‌شود", true);
    }
  }
  $("#vFull").addEventListener("click", () => toggleFullscreen(videoShell));

  document.addEventListener("fullscreenchange", () => {
    const isFs = !!document.fullscreenElement;
    $("#vFullIcon").innerHTML = '<use href="#' + (isFs ? "i-minimize" : "i-maximize") + '"/>';
    $("#vFull").setAttribute("aria-label", isFs ? "خروج از تمام‌صفحه" : "تمام‌صفحه");
    $("#vFull").setAttribute("data-tip", isFs ? "خروج از تمام‌صفحه" : "تمام‌صفحه (F)");
  });

  if (document.pictureInPictureEnabled && video.requestPictureInPicture){
    const pipBtn = $("#vPip");
    pipBtn.hidden = false;
    pipBtn.addEventListener("click", async () => {
      try {
        if (document.pictureInPictureElement) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch (e){ toast("تصویر در تصویر در دسترس نیست", true); }
    });
  }

  function refreshSubtitleButton(){
    const tracks = video.textTracks;
    const btn = $("#vSubs");
    if (!tracks || !tracks.length){ btn.hidden = true; return; }
    btn.hidden = false;
    btn.onclick = () => {
      const items = [{ label: "خاموش", checked: true, onSelect: () => {
        for (let i = 0; i < tracks.length; i++) tracks[i].mode = "disabled";
      }}];
      for (let i = 0; i < tracks.length; i++){
        const tr = tracks[i];
        items.push({
          label: tr.label || ("زیرنویس " + fa(i + 1)),
          checked: tr.mode === "showing",
          onSelect: () => {
            for (let j = 0; j < tracks.length; j++) tracks[j].mode = j === i ? "showing" : "disabled";
          }
        });
      }
      openPopover(btn, { title: "زیرنویس", items: items });
    };
  }

  /* Video events */
  video.addEventListener("play", vSyncPlay);
  video.addEventListener("pause", vSyncPlay);
  video.addEventListener("ended", vSyncPlay);
  video.addEventListener("timeupdate", () => { vUpdateProgress(); vUpdateBuffer(); });
  video.addEventListener("progress", vUpdateBuffer);
  video.addEventListener("seeking", vUpdateProgress);
  video.addEventListener("waiting", () => { videoShell.classList.add("is-waiting"); vShowControls(); });
  video.addEventListener("playing", () => { videoShell.classList.remove("is-waiting"); vShowControls(); });
  video.addEventListener("canplay", () => videoShell.classList.remove("is-waiting"));
  video.addEventListener("loadedmetadata", () => {
    vUpdateProgress();
    vUpdateBuffer();
    const d = video.duration;
    if (video.videoWidth){
      setTech(fa(video.videoWidth) + " × " + fa(video.videoHeight) + " · " + (isFinite(d) ? formatTime(d) : "—"));
    }
    refreshSubtitleButton();
  });
  video.addEventListener("error", () => {
    if (!video.currentSrc) return;
    const code = video.error ? video.error.code : 0;
    const type = code === 2 ? "host" : code === 3 ? "codec" : code === 4 ? "codec" : "codec";
    showVideoError(type);
  });

  /* Video timeline */
  function vRatio(e){
    const r = vTimeline.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 1);
  }
  vTimeline.addEventListener("pointerdown", e => {
    if (!isFinite(video.duration)) return;
    vScrubbing = true;
    vTimeline.classList.add("dragging");
    try { vTimeline.setPointerCapture(e.pointerId); } catch (err){}
    vSeekTo(vRatio(e) * video.duration);
  });
  vTimeline.addEventListener("pointermove", e => {
    const d = video.duration;
    if (isFinite(d) && d > 0){
      const r = vRatio(e);
      vTip.textContent = formatTime(r * d);
      vTip.style.left = (r * 100) + "%";
      vTip.classList.add("show");
      if (vScrubbing) vSeekTo(r * d);
    }
  });
  vTimeline.addEventListener("pointerup", e => {
    vScrubbing = false;
    vTimeline.classList.remove("dragging");
    try { vTimeline.releasePointerCapture(e.pointerId); } catch (err){}
  });
  vTimeline.addEventListener("pointerleave", () => {
    vTip.classList.remove("show");
    if (!vScrubbing) vTimeline.classList.remove("dragging");
  });

  /* Click / double-click */
  let vClickTimer = null;
  video.addEventListener("click", () => {
    if (vClickTimer) return;
    vClickTimer = setTimeout(() => { vClickTimer = null; vToggle(); }, 220);
  });
  video.addEventListener("dblclick", () => {
    if (vClickTimer){ clearTimeout(vClickTimer); vClickTimer = null; }
    toggleFullscreen(videoShell);
  });

  ["pointermove", "pointerdown", "touchstart", "focusin"].forEach(ev => {
    videoShell.addEventListener(ev, vShowControls, { passive: true });
  });
  videoShell.addEventListener("pointerleave", () => {
    if (!video.paused && !videoShell.classList.contains("menu-open")){
      clearTimeout(vIdleTimer);
      vIdleTimer = setTimeout(() => videoShell.classList.add("idle"), 900);
    }
  });

  $("#videoErrorRetry").addEventListener("click", () => {
    hideVideoError();
    if (state.mediaUrl) loadVideo(state.mediaUrl);
  });

  /* ============================================================
     Audio player
     ============================================================ */
  const audioEl = $("#audio");
  const audioShell = $("#audioShell");
  const aTimeline = $("#audioTimeline");
  const aPlayBtn = $("#aPlay");
  const aPlayIcon = $("#aPlayIcon");
  const aVolume = $("#aVolume");
  const aSpeedBtn = $("#aSpeed");
  let aRate = 1;
  let aScrubbing = false;

  function aSyncPlay(){
    const playing = !audioEl.paused && !audioEl.ended;
    aPlayIcon.innerHTML = '<use href="#' + (playing ? "i-pause" : "i-play") + '"/>';
    aPlayBtn.setAttribute("aria-label", playing ? "توقف صدا" : "پخش صدا");
    audioShell.classList.toggle("is-playing", playing);
    audioShell.classList.toggle("is-paused", !playing);
    if (playing) setAudioStatus("در حال پخش");
    else if (audioEl.ended) setAudioStatus("پایان فایل");
    else setAudioStatus("آمادهٔ پخش");
  }

  function setAudioStatus(text, isError){
    const el = $("#audioStatus");
    if (!el) return;
    el.textContent = text;
    el.style.color = isError ? "var(--error)" : "";
  }

  function aSeekTo(sec){
    if (!isFinite(audioEl.duration)) return;
    audioEl.currentTime = clamp(sec, 0, audioEl.duration);
    aUpdateProgress();
  }

  function aUpdateProgress(){
    const d = audioEl.duration;
    const cur = audioEl.currentTime || 0;
    $("#aCurrent").textContent = formatTime(cur);
    $("#aDuration").textContent = isFinite(d) && d > 0 ? formatTime(d) : "—";
    const pct = isFinite(d) && d > 0 ? clamp(cur / d * 100, 0, 100) : 0;
    $("#aProgress").style.width = pct + "%";
    $("#aThumb").style.left = pct + "%";
    aTimeline.setAttribute("aria-valuenow", String(Math.round(pct)));
    aTimeline.setAttribute("aria-valuemax", String(isFinite(d) ? Math.round(d) : 0));
  }

  function aUpdateBuffer(){
    const d = audioEl.duration;
    if (!isFinite(d) || !d) return;
    let end = 0;
    for (let i = 0; i < audioEl.buffered.length; i++){
      if (audioEl.buffered.start(i) <= (audioEl.currentTime || 0) + 1){
        end = Math.max(end, audioEl.buffered.end(i));
      }
    }
    $("#aBuffer").style.width = clamp(end / d * 100, 0, 100) + "%";
  }

  function aSyncVolume(){
    const vol = audioEl.muted ? 0 : audioEl.volume;
    aVolume.value = vol;
    aVolume.style.setProperty("--vol", (vol * 100) + "%");
    const icon = audioEl.muted || audioEl.volume === 0 ? "i-volume-x" : audioEl.volume < 0.5 ? "i-volume-1" : "i-volume";
    $("#aVolIcon").innerHTML = '<use href="#' + icon + '"/>';
  }

  function aSetSpeed(rate){
    aRate = rate;
    audioEl.playbackRate = rate;
    aSpeedBtn.textContent = SPEED_LABEL[String(rate)] || (fa(rate) + "×");
  }

  function aToggle(){
    if (audioEl.paused || audioEl.ended){
      const p = audioEl.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      audioEl.pause();
    }
  }

  function loadAudio(src){
    audioEl.pause();
    audioEl.src = src;
    audioEl.load();
    audioEl.volume = 1;
    audioEl.muted = false;
    audioEl.loop = false;
    $("#aRepeat").setAttribute("aria-pressed", "false");
    aSetSpeed(1);
    aSyncVolume();
    aUpdateProgress();
    $("#aBuffer").style.width = "0%";
    $("#aCurrent").textContent = "۰:۰۰";
    $("#aDuration").textContent = "—";
    setAudioStatus("آمادهٔ پخش");
    setTech("—");
  }

  aPlayBtn.addEventListener("click", aToggle);
  $("#aBack").addEventListener("click", () => aSeekTo((audioEl.currentTime || 0) - 10));
  $("#aFwd").addEventListener("click", () => aSeekTo((audioEl.currentTime || 0) + 10));

  aVolume.addEventListener("input", function(){
    const val = parseFloat(this.value);
    audioEl.volume = val;
    audioEl.muted = val === 0;
    aSyncVolume();
  });
  $("#aMute").addEventListener("click", () => {
    audioEl.muted = !audioEl.muted;
    if (!audioEl.muted && audioEl.volume === 0) audioEl.volume = 0.7;
    aSyncVolume();
  });

  $("#aRepeat").addEventListener("click", function(){
    audioEl.loop = !audioEl.loop;
    this.setAttribute("aria-pressed", String(audioEl.loop));
    toast(audioEl.loop ? "تکرار فایل روشن شد" : "تکرار فایل خاموش شد");
  });

  aSpeedBtn.addEventListener("click", () => openSpeedMenu(aSpeedBtn, aRate, aSetSpeed));

  audioEl.addEventListener("play", aSyncPlay);
  audioEl.addEventListener("pause", aSyncPlay);
  audioEl.addEventListener("ended", aSyncPlay);
  audioEl.addEventListener("timeupdate", () => { aUpdateProgress(); aUpdateBuffer(); });
  audioEl.addEventListener("progress", aUpdateBuffer);
  audioEl.addEventListener("waiting", () => {
    audioShell.classList.add("is-waiting");
    setAudioStatus("در حال بارگذاری…");
  });
  audioEl.addEventListener("playing", () => {
    audioShell.classList.remove("is-waiting");
    setAudioStatus("در حال پخش");
  });
  audioEl.addEventListener("loadedmetadata", () => {
    aUpdateProgress();
    aUpdateBuffer();
    if (isFinite(audioEl.duration)) setTech("مدت: " + formatTime(audioEl.duration));
  });
  audioEl.addEventListener("error", () => {
    audioShell.classList.remove("is-waiting");
    setAudioStatus("امکان پخش این فایل در مرورگر شما وجود ندارد", true);
    toast("امکان پخش این فایل صوتی وجود ندارد", true);
  });

  function aRatio(e){
    const r = aTimeline.getBoundingClientRect();
    return clamp((e.clientX - r.left) / r.width, 0, 1);
  }
  aTimeline.addEventListener("pointerdown", e => {
    if (!isFinite(audioEl.duration)) return;
    aScrubbing = true;
    aTimeline.classList.add("dragging");
    try { aTimeline.setPointerCapture(e.pointerId); } catch (err){}
    aSeekTo(aRatio(e) * audioEl.duration);
  });
  aTimeline.addEventListener("pointermove", e => {
    if (aScrubbing && isFinite(audioEl.duration)) aSeekTo(aRatio(e) * audioEl.duration);
  });
  aTimeline.addEventListener("pointerup", e => {
    aScrubbing = false;
    aTimeline.classList.remove("dragging");
    try { aTimeline.releasePointerCapture(e.pointerId); } catch (err){}
  });
  aTimeline.addEventListener("pointerleave", () => { if (!aScrubbing) aTimeline.classList.remove("dragging"); });

  /* ============================================================
     Image viewer
     ============================================================ */
  const imageStage = $("#imageStage");
  const imageShell = $("#imageShell");
  const imageError = $("#imageError");
  const imgState = { zoom: 1, rot: 0, x: 0, y: 0, natW: 0, natH: 0, fit: 1 };

  function imgFit(){
    const r = imageStage.getBoundingClientRect();
    const rot90 = Math.abs(imgState.rot / 90) % 2 === 1;
    const w = rot90 ? imgState.natH : imgState.natW;
    const h = rot90 ? imgState.natW : imgState.natH;
    if (!w || !h) return;
    imgState.fit = Math.max(0.01, Math.min((r.width - 24) / w, (r.height - 24) / h));
  }

  function imgClampPan(){
    const r = imageStage.getBoundingClientRect();
    const s = imgState.fit * imgState.zoom;
    const rot90 = Math.abs(imgState.rot / 90) % 2 === 1;
    const w = (rot90 ? imgState.natH : imgState.natW) * s;
    const h = (rot90 ? imgState.natW : imgState.natH) * s;
    const mx = Math.max(0, (w - r.width) / 2);
    const my = Math.max(0, (h - r.height) / 2);
    imgState.x = clamp(imgState.x, -mx, mx);
    imgState.y = clamp(imgState.y, -my, my);
  }

  function imgApply(){
    const s = imgState.fit * imgState.zoom;
    imageEl.style.width = imgState.natW + "px";
    imageEl.style.height = imgState.natH + "px";
    imageEl.style.transform = "translate(-50%,-50%) translate(" + imgState.x + "px," + imgState.y + "px) rotate(" +
      imgState.rot + "deg) scale(" + s + ")";
    $("#imgZoom").textContent = fa(Math.round(imgState.zoom * 100)) + "٪";
    $("#imgZoomOut").disabled = imgState.zoom <= 1;
    $("#imgZoomIn").disabled = imgState.zoom >= 6;
  }

  function imgSetZoom(nz, cx, cy){
    if (!imgState.natW) return;
    const r = imageStage.getBoundingClientRect();
    const px = (cx == null ? r.left + r.width / 2 : cx) - r.left - r.width / 2;
    const py = (cy == null ? r.top + r.height / 2 : cy) - r.top - r.height / 2;
    const oldS = imgState.fit * imgState.zoom;
    nz = clamp(nz, 1, 6);
    const newS = imgState.fit * nz;
    const k = oldS ? newS / oldS : 1;
    imgState.x = px - k * (px - imgState.x);
    imgState.y = py - k * (py - imgState.y);
    imgState.zoom = nz;
    imgClampPan();
    imgApply();
  }

  function imgResetView(){
    imgState.zoom = 1;
    imgState.rot = 0;
    imgState.x = 0;
    imgState.y = 0;
    imgFit();
    imgApply();
  }

  function imgRotate(dir){
    imgState.rot = (imgState.rot + dir * 90 + 360) % 360;
    imgState.zoom = 1;
    imgState.x = 0;
    imgState.y = 0;
    imgFit();
    imgApply();
  }

  function loadImage(src){
    imageStage.classList.remove("loaded");
    imageError.classList.remove("show");
    imgState.natW = 0; imgState.natH = 0;
    imageEl.removeAttribute("src");
    imageEl.src = src;
    $("#imgDims").textContent = "—";
    setTech("—");
  }

  imageEl.addEventListener("load", () => {
    imgState.natW = imageEl.naturalWidth;
    imgState.natH = imageEl.naturalHeight;
    imgState.zoom = 1; imgState.rot = 0; imgState.x = 0; imgState.y = 0;
    imgFit();
    imgApply();
    imageStage.classList.add("loaded");
    imageError.classList.remove("show");
    $("#imgDims").textContent = fa(imgState.natW) + " × " + fa(imgState.natH);
    setTech(fa(imgState.natW) + " × " + fa(imgState.natH) + " پیکسل");
  });
  imageEl.addEventListener("error", () => {
    imageStage.classList.remove("loaded");
    imageError.classList.add("show");
    setTech("—");
  });

  $("#imgZoomIn").addEventListener("click", () => imgSetZoom(imgState.zoom * 1.25));
  $("#imgZoomOut").addEventListener("click", () => imgSetZoom(imgState.zoom / 1.25));
  $("#imgFit").addEventListener("click", () => { imgState.zoom = 1; imgState.x = 0; imgState.y = 0; imgFit(); imgApply(); });
  $("#imgReset").addEventListener("click", imgResetView);
  $("#imgRotL").addEventListener("click", () => imgRotate(-1));
  $("#imgRotR").addEventListener("click", () => imgRotate(1));
  $("#imgFull").addEventListener("click", () => toggleFullscreen(imageShell));
  $("#imageRetry").addEventListener("click", () => { if (state.mediaUrl) loadImage(state.mediaUrl); });

  imageStage.addEventListener("wheel", e => {
    if (!imgState.natW) return;
    e.preventDefault();
    imgSetZoom(imgState.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY);
  }, { passive: false });

  imageStage.addEventListener("dblclick", e => {
    if (!imgState.natW) return;
    imgSetZoom(imgState.zoom > 1.01 ? 1 : 2.4, e.clientX, e.clientY);
  });

  const pointers = new Map();
  let dragStart = null;
  let pinch = null;

  imageStage.addEventListener("pointerdown", e => {
    if (!imgState.natW) return;
    try { imageStage.setPointerCapture(e.pointerId); } catch (err){}
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1){
      dragStart = { x: e.clientX, y: e.clientY, ix: imgState.x, iy: imgState.y };
      imageStage.classList.add("dragging");
    } else if (pointers.size === 2){
      const pts = Array.from(pointers.values());
      pinch = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        zoom: imgState.zoom,
        mx: (pts[0].x + pts[1].x) / 2,
        my: (pts[0].y + pts[1].y) / 2,
        ox: imgState.x,
        oy: imgState.y
      };
      dragStart = null;
    }
  });

  imageStage.addEventListener("pointermove", e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1 && dragStart && imgState.zoom > 1){
      imgState.x = dragStart.ix + (e.clientX - dragStart.x);
      imgState.y = dragStart.iy + (e.clientY - dragStart.y);
      imgClampPan();
      imgApply();
    } else if (pointers.size === 2 && pinch){
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const mx = (pts[0].x + pts[1].x) / 2;
      const my = (pts[0].y + pts[1].y) / 2;
      imgState.x = pinch.ox + (mx - pinch.mx);
      imgState.y = pinch.oy + (my - pinch.my);
      imgSetZoom(pinch.zoom * (dist / pinch.dist), mx, my);
    }
  });

  function endPointer(e){
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0){
      dragStart = null;
      imageStage.classList.remove("dragging");
    }
  }
  imageStage.addEventListener("pointerup", endPointer);
  imageStage.addEventListener("pointercancel", endPointer);

  window.addEventListener("resize", () => {
    if (state.view === "image" && imgState.natW){
      imgFit();
      imgClampPan();
      imgApply();
    }
  });

  /* ============================================================
     PDF viewer
     ============================================================ */
  const pdfFrame = $("#pdfFrame");
  const pdfLoading = $("#pdfLoading");
  const pdfFallback = $("#pdfFallback");
  const pdfShell = $("#pdfShell");
  let pdfTimer = null;
  let pdfLoaded = false;

  function showPdfFallback(){
    pdfLoading.classList.add("hidden");
    pdfFallback.classList.add("show");
  }

  function loadPdf(src){
    clearTimeout(pdfTimer);
    pdfLoaded = false;
    pdfFallback.classList.remove("show");
    pdfLoading.classList.remove("hidden");
    pdfFrame.removeAttribute("src");

    if (navigator.pdfViewerEnabled === false){
      showPdfFallback();
      return;
    }
    pdfFrame.onload = function(){
      pdfLoaded = true;
      clearTimeout(pdfTimer);
      pdfLoading.classList.add("hidden");
      pdfFallback.classList.remove("show");
    };
    pdfFrame.onerror = showPdfFallback;
    pdfFrame.src = src + (src.indexOf("#") > -1 ? "" : "#view=FitH&toolbar=1&navpanes=0");
    pdfTimer = setTimeout(() => { if (!pdfLoaded) showPdfFallback(); }, 6000);
  }

  $("#pdfFull").addEventListener("click", () => toggleFullscreen(pdfShell));
  window.addEventListener("beforeunload", () => clearTimeout(pdfTimer));

  /* ============================================================
     Keyboard shortcuts (never while typing)
     ============================================================ */
  document.addEventListener("keydown", e => {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const view = state.view;
    if (view !== "video" && view !== "audio") return;
    const media = view === "video" ? video : audioEl;
    const key = e.key;
    if (key === " " || key === "Spacebar" || key === "k" || key === "K"){
      e.preventDefault();
      if (view === "video") vToggle(); else aToggle();
    } else if (key === "ArrowLeft" || key === "ArrowRight"){
      e.preventDefault();
      const delta = key === "ArrowLeft" ? -5 : 5;
      if (isFinite(media.duration)) media.currentTime = clamp((media.currentTime || 0) + delta, 0, media.duration);
    } else if (key === "ArrowUp" || key === "ArrowDown"){
      e.preventDefault();
      const step = key === "ArrowUp" ? 0.1 : -0.1;
      media.volume = clamp((media.volume || 0) + step, 0, 1);
      if (media.volume > 0) media.muted = false;
      if (view === "video") vSyncVolume(); else aSyncVolume();
    } else if (key === "m" || key === "M"){
      e.preventDefault();
      media.muted = !media.muted;
      if (view === "video") vSyncVolume(); else aSyncVolume();
    } else if ((key === "f" || key === "F") && view === "video"){
      e.preventDefault();
      toggleFullscreen(videoShell);
    }
  });

  /* ============================================================
     Init
     ============================================================ */
  function init(){
    // Header / share defaults
    shareUrl.value = state.onlineUrl;
    $("#shareUrl").addEventListener("click", function(){ this.select(); });

    // Sync volume UI
    vSyncVolume();
    aSyncVolume();
    vSyncPlay();

    // Hide subtitle control until real tracks exist
    $("#vSubs").hidden = true;

    // Ads: remove empty slots (production rules)
    $$("[data-ad-slot]").forEach(slot => {
      if (!slot.querySelector("img, iframe, .ad-demo") && !slot.textContent.trim()) slot.remove();
    });

    openDemo("video");
  }

  init();
})();
