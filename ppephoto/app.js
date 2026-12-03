// 보호구 착용 확인 사진대지 (S-on) — skeprules 제출본 → 원청 양식(A4) 인쇄 · PPTX
import { sb, esc, toast } from "../lib/db.js";
const $ = s => document.querySelector(s);
const SLOTS = [["mask", "①  방진마스크", 1], ["ear", "②  귀마개", 1], ["goggle", "③  보안경", 1], ["glove", "④  협착 · 진동 방지 장갑", 0]];
const URL_PPE = "https://skeprules.vercel.app/?tab=ppe";
let rows = [], hires = [];
const ymd = t => { const d = new Date(new Date(t).getTime() + 9 * 3600e3); return d.toISOString().slice(0, 10); };
const md = t => ymd(t).slice(5).replace("-", "/");
const daysBetween = (a, b) => Math.floor((new Date(ymd(b)) - new Date(ymd(a))) / 864e5);
const norm = s => String(s || "").replace(/\s+/g, "");

$("#b-qr").onclick = () => navigator.clipboard?.writeText(`[보호구 착용 확인 사진대지 제출 안내]\n투입 1주일 안에 휴대폰으로 작성해 주세요.\n${URL_PPE}\n① 방진마스크 ② 귀마개 ③ 보안경 착용 사진(얼굴이 보이게) + ④ 협착·진동 방지 장갑(해당 작업 시) + 본인 서명`).then(() => toast("복사했습니다 — 카톡에 붙여넣으세요"));

async function load() {
  let q = sb.from("ppe_photo").select("id,created_at,name,company,job,photos,glove_na,sign,status,memo").order("created_at", { ascending: false }).limit(500);
  const days = +$("#f-range").value; if (days) q = q.gte("created_at", new Date(Date.now() - days * 864e5).toISOString());
  const [{ data, error }, nh] = await Promise.all([q, sb.from("newhire").select("id,created_at,name,company,job").gte("created_at", new Date(Date.now() - 60 * 864e5).toISOString()).order("created_at", { ascending: false })]);
  if (error) { $("#tbl tbody").innerHTML = `<tr><td colspan="8" class="err">불러오지 못했습니다: ${esc(error.message)}</td></tr>`; return; }
  rows = data || []; hires = nh.data || [];
  render();
}
// 투입일 = 신규채용자 문진표 제출일 (이름이 같은 가장 최근 것)
const hireOf = r => hires.find(h => norm(h.name) === norm(r.name) && new Date(h.created_at) <= new Date(new Date(r.created_at).getTime() + 864e5)) || hires.find(h => norm(h.name) === norm(r.name));
function render() {
  const s = $("#q").value.trim(), todo = $("#f-todo").checked;
  const list = rows.filter(r => (!s || [r.name, r.company, r.job].join(" ").includes(s)) && (!todo || !r.status?.hq));
  $("#sum").textContent = `${list.length}명 · 원청 제출 ${list.filter(r => r.status?.hq).length}명`;
  $("#tbl tbody").innerHTML = list.length ? list.map(r => {
    const h = hireOf(r), dd = h ? daysBetween(h.created_at, r.created_at) : null;
    const dl = h ? `<span class="dl ${dd <= 7 ? "ok" : "late"}">${md(h.created_at)} 투입 · ${dd <= 7 ? `${dd}일째 제출` : `${dd}일째 (기한 지남)`}</span>` : `<span class="dl na">문진표 기록 없음</span>`;
    return `<tr data-id="${r.id}"><td><input type="checkbox" class="ck"></td><td>${md(r.created_at)}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.company || "")}<br><small class="muted">${esc(r.job || "")}</small></td>
      <td><div class="thumbs">${SLOTS.map(([k]) => r.photos?.[k] ? `<img src="${r.photos[k]}" alt="">` : `<i>${k === "glove" && r.glove_na ? "해당<br>없음" : "-"}</i>`).join("")}</div></td>
      <td>${dl}</td><td><label class="small"><input type="checkbox" class="hq" ${r.status?.hq ? "checked" : ""}> ${r.status?.hq ? md(r.status.hq) : "제출"}</label></td>
      <td class="nowrap"><button class="btn sm" data-x="view">📄 보기·인쇄</button> <button class="btn sm" data-x="pptx">⬇ PPTX</button> <button class="btn sm danger" data-x="del">삭제</button></td></tr>`;
  }).join("") : `<tr><td colspan="8" class="muted" style="text-align:center;padding:24px">아직 제출한 사람이 없습니다. '작성 주소 복사'로 근로자에게 보내세요.</td></tr>`;
  // 아직 안 낸 사람: 최근 신규채용자 중 사진대지 없는 사람
  const done = new Set(rows.map(r => norm(r.name)));
  const miss = hires.filter((h, i) => !done.has(norm(h.name)) && hires.findIndex(x => norm(x.name) === norm(h.name)) === i).map(h => ({ h, d: daysBetween(h.created_at, new Date()) })).filter(x => x.d <= 21);
  $("#miss").hidden = !miss.length;
  $("#miss-list").innerHTML = miss.map(({ h, d }) => `<div class="mrow ${d > 7 ? "" : "warn"}"><b class="d">${d > 7 ? `D+${d - 7}` : `D-${7 - d}`}</b><span><b>${esc(h.name)}</b> · ${esc(h.company || "")} ${esc(h.job || "")}</span><span class="muted small" style="margin-left:auto">${md(h.created_at)} 투입${d > 7 ? " · 기한 지남 (투입 제한 대상)" : ""}</span></div>`).join("");
  $("#b-print-sel").disabled = true; $("#ck-all").checked = false;
}
$("#q").oninput = render; $("#f-todo").onchange = render; $("#f-range").onchange = load;
$("#ck-all").onchange = e => { document.querySelectorAll("#tbl .ck").forEach(c => c.checked = e.target.checked); selChg(); };
const selIds = () => [...document.querySelectorAll("#tbl .ck:checked")].map(c => +c.closest("tr").dataset.id);
const selChg = () => { const n = selIds().length; $("#b-print-sel").disabled = !n; $("#b-print-sel").textContent = n ? `🖨 선택 인쇄 (${n}명)` : "🖨 선택 인쇄"; };
$("#tbl").addEventListener("change", async e => {
  if (e.target.classList.contains("ck")) return selChg();
  if (!e.target.classList.contains("hq")) return;
  const r = rows.find(x => x.id === +e.target.closest("tr").dataset.id), status = { ...(r.status || {}), hq: e.target.checked ? new Date().toISOString() : null };
  const { error } = await sb.from("ppe_photo").update({ status }).eq("id", r.id); if (error) return toast(error.message);
  r.status = status; render();
});
$("#tbl").addEventListener("click", async e => {
  const b = e.target.closest("[data-x]"); if (!b) return;
  const r = rows.find(x => x.id === +b.closest("tr").dataset.id);
  if (b.dataset.x === "view") openView([r]);
  if (b.dataset.x === "pptx") pptx(r).catch(err => toast("만들기 실패: " + err.message));
  if (b.dataset.x === "del") {
    if (!confirm(`${r.name}님의 사진대지를 삭제할까요? 사진·서명이 모두 지워지고 되돌릴 수 없습니다.`)) return;
    const { error } = await sb.from("ppe_photo").delete().eq("id", r.id); if (error) return toast(error.message);
    rows = rows.filter(x => x !== r); render(); toast("삭제했습니다");
  }
});
$("#b-print-sel").onclick = () => openView(selIds().map(id => rows.find(r => r.id === id)));

