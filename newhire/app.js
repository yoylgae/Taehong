// 신규채용자 관리 (S-on, 비밀번호 보호) — skeprules 제출본 열람·처리 현황·원청 양식 인쇄·명단 엑셀
import { sb, esc, toast } from "../lib/db.js";
import { fillWorkbook, addSigns, renderSheet } from "./form.js";
const $ = s => document.querySelector(s);
const ST = [["edu", "신규교육", "ck"], ["msds", "MSDS", "ck"], ["checkup", "건강검진", ["미정", "예약", "완료", "제외(단기)"]], ["ppe", "보호구", "ck"], ["ansim", "안심앱", "ck"], ["seis", "출입등록", "ck"]];
let rows = [], code = "";

async function loadCode() {
  try { const q = qrcode(0, "M"); q.addData("https://skeprules.vercel.app/?tab=new"); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2 }); $("#qr").title = "누르면 출력용 안내문"; $("#qr").onclick = () => $("#b-poster").click(); } catch {}
}
/* ── QR 안내문 (출력용) ── */
const NEW_URL = "https://skeprules.vercel.app/?tab=new";
const qrSvg = () => { const q = qrcode(0, "H"); q.addData(NEW_URL); q.make(); return q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); };
function poster(small) {
  return `<div class="pst${small ? " sm" : ""}">
    <div class="pst-top"><img src="/shinbo-mark.svg" alt=""><span>(주)신보 · 안전보건</span></div>
    <div class="pst-new">🆕 처음 오신 분</div>
    <h1>신규 채용자<br><em>안전교육 문진표</em> 작성</h1>
    <p class="pst-sub">안전준수 서약서 · 건강문진표 · 근골격계 조사표</p>
    <div class="pst-qr"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>${qrSvg()}<div class="pst-cam">📱 휴대폰 카메라로 찍으세요</div></div>
    <ol class="pst-steps"><li><b>1</b><span>📷</span>카메라로<br>QR 찍기</li><li><b>2</b><span>✍️</span>서약·건강문진<br>작성 (약 10분)</li><li><b>3</b><span>🖊</span>손가락 서명 후<br>제출</li></ol>
    <p class="pst-lang">New worker? Scan to fill in the safety form · 新员工请扫码填写 · Người lao động mới: quét mã để điền</p>
    <div class="pst-foot"><span>QR이 안 되면 <b>skeprules.vercel.app</b> → <b>🆕 신규 채용자</b></span><span>모르는 항목은 안전담당자에게 물어보세요</span></div>
  </div>`;
}
function drawPoster() { const n = +$("#pv-size").value; $("#pv-sheet").className = "sheet n" + n; $("#pv-sheet").innerHTML = n === 1 ? poster(false) : Array(4).fill(poster(true)).join(""); }
$("#b-poster").onclick = () => { drawPoster(); $("#pv").hidden = false; document.body.classList.add("pv-open"); };
$("#pv-size").onchange = drawPoster;
$("#pv-x").onclick = () => { $("#pv").hidden = true; document.body.classList.remove("pv-open"); };
$("#pv-print").onclick = () => window.print();

$("#b-share").onclick = () => {
  const t = `[신규채용자 서약서·건강문진 작성 안내]\n1. 휴대폰으로 https://skeprules.vercel.app/?tab=new 접속\n2. 첫 화면 "🆕 신규 채용자" 누르기\n3. 인적사항 → 서약 → 동의 → 건강문진 → 근골격계 → 보호구·서명 순서로 작성 후 제출\n※ 작성한 내용은 현장 안전관리자만 봅니다.`;
  navigator.clipboard?.writeText(t).then(() => toast("복사했습니다 — 카톡에 붙여넣으세요"), () => prompt("복사해서 쓰세요", t));
};

