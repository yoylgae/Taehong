// PDF 도구 — 모든 처리는 브라우저 안에서 (pdf-lib: 편집·합치기·나누기, pdf.js: 미리보기·JPG 변환)
const $ = s => document.querySelector(s);
const { PDFDocument, degrees } = PDFLib;
pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";

const files = [];   // {name, kind:'pdf'|'img', bytes, js?(pdf.js 문서), lib?(pdf-lib 문서), img?{w,h,type,url}}
let pages = [];     // {id, f(파일 번호), i(페이지 번호), rot, sel}
let seq = 0;

const toast = (m, ms = 2600) => { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); };
const busy = t => { $("#busy-t").textContent = t || "처리 중…"; $("#busy").hidden = !t; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const base = n => n.replace(/\.[^.]+$/, "");

/* ── 파일 넣기 ── */
async function addFiles(list) {
  list = [...list]; if (!list.length) return;
  busy("파일 읽는 중…");
  let added = 0;
  for (const f of list) {
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
      if (isPdf) {
        const js = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
        const fi = files.push({ name: f.name, kind: "pdf", bytes, js }) - 1;
        for (let i = 0; i < js.numPages; i++) pages.push({ id: ++seq, f: fi, i, rot: 0, sel: false });
        added += js.numPages;
      } else if (f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)) {
        const img = await loadImage(f);
        const fi = files.push({ name: f.name, kind: "img", ...img }) - 1;
        pages.push({ id: ++seq, f: fi, i: 0, rot: 0, sel: false }); added++;
      } else toast(`${f.name}: PDF나 사진 파일만 넣을 수 있습니다`);
    } catch (e) {
      console.error(e);
      toast(/password/i.test(e?.name + e?.message) ? `${f.name}: 암호가 걸린 PDF는 열 수 없습니다` : `${f.name}: 파일을 읽지 못했습니다`);
    }
  }
  busy();
  if (!$("#o-name").value && files.length) $("#o-name").value = base(files[0].name) + (files.length > 1 ? "_합본" : "_편집");
  render();
  if (added) toast(`${added}페이지를 넣었습니다`);
}
// 사진: JPG·PNG 는 그대로, 그 밖(webp 등)은 JPG 로 바꿔 둠. 휴대폰 사진의 EXIF 회전은 브라우저가 반영해 그린 것으로 맞춤
async function loadImage(f) {
  const url = URL.createObjectURL(f);
  const el = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const w = el.naturalWidth, h = el.naturalHeight;
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(el, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.92));
  const isPng = /png/i.test(f.type) || /\.png$/i.test(f.name);
  const bytes = isPng ? new Uint8Array(await f.arrayBuffer()) : new Uint8Array(await blob.arrayBuffer());
  return { bytes, img: { w, h, type: isPng ? "png" : "jpg", url } };
}

/* ── 화면 ── */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); drawThumb(e.target); } }), { rootMargin: "300px" });
function render() {
  const has = pages.length > 0;
  $("#work").hidden = $("#outs").hidden = !has;
  const ns = pages.filter(p => p.sel).length;
  $("#cnt").textContent = `${pages.length}페이지` + (ns ? ` · ${ns}개 선택` : "");
  const grid = $("#grid"), keep = new Map([...grid.children].map(n => [+n.dataset.id, n]));
  grid.innerHTML = "";
  pages.forEach((p, k) => {
    let n = keep.get(p.id);
    if (!n) {
      n = document.createElement("div"); n.className = "pg"; n.dataset.id = p.id;
      n.innerHTML = `<span class="ck">✓</span><div class="acts"><button data-a="view" title="크게 보기">🔍</button><button data-a="rl" title="왼쪽 회전">↺</button><button data-a="rr" title="오른쪽 회전">↻</button><button data-a="del" title="삭제">✕</button></div><div class="th"><div class="ph"></div></div><div class="ft"><span class="n"></span><span class="src"></span></div>`;
      io.observe(n);
    }
    const f = files[p.f];
    n.classList.toggle("sel", p.sel);
    n.querySelector(".n").textContent = k + 1;
    n.querySelector(".src").textContent = f.kind === "pdf" ? `${base(f.name)} p${p.i + 1}` : base(f.name);
    n.querySelector(".src").title = f.name;
    const t = n.querySelector(".th canvas,.th img"); if (t) t.style.transform = `rotate(${p.rot}deg)`;
    grid.append(n);
  });
}
async function drawThumb(n) {
  const p = pages.find(x => x.id === +n.dataset.id); if (!p) return;
  const f = files[p.f], th = n.querySelector(".th");
  let el;
  if (f.kind === "img") { el = new Image(); el.src = f.img.url; }
  else {
    const pg = await f.js.getPage(p.i + 1), v0 = pg.getViewport({ scale: 1 }), s = Math.min(1.4, 300 / Math.max(v0.width, v0.height));
    const v = pg.getViewport({ scale: s }); el = document.createElement("canvas"); el.width = v.width; el.height = v.height;
    await pg.render({ canvasContext: el.getContext("2d"), viewport: v }).promise;
  }
  el.style.transform = `rotate(${p.rot}deg)`; th.innerHTML = ""; th.append(el);
}