/* ── A4 사진대지 (원본 PPT 좌표: EMU ÷ 36000 = mm) ── */
const mm = v => (v / 36000).toFixed(2) + "mm";
const box = (x, y, w, h) => `left:${mm(x)};top:${mm(y)};width:${mm(w)};height:${mm(h)}`;
const FR = [[411480, 2212848], [3895344, 2212848], [411480, 6167628], [3895344, 6167628]];
function sheet(r) {
  const slot = ([k, t, req], i) => {
    const [x, y] = FR[i], ph = r.photos?.[k];
    return `<div class="bar" style="${box(x, y, 3255264, 329184)}">${t}</div>
      <div class="badge ${req ? "r" : "g"}" style="${box(x + 2469024, y + 64008, 676656, 201168)}">${req ? "필수" : "해당 시"}</div>
      <div class="frame" style="${box(x, y + 329184, 3255264, 3396996)}">${ph ? `<img src="${ph}" alt="">` : (k === "glove" && r.glove_na ? "" : "사진 삽입")}</div>`;
  };
  return `<div class="a4">
    <div class="ttl" style="${box(411480, 384048, 4361688, 384048)}">개인 보호구 착용 확인 사진대지</div>
    <div class="site" style="${box(4794504, 420624, 2377440, 310896)}">용인 FAB 1기 지원시설 건설공사</div>
    <div class="rule" style="${box(411480, 859536, 6739128, 1)}"></div>
    <table style="${box(411480, 1024129, 6739128, 906272)}"><colgroup><col style="width:${mm(1234440)}"><col style="width:${mm(2148840)}"><col style="width:${mm(1234440)}"><col style="width:${mm(2121408)}"></colgroup>
      <tr style="height:${mm(439730)}"><td class="l">협력사 (Biz P.)</td><td>${esc(r.company || "")}</td><td class="l">공종 · 직종</td><td>${esc(r.job || "")}</td></tr>
      <tr style="height:${mm(466542)}"><td class="l">근로자 성명</td><td>${esc(r.name)}</td><td class="l">서&nbsp;&nbsp;&nbsp;&nbsp;명</td><td class="sgn">${r.sign ? `<img src="${r.sign}" alt="서명">` : ""}( 인 )</td></tr></table>
    ${SLOTS.map(slot).join("")}
    <div class="foot" style="${box(411480, 10012680, 6739128, 457200)}">상기 근로자는 지급받은 개인 보호구를 정상 착용하였음을 확인합니다.<br>※ 협착 · 진동 방지 장갑은 해당 작업 수행 시에만 첨부</div>
  </div>`;
}
let cur = [];
function openView(list) {
  cur = list.filter(Boolean); if (!cur.length) return;
  $("#fv-t").textContent = cur.length === 1 ? `${cur[0].name} · 보호구 착용 확인 사진대지` : `보호구 착용 확인 사진대지 ${cur.length}명`;
  $("#fv-pptx").hidden = cur.length !== 1;
  $("#fv-body").innerHTML = cur.map(sheet).join(""); $("#fv").hidden = false; document.body.classList.add("fv-open");
}
$("#fv-x").onclick = () => { $("#fv").hidden = true; document.body.classList.remove("fv-open"); };
$("#fv-print").onclick = async () => { await Promise.all([...document.querySelectorAll("#fv img")].map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; }))); window.print(); };
$("#fv-pptx").onclick = () => pptx(cur[0]).catch(err => toast("만들기 실패: " + err.message));