async function load() {
  let q = sb.from("newhire").select("id,created_at,name,company,job,birth,phone,data,status,memo").order("created_at", { ascending: false }).limit(1000);
  const days = +$("#f-range").value; if (days) q = q.gte("created_at", new Date(Date.now() - days * 864e5).toISOString());
  const { data, error } = await q;
  if (error) { $("#tbl tbody").innerHTML = `<tr><td colspan="12" class="err">불러오지 못했습니다: ${esc(error.message)}</td></tr>`; return; }
  rows = data; render();
}
function flags(r) {
  const d = r.data || {}, f = [];
  if (d.age >= 65) f.push(["65세↑", ""]); else if (d.age >= 60) f.push(["60세↑", "y"]);
  const hiBp = (+d.bp_sys >= 145) || (+d.bp_dia >= 100) || (d.cardio || []).includes("고혈압");
  if (hiBp) f.push(["고혈압", ""]);
  const cv = (d.cardio || []).filter(x => x !== "없음" && x !== "고혈압"); if (cv.length) f.push([cv.slice(0, 2).join("·"), ""]);
  if (d.pain_yn === "예") f.push(["통증", "y"]);
  if ((d.msk || []).some(x => x !== "없음")) f.push(["근골격", "y"]);
  if (d.foreign === "예") f.push(["외국인", "b"]);
  if (d.avoid === "있음") f.push(["피할작업", "y"]);
  if (d.c_privacy === "동의 안함" || d.c_sensitive === "동의 안함") f.push(["동의거부", "b"]);
  return f;
}
const stVal = (r, k) => { const s = r.status || {}; if (k in s) return s[k]; if (k === "msds") return !!r.data?.msds; if (k === "ppe") return (r.data?.ppe || []).length > 0; return k === "checkup" ? "미정" : false; };
const done = r => ST.every(([k, , t]) => t === "ck" ? stVal(r, k) : stVal(r, k) !== "미정");
function render() {
  const kw = $("#q").value.trim(), todo = $("#f-todo").checked;
  const list = rows.filter(r => (!kw || `${r.name} ${r.company} ${r.job}`.includes(kw)) && (!todo || !done(r)));
  $("#sum").textContent = `${list.length}명 · 처리 끝 ${list.filter(done).length}명`;
  $("#tbl tbody").innerHTML = list.length ? list.map(r => {
    const d = r.data || {}, dt = new Date(r.created_at);
    return `<tr data-id="${r.id}" class="${done(r) ? "done" : ""}"><td>${dt.getMonth() + 1}/${dt.getDate()}</td>
      <td class="nm"><b>${esc(r.name)}</b><small>${esc(r.phone)}</small></td><td>${esc(r.company)}<br><span class="muted small">${esc(r.job)}</span></td><td>${d.age ?? "-"}</td>
      <td>${flags(r).map(([t, c]) => `<span class="flag ${c}">${esc(t)}</span>`).join("") || '<span class="muted small">-</span>'}</td>
      ${ST.map(([k, , t]) => `<td>${t === "ck" ? `<input type="checkbox" data-s="${k}" ${stVal(r, k) ? "checked" : ""}>` : `<select data-s="${k}">${t.map(o => `<option ${stVal(r, k) === o ? "selected" : ""}>${o}</option>`).join("")}</select>`}</td>`).join("")}
      <td><button class="btn sm" data-x="print">📄 양식 보기</button> <button class="btn sm" data-x="xlsx">⬇ 엑셀</button> <button class="btn sm danger" data-x="del">삭제</button></td></tr>`;
  }).join("") : `<tr><td colspan="12" class="muted" style="text-align:center;padding:30px">아직 제출한 사람이 없습니다. 위 코드와 주소를 신규 근로자에게 알려 주세요.</td></tr>`;
}
$("#tbl").addEventListener("change", async e => {
  const i = e.target.closest("[data-s]"); if (!i) return;
  const r = rows.find(x => x.id == i.closest("tr").dataset.id), v = i.type === "checkbox" ? i.checked : i.value;
  const status = { ...(r.status || {}), [i.dataset.s]: v };
  const { error } = await sb.from("newhire").update({ status }).eq("id", r.id);
  if (error) return toast("저장 실패: " + error.message);
  r.status = status; i.closest("tr").classList.toggle("done", done(r)); $("#sum").textContent = $("#sum").textContent.replace(/처리 끝 \d+/, "처리 끝 " + rows.filter(done).length);
});
$("#tbl").addEventListener("click", async e => {
  const b = e.target.closest("[data-x]"); if (!b) return;
  const r = rows.find(x => x.id == b.closest("tr").dataset.id);
  if (b.dataset.x === "del") {
    if (!confirm(`${r.name}님의 서약서·건강문진 기록을 완전히 지울까요? 되돌릴 수 없습니다.`)) return;
    const { error } = await sb.from("newhire").delete().eq("id", r.id); if (error) return toast("삭제 실패: " + error.message);
    rows = rows.filter(x => x !== r); render(); toast("지웠습니다");
  }
  if (b.dataset.x === "print") openForm(r.id);
  if (b.dataset.x === "xlsx") downloadXlsx(r).catch(e => toast(e.message));
});
["#q", "#f-todo"].forEach(s => $(s).oninput = render); $("#f-range").onchange = load;

