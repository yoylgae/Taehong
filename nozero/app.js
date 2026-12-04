// 일일 무재해 확인서 (S-on) — skeprules 퇴근 서명 → 날짜별 확인서 A4 (한 장 40명: 1~20 | 21~40)
import { sb, esc, toast } from "../lib/db.js";
const $ = s => document.querySelector(s);
const URL_OK = "https://skeprules.vercel.app/?tab=ok";
const W = ["일", "월", "화", "수", "목", "금", "토"];
const kst = (t = Date.now()) => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const addDay = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dTxt = d => `${d.slice(0, 4)}. ${+d.slice(5, 7)}. ${+d.slice(8)}. (${W[new Date(d + "T00:00:00Z").getUTCDay()]})`;
const hm = t => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(11, 16);
// 서명은 PNG data URL 만 그림에 씀 (다른 값은 버림)
const signSrc = s => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s || "") ? s : "";
let rows = [], site = "", day = kst();

$("#b-copy").onclick = () => navigator.clipboard?.writeText(`[퇴근 무재해 서명 안내]\n매일 퇴근 전에 휴대폰으로 서명해 주세요. (처음 한 번만 이름 입력, 다음 날부터는 서명만)\n${URL_OK}`).then(() => toast("복사했습니다 — 카톡 단체방에 붙여넣으세요"));