/* ── 원본 PPTX 에 채우기 ── */
let tpl = null;
const xmlEsc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const imgSize = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = no; i.src = src; });
async function pptx(r) {
  if (!tpl) { const { data, error } = await sb.from("form_tpl").select("b64").eq("key", "ppe_photo").single(); if (error || !data) throw new Error("원본 양식을 불러오지 못했습니다"); tpl = data.b64; }
  const zip = await JSZip.loadAsync(tpl, { base64: true });
  const SP = "ppt/slides/slide1.xml", RL = "ppt/slides/_rels/slide1.xml.rels", CT = "[Content_Types].xml";
  let s = await zip.file(SP).async("string"), rels = await zip.file(RL).async("string"), ct = await zip.file(CT).async("string");
  // 표의 빈 칸 3개: 협력사 → 공종·직종 → 성명 순서
  for (const v of [r.company, r.job, r.name]) s = s.replace("<a:t> </a:t>", `<a:t>${xmlEsc(v || "")}</a:t>`);
  let n = 0; const pics = [];
  const add = async (dataUrl, x, y, w, h, nm) => {
    const ext = dataUrl.startsWith("data:image/png") ? "png" : "jpeg", rid = "rIdP" + (++n), file = `ppe_${r.id}_${n}.${ext}`;
    zip.file("ppt/media/" + file, dataUrl.split(",")[1], { base64: true });
    rels = rels.replace("</Relationships>", `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${file}"/></Relationships>`);
    const [iw, ih] = await imgSize(dataUrl), k = Math.min(w / iw, h / ih), cw = Math.round(iw * k), ch = Math.round(ih * k);
    pics.push(`<p:pic><p:nvPicPr><p:cNvPr id="${200 + n}" name="${nm}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${Math.round(x + (w - cw) / 2)}" y="${Math.round(y + (h - ch) / 2)}"/><a:ext cx="${cw}" cy="${ch}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`);
  };
  let idx = 0;
  for (const [k, , ] of SLOTS) {
    const [x, y] = FR[idx++], ph = r.photos?.[k];
    if (ph || (k === "glove" && r.glove_na)) s = s.replace("<a:t>사진 삽입</a:t>", "<a:t></a:t>");   // 앞에서부터 차례로
    else s = s.replace("<a:t>사진 삽입</a:t>", "<a:t>사진_삽입_</a:t>");
    if (ph) await add(ph, x + 45720, y + 329184 + 45720, 3255264 - 91440, 3396996 - 91440, "사진 " + k);
  }
  s = s.replaceAll("<a:t>사진_삽입_</a:t>", "<a:t>사진 삽입</a:t>");
  if (r.sign) await add(r.sign, 5029200 + 91440, 1463859 + 45720, 1300000, 466542 - 91440, "서명");
  s = s.replace("</p:spTree>", pics.join("") + "</p:spTree>");
  if (!/Extension="jpeg"/i.test(ct)) ct = ct.replace("<Default ", '<Default Extension="jpeg" ContentType="image/jpeg"/><Default ');
  if (!/Extension="png"/i.test(ct)) ct = ct.replace("<Default ", '<Default Extension="png" ContentType="image/png"/><Default ');
  zip.file(SP, s); zip.file(RL, rels); zip.file(CT, ct);
  const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `보호구 착용 확인 사진대지_${r.name}_${ymd(r.created_at)}.pptx`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

load();