/* ── 선택·편집 ── */
const target = () => { const s = pages.filter(p => p.sel); return s.length ? s : pages; };
$("#grid").addEventListener("click", e => {
  const n = e.target.closest(".pg"); if (!n) return;
  const p = pages.find(x => x.id === +n.dataset.id), a = e.target.closest("[data-a]")?.dataset.a;
  if (a === "view") return view(pages.indexOf(p));
  if (a === "rl" || a === "rr") { p.rot = (p.rot + (a === "rr" ? 90 : 270)) % 360; return render(); }
  if (a === "del") { pages = pages.filter(x => x !== p); return render(); }
  if (e.shiftKey && render.last != null) { const [a1, b1] = [render.last, pages.indexOf(p)].sort((x, y) => x - y); for (let k = a1; k <= b1; k++) pages[k].sel = true; }
  else p.sel = !p.sel;
  render.last = pages.indexOf(p); render();
});
Sortable.create($("#grid"), { animation: 150, ghostClass: "ghost", delay: 180, delayOnTouchOnly: true, filter: "button", preventOnFilter: false,
  onEnd: () => { const ord = [...$("#grid").children].map(n => +n.dataset.id); pages.sort((a, b) => ord.indexOf(a.id) - ord.indexOf(b.id)); render(); } });
$("#b-all").onclick = () => { pages.forEach(p => p.sel = true); render(); };
$("#b-none").onclick = () => { pages.forEach(p => p.sel = false); render(); };
$("#b-rl").onclick = () => { target().forEach(p => p.rot = (p.rot + 270) % 360); render(); };
$("#b-rr").onclick = () => { target().forEach(p => p.rot = (p.rot + 90) % 360); render(); };
$("#b-del").onclick = () => { const s = pages.filter(p => p.sel); if (!s.length) return toast("지울 페이지를 먼저 고르세요"); pages = pages.filter(p => !p.sel); render(); toast(`${s.length}페이지를 지웠습니다`); };
$("#b-clear").onclick = () => { if (!confirm("넣은 파일을 모두 비울까요?")) return; pages = []; files.length = 0; $("#o-name").value = ""; render(); };
// "1-3, 5" → 번호 목록 (1부터)
function parseRange(s, max) {
  const out = [];
  for (const part of String(s).split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d*))?$/.exec(part); if (!m) throw new Error(`'${part}' 를 알아볼 수 없습니다`);
    const a = +m[1], b = m[2] === undefined ? a : m[2] === "" ? max : +m[2];
    if (a < 1 || b > max || a > b) throw new Error(`${part}: 1~${max} 사이로 넣어 주세요`);
    for (let k = a; k <= b; k++) out.push(k);
  }
  return out;
}
$("#b-rng").onclick = () => { try { const ks = parseRange($("#rng").value, pages.length); pages.forEach((p, k) => p.sel = ks.includes(k + 1)); render(); } catch (e) { toast(e.message); } };
$("#rng").onkeydown = e => { if (e.key === "Enter") $("#b-rng").click(); };

/* ── 크게 보기 ── */
let vk = 0;
async function view(k) {
  vk = Math.max(0, Math.min(pages.length - 1, k)); const p = pages[vk];
  $("#v-t").textContent = `${vk + 1} / ${pages.length}`; $("#viewer").hidden = false;
  const blob = await pageJpg(p, 130); $("#v-img").src = URL.createObjectURL(blob);
}
$("#v-x").onclick = () => $("#viewer").hidden = true;
$("#v-prev").onclick = () => view(vk - 1); $("#v-next").onclick = () => view(vk + 1);
addEventListener("keydown", e => { if ($("#viewer").hidden) return; if (e.key === "Escape") $("#v-x").click(); if (e.key === "ArrowLeft") view(vk - 1); if (e.key === "ArrowRight") view(vk + 1); });