/* 원청 양식(엑셀 원본) 그대로 채워서 보기·인쇄·엑셀 받기 */
let tplBuf = null;
async function filledBook(r) {
  if (!window.ExcelJS) throw new Error("엑셀 도구를 불러오지 못했습니다");
  if (!tplBuf) {
    const { data, error } = await sb.from("form_tpl").select("b64").eq("key", "newhire").single();
    if (error || !data) throw new Error("원본 양식을 불러오지 못했습니다");
    tplBuf = Uint8Array.from(atob(data.b64), c => c.charCodeAt(0));
  }
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(tplBuf.slice().buffer);
  const signs = fillWorkbook(wb, r);
  if (r.sign) { const m = /^data:image\/(\w+);base64,(.*)$/.exec(r.sign); if (m) addSigns(wb, signs, wb.addImage({ base64: m[2], extension: m[1] === "jpeg" ? "jpeg" : "png" })); }
  return { wb, signs };
}
const fileName = r => `11. 신규채용자 안전보건교육_${r.name}_${(r.data?.submitted || r.created_at).slice(0, 10)}.xlsx`;
async function downloadXlsx(r) {
  const { wb } = await filledBook(r), buf = await wb.xlsx.writeBuffer();
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  a.download = fileName(r); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
let cur = null;
async function openForm(id) {
  const { data: r, error } = await sb.from("newhire").select("*").eq("id", id).single(); if (error) return toast(error.message);
  cur = r; $("#fv-t").textContent = `${r.name} · 신규채용자 안전보건교육 양식`; $("#fv-body").innerHTML = '<p class="muted" style="padding:30px;text-align:center">원본 양식에 채우는 중…</p>'; $("#fv").hidden = false; document.body.classList.add("fv-open");
  try {
    const { wb, signs } = await filledBook(r), [s1, s2] = wb.worksheets;
    const pages = [renderSheet(wb, s1, signs, null, 1, 51), renderSheet(wb, s1, signs, null, 52, 100), renderSheet(wb, s2, signs, null, 1, 47)];
    $("#fv-body").innerHTML = pages.map(h => `<div class="fpg">${h}</div>`).join("");
    fitPages();
  } catch (e) { $("#fv-body").innerHTML = `<p style="padding:30px;color:#b91c1c">${esc(e.message)}</p>`; }
}
function fitPages() {
  const W = $("#fv-body").clientWidth - 24;
  document.querySelectorAll("#fv .xw").forEach(x => { x.style.zoom = Math.min(1, W / x.querySelector("table").offsetWidth); });
}
addEventListener("resize", () => { if (!$("#fv").hidden) fitPages(); });
$("#fv-x").onclick = () => { $("#fv").hidden = true; document.body.classList.remove("fv-open"); };
$("#fv-dl").onclick = () => cur && downloadXlsx(cur).catch(e => toast(e.message));
// A4(여백 10mm) 한 장에 맞춤: 190mm×277mm ≈ 718×1046px — 버튼·Ctrl+P 모두
function fitPrint() { document.querySelectorAll("#fv .xw").forEach(x => { const t = x.querySelector("table"); x.style.zoom = Math.min(718 / t.offsetWidth, 1040 / t.offsetHeight); }); }
addEventListener("beforeprint", () => { if (!$("#fv").hidden) fitPrint(); });
addEventListener("afterprint", () => { if (!$("#fv").hidden) fitPages(); });
$("#fv-print").onclick = async () => {
  await Promise.all([...document.querySelectorAll("#fv img")].map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; })));
  window.print();
};

/* 명단 엑셀 (신규교육 신청서·출입인원 관리용) */
$("#b-xlsx").onclick = () => {
  if (!window.XLSX) return toast("엑셀 도구를 불러오지 못했습니다");
  const out = rows.map(r => { const d = r.data || {}; return { 제출일: r.created_at.slice(0, 10), 성명: r.name, 회사: r.company, 직종: r.job, 생년월일: r.birth || "", 나이: d.age ?? "", 연락처: r.phone, 혈액형: d.blood || "", 국적: d.foreign === "예" ? d.nation || "외국인" : "한국", 기초교육이수일: d.basic_edu || "", 확인필요: flags(r).map(x => x[0]).join(", "), 신규교육: stVal(r, "edu") ? "O" : "", MSDS교육: stVal(r, "msds") ? "O" : "", 건강검진: stVal(r, "checkup"), 보호구: stVal(r, "ppe") ? "O" : "", 안심앱: stVal(r, "ansim") ? "O" : "", 출입등록: stVal(r, "seis") ? "O" : "" }; });
  const ws = XLSX.utils.json_to_sheet(out), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "신규채용자");
  XLSX.writeFile(wb, `신규채용자_명단_${new Date().toISOString().slice(2, 10).replace(/-/g, "")}.xlsx`);
};

loadCode(); load();