async function loadSite() { const { data } = await sb.from("site_settings").select("site_name").eq("id", 1).maybeSingle(); site = data?.site_name || ""; }
async function load() {
  $("#d").value = day;
  const [{ data, error }, s] = await Promise.all([
    sb.from("daily_ok").select("id,created_at,work_date,name,company,job,ok,rest_ok,note,sign").eq("work_date", day).order("created_at"),
    sb.from("daily_ok").select("work_date,ok").gte("work_date", addDay(kst(), -13)),
  ]);
  if (error) { $("#tbl tbody").innerHTML = `<tr><td colspan="8" class="empty">불러오지 못했습니다: ${esc(error.message)}</td></tr>`; return; }
  rows = data || [];
  // 최근 14일 띠
  const cnt = {}, bad = {}; (s.data || []).forEach(r => { cnt[r.work_date] = (cnt[r.work_date] || 0) + 1; if (!r.ok) bad[r.work_date] = 1; });
  $("#strip").innerHTML = Array.from({ length: 14 }, (_, i) => addDay(kst(), i - 13)).map(d => `<button type="button" class="${d === day ? "on " : ""}${bad[d] ? "bad" : cnt[d] ? "has" : ""}" data-d="${d}" title="${dTxt(d)} · ${cnt[d] || 0}명"><small>${+d.slice(8)}<br>${W[new Date(d + "T00:00:00Z").getUTCDay()]}</small><b>${cnt[d] || "-"}</b></button>`).join("");
  $("#strip").querySelectorAll("button").forEach(b => b.onclick = () => { day = b.dataset.d; load(); });
  const badRows = rows.filter(r => !r.ok), noRest = rows.filter(r => !r.rest_ok);
  $("#alert").hidden = !badRows.length && !noRest.length;
  $("#alert").innerHTML = (badRows.length ? `<b>⚠ 사고·부상 있었다고 한 사람 ${badRows.length}명</b> — 확인 후 사고 보고 기준(24시간 내 본사 유선보고)에 따라 처리하세요.<ul>${badRows.map(r => `<li><b>${esc(r.name)}</b> (${esc(r.company)}) ${hm(r.created_at)} — ${esc(r.note || "")}</li>`).join("")}</ul>` : "")
    + (noRest.length ? `<div>휴게시간을 못 쉬었다고 한 사람 ${noRest.length}명: ${noRest.map(r => esc(r.name)).join(", ")}</div>` : "");
  $("#sum").textContent = `${dTxt(day)} · 서명 ${rows.length}명`;
  $("#b-print").disabled = !rows.length;
  $("#tbl tbody").innerHTML = rows.length ? rows.map((r, i) => `<tr class="${r.ok ? "" : "bad"}"><td>${i + 1}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.company)}${r.job ? ` · ${esc(r.job)}` : ""}</td><td>${hm(r.created_at)}</td>
    <td>${r.ok ? `<span class="dl ok">무재해</span>` : `<span class="dl late" title="${esc(r.note || "")}">사고 있음</span>`}</td><td>${r.rest_ok ? `<span class="dl ok">확인</span>` : `<span class="dl late">못 쉼</span>`}</td>
    <td>${signSrc(r.sign) ? `<img class="sg" src="${signSrc(r.sign)}" alt="서명">` : ""}</td><td><button class="btn sm danger" data-del="${r.id}">삭제</button></td></tr>`).join("")
    : `<tr><td colspan="8" class="empty">이 날짜에 서명한 사람이 없습니다.</td></tr>`;
  $("#tbl").querySelectorAll("[data-del]").forEach(b => b.onclick = async () => {
    const r = rows.find(x => x.id == b.dataset.del); if (!confirm(`${r.name}님의 ${dTxt(day)} 서명을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    const { error } = await sb.from("daily_ok").delete().eq("id", r.id); if (error) return toast("삭제 실패: " + error.message); toast("삭제했습니다"); load();
  });
}
$("#d").onchange = () => { if ($("#d").value) { day = $("#d").value; load(); } };
$("#d-prev").onclick = () => { day = addDay(day, -1); load(); };
$("#d-next").onclick = () => { day = addDay(day, 1); load(); };
$("#d-today").onclick = () => { day = kst(); load(); };

/* 확인서 A4 — 매뉴얼 첨부5 양식 (1~20 | 21~40) */
function sheet(list, page, pages) {
  const cell = (r, n) => r ? `<td class="n">${n}</td><td class="nm${r.name.length > 5 ? " sm" : ""}">${esc(r.name)}</td><td class="sg">${r.ok && signSrc(r.sign) ? `<img src="${signSrc(r.sign)}" alt="">` : r.ok ? "" : `<span class="x">사고 있음</span>`}</td><td class="sg">${r.rest_ok && signSrc(r.sign) ? `<img src="${signSrc(r.sign)}" alt="">` : r.rest_ok ? "" : `<span class="x">못 쉼</span>`}</td>`
    : `<td class="n">${n}</td><td></td><td></td><td></td>`;
  const base = page * 40;
  let body = ""; for (let i = 0; i < 20; i++) body += `<tr>${cell(list[i], base + i + 1)}<td class="gap"></td>${cell(list[i + 20], base + i + 21)}</tr>`;
  return `<div class="a4"><h1>일 일 무 재 해 확 인 서</h1>
    <div class="meta"><span>현 장 명 : ${esc(site)}</span><span>${dTxt(day)}${pages > 1 ? ` · ${page + 1}/${pages}` : ""}</span></div>
    <div class="stmt">1. 본인은 금일 작업 종료 시 까지 안전사고 없이 무사히 작업을 마쳤음을 확인합니다.<br>2. 본인은 2시간의 휴게시간(오전15분 / 점심시간 1시간30분 / 오후15분)을 취하였음을 확인합니다. (급여 지급과는 무관함)</div>
    <table><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c3"><col class="cg"><col class="c1"><col class="c2"><col class="c3"><col class="c3"></colgroup>
    <thead><tr><th>NO.</th><th>성 명</th><th>무재해 확인</th><th>휴게시간 확인</th><th class="gap"></th><th>NO.</th><th>성 명</th><th>무재해 확인</th><th>휴게시간 확인</th></tr></thead><tbody>${body}</tbody></table>
    <div class="code">&lt;SB-SSM-14.4장-04&gt;</div></div>`;
}
$("#b-print").onclick = () => {
  const pages = Math.max(1, Math.ceil(rows.length / 40));
  $("#fv-body").innerHTML = Array.from({ length: pages }, (_, p) => sheet(rows.slice(p * 40, p * 40 + 40), p, pages)).join("");
  $("#fv-t").textContent = `일일 무재해 확인서 · ${dTxt(day)} · ${rows.length}명`;
  openFv();
};
$("#b-poster").onclick = () => {
  const q = qrcode(0, "H"); q.addData(URL_OK); q.make();
  $("#fv-body").innerHTML = `<div class="a4 poster"><div class="pb">매일 퇴근 전</div><h1>무재해 서명</h1><p>휴대폰 카메라로 아래 QR을 찍고<br><b>서명만 하면 끝!</b></p><div class="qr">${q.createSvgTag({ cellSize: 8, margin: 0, scalable: true })}</div>
    <ol><li><b>QR 찍기</b><small>카메라를 대면 주소가 뜹니다</small></li><li><b>처음 한 번만 이름 입력</b><small>성명 · 소속 · 직종</small></li><li><b>손가락으로 서명 → 제출</b><small>다음 날부터는 서명만</small></li></ol>
    <div class="pf">다친 사람이나 사고가 있었다면 서명 전에 <b>현장 안전관리자에게 바로 알려 주세요.</b></div><div class="url">${URL_OK}</div></div>`;
  $("#fv-t").textContent = "퇴근 무재해 서명 QR 안내문"; openFv();
};
const openFv = () => { $("#fv").hidden = false; document.body.classList.add("fv-open"); };
$("#fv-x").onclick = () => { $("#fv").hidden = true; document.body.classList.remove("fv-open"); };
$("#fv-print").onclick = () => print();

await loadSite(); load();
setInterval(() => { if ($("#fv").hidden && day === kst()) load(); }, 60000); // 오늘 화면이면 1분마다 새로고침