/* ── 만들기 ── */
async function libDoc(f) { return f.lib ||= await PDFDocument.load(f.bytes, { ignoreEncryption: true }); }
async function buildPdf(list) {
  const out = await PDFDocument.create(), fit = $("#o-fit").value, emb = new Map();
  for (const p of list) {
    const f = files[p.f];
    if (f.kind === "pdf") {
      const [cp] = await out.copyPages(await libDoc(f), [p.i]);
      cp.setRotation(degrees((cp.getRotation().angle + p.rot) % 360)); out.addPage(cp);
    } else {
      let im = emb.get(p.f); if (!im) { im = f.img.type === "png" ? await out.embedPng(f.bytes) : await out.embedJpg(f.bytes); emb.set(p.f, im); }
      let W, H, w = f.img.w, h = f.img.h;
      if (fit === "a4") {
        [W, H] = w > h ? [841.89, 595.28] : [595.28, 841.89];   // 사진 모양대로 A4 가로/세로 (회전은 페이지 회전으로)
        const m = 18, s = Math.min((W - m * 2) / w, (H - m * 2) / h); w *= s; h *= s;
      } else { w = w * 72 / 96; h = h * 72 / 96; W = w; H = h; }
      const pg = out.addPage([W, H]); pg.drawImage(im, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h }); if (p.rot) pg.setRotation(degrees(p.rot));
    }
  }
  return out.save();
}
async function pageJpg(p, dpi) {
  const f = files[p.f]; let c;
  if (f.kind === "pdf") {
    const pg = await f.js.getPage(p.i + 1), v = pg.getViewport({ scale: dpi / 72, rotation: (pg.rotate + p.rot) % 360 });
    c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: v }).promise;
  } else {
    const el = new Image(); el.src = f.img.url; await el.decode();
    const sw = p.rot % 180 !== 0; c = document.createElement("canvas"); c.width = sw ? f.img.h : f.img.w; c.height = sw ? f.img.w : f.img.h;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.translate(c.width / 2, c.height / 2); g.rotate(p.rot * Math.PI / 180); g.drawImage(el, -f.img.w / 2, -f.img.h / 2);
  }
  return new Promise(r => c.toBlob(r, "image/jpeg", 0.9));
}
function save(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const outName = () => ($("#o-name").value.trim() || "문서").replace(/[\\/:*?"<>|]/g, "_");
const run = (t, fn) => async () => { if (!pages.length) return; busy(t); try { await fn(); } catch (e) { console.error(e); toast("실패: " + (e.message || e)); } finally { busy(); } };

$("#b-pdf").onclick = run("PDF 만드는 중…", async () => {
  const list = target(); save(new Blob([await buildPdf(list)], { type: "application/pdf" }), outName() + ".pdf");
  toast(`${list.length}페이지 PDF를 받았습니다`);
});
$("#o-split").onchange = () => { $("#o-rw").hidden = $("#o-split").value !== "ranges"; $("#o-nw").hidden = $("#o-split").value !== "every"; };
$("#b-split").onclick = run("나누는 중…", async () => {
  const list = target(), mode = $("#o-split").value, groups = [];
  if (mode === "each") list.forEach((p, k) => groups.push({ ps: [p], tag: `p${k + 1}` }));
  if (mode === "every") { const n = Math.max(1, +$("#o-n").value || 1); for (let k = 0; k < list.length; k += n) groups.push({ ps: list.slice(k, k + n), tag: `p${k + 1}-${Math.min(k + n, list.length)}` }); }
  if (mode === "ranges") for (const r of $("#o-ranges").value.split(";").map(s => s.trim()).filter(Boolean)) { const ks = parseRange(r, list.length); groups.push({ ps: ks.map(k => list[k - 1]), tag: "p" + r.replace(/\s+/g, "") }); }
  if (!groups.length) throw new Error("나눌 범위를 넣어 주세요 (예: 1-3; 4-6)");
  if (groups.length === 1) return save(new Blob([await buildPdf(groups[0].ps)], { type: "application/pdf" }), `${outName()}_${groups[0].tag}.pdf`);
  const zip = new JSZip(); let k = 0;
  for (const g of groups) { busy(`나누는 중… ${++k}/${groups.length}`); zip.file(`${outName()}_${String(k).padStart(2, "0")}_${g.tag}.pdf`, await buildPdf(g.ps)); }
  save(await zip.generateAsync({ type: "blob" }), `${outName()}_나눔.zip`); toast(`${groups.length}개 PDF로 나눴습니다`);
});
$("#b-jpg").onclick = run("JPG 만드는 중…", async () => {
  const list = target(), dpi = +$("#o-dpi").value;
  if (list.length === 1) return save(await pageJpg(list[0], dpi), `${outName()}.jpg`);
  const zip = new JSZip(); let k = 0;
  for (const p of list) { busy(`JPG 만드는 중… ${++k}/${list.length}`); zip.file(`${outName()}_${String(k).padStart(3, "0")}.jpg`, await pageJpg(p, dpi)); }
  save(await zip.generateAsync({ type: "blob" }), `${outName()}_JPG.zip`); toast(`${list.length}장을 JPG로 받았습니다`);
});

/* ── 끌어 놓기 ── */
$("#file").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
$("#file2").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
const drop = $("#drop");
["dragenter", "dragover"].forEach(t => document.addEventListener(t, e => { if (e.dataTransfer?.types?.includes("Files")) { e.preventDefault(); drop.classList.add("over"); } }));
["dragleave", "drop"].forEach(t => document.addEventListener(t, e => { if (t === "dragleave" && e.relatedTarget) return; drop.classList.remove("over"); }));
document.addEventListener("drop", e => { if (!e.dataTransfer?.files?.length) return; e.preventDefault(); addFiles(e.dataTransfer.files); });
