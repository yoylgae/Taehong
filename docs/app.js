// 월간 서류 달력 — 마감 순서, 상태, 파일 보관·지난 회차 복제
import { sb, esc, toast } from "../lib/db.js";
import { occurrences, state, dday, ymd, todayKST, CYCLE } from "../lib/docdue.js";
const $ = s => document.querySelector(s);
const BUCKET = "monthly-docs", ROOT = "E:\\새 폴더 (2)\\안전서류\\";
const STS = ["예정", "작성중", "제출", "승인"];
let rules = [], recs = {}, Y, M;
{ const t = todayKST(); Y = t.getFullYear(); M = t.getMonth() + 1; }

async function loadRules() {
  const { data, error } = await sb.from("doc_rules").select("*").order("ord");
  if (error) { $("#list").innerHTML = `<div class="err">불러오지 못했습니다: ${esc(error.message)} — 로그아웃 후 다시 로그인해 보세요.</div>`; return false; }
  rules = data; return true;
}
async function loadRecs(periods) {
  if (!periods.length) return;
  const { data } = await sb.from("doc_records").select("*").in("period", [...new Set(periods)]);
  (data || []).forEach(r => recs[`${r.key}|${r.period}`] = r);
}
const rec = o => recs[`${o.rule.key}|${o.period}`];

async function render() {
  $("#m-title").textContent = `${Y}년 ${M}월`;
  const occ = occurrences(rules, Y, M);
  // 지난 달 미완료
  const pm = M === 1 ? [Y - 1, 12] : [Y, M - 1], prev = occurrences(rules, ...pm);
  await loadRecs([...occ, ...prev].map(o => o.period));
  const late = prev.filter(o => o.rule.cycle !== "W" && state(o, rec(o)) === "late"); // 매주 항목은 지난달 것까지 끌고 오지 않음
  const t = todayKST(), isNow = Y === t.getFullYear() && M === t.getMonth() + 1;
  const sts = occ.map(o => state(o, rec(o)));
  $("#m-sum").innerHTML = `전체 <b>${occ.length}</b> · 완료 <b>${sts.filter(s => s === "done").length}</b> · 임박 <b>${sts.filter(s => s === "soon").length}</b> · 지남 <b>${sts.filter(s => s === "late").length}</b>`;
  renderCal(occ);
  $("#late").innerHTML = ""; if (isNow && late.length) { $("#late").append(h3(`⚠ 지난달 미완료 ${late.length}건`)); late.forEach(o => $("#late").append(item(o))); }
  const box = $("#list"); box.innerHTML = "";
  if (!occ.length) box.innerHTML = `<div class="card muted">이 달에 마감인 서류가 없습니다.</div>`;
  const groups = [["이번 달 서류", occ.filter(o => o.rule.cycle !== "W")], ["매주 점검", occ.filter(o => o.rule.cycle === "W")]];
  groups.forEach(([t, arr]) => { if (!arr.length) return; box.append(h3(t)); arr.forEach(o => box.append(item(o))); });
}
const h3 = t => { const e = document.createElement("h3"); e.className = "sec"; e.textContent = t; return e; };
function renderCal(occ) {
  const first = new Date(Y, M - 1, 1), start = new Date(first); start.setDate(1 - first.getDay());
  const t = ymd(todayKST()); let h = `<table><tr>${["일", "월", "화", "수", "목", "금", "토"].map(x => `<th>${x}</th>`).join("")}</tr>`;
  for (let w = 0; w < 6; w++) {
    h += "<tr>";
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + w * 7 + i); const k = ymd(d);
      const ds = occ.filter(o => ymd(o.due) === k);
      h += `<td class="${d.getMonth() !== M - 1 ? "o" : ""} ${k === t ? "td" : ""}"><span class="n">${d.getDate()}</span>${ds.map(o => `<span class="d s-${state(o, rec(o))}" data-k="${o.rule.key}|${o.period}" title="${esc(o.rule.name)}">${esc(short(o.rule.name))}</span>`).join("")}</td>`;
    }
    h += "</tr>"; if (start.getMonth() !== M - 1 && w > 3) break;
  }
  $("#cal").innerHTML = h + "</table>";
  $("#cal").querySelectorAll("[data-k]").forEach(e => e.onclick = () => document.getElementById("it-" + e.dataset.k)?.scrollIntoView({ behavior: "smooth", block: "center" }));
}
const short = n => n.replace(/\(.*?\)/g, "").replace(/\s*\+.*$/, "").trim().slice(0, 14);

function item(o) {
  const r = rec(o) || {}, st = state(o, r), el = document.createElement("div");
  el.className = `it s-${st}`; el.id = "it-" + o.rule.key + "|" + o.period;
  const dl = `${o.due.getMonth() + 1}/${o.due.getDate()}(${"일월화수목금토"[o.due.getDay()]})`;
  el.innerHTML = `<div class="dday">${st === "done" ? "완료" : dday(o.due)}<small>${dl}</small></div>
    <div><div class="nm">${esc(o.rule.name)}<span class="cy">${CYCLE[o.rule.cycle]}${o.rule.cycle === "W" ? " " + o.period.slice(5) : ""}</span></div>
      <div class="meta">${o.rule.note ? esc(o.rule.note) + " · " : ""}${o.rule.folder ? `내 PC <code title="눌러서 경로 복사">${esc(o.rule.folder)}</code>` : ""}</div></div>
    <div class="ctl"><select aria-label="상태">${STS.map(s => `<option ${s === (r.status || "예정") ? "selected" : ""}>${s}</option>`).join("")}</select></div>
    <div class="bot"><input class="memo" placeholder="메모 (예: 25일 메일 제출, 승인 대기)" value="${esc(r.memo || "")}">
      ${r.file_path ? `<span class="file" title="${esc(r.file_name)}">📎 ${esc(r.file_name)}</span><button class="btn sm" data-x="dn">받기</button>` : ""}
      <button class="btn sm" data-x="up">${r.file_path ? "다시 올리기" : "📤 파일 올리기"}</button>
      ${o.rule.cycle !== "W" ? `<button class="btn sm" data-x="cp">📋 지난 회차 복제</button>` : ""}</div>`;
  el.querySelector("code")?.addEventListener("click", () => { navigator.clipboard?.writeText(ROOT + o.rule.folder).then(() => toast("경로를 복사했습니다 — 파일 탐색기 주소창에 붙여넣으세요")); });
  el.querySelector("select").onchange = async e => { await save(o, { status: e.target.value, done_at: ["제출", "승인"].includes(e.target.value) ? ymd(todayKST()) : null }); render(); };
  el.querySelector(".memo").onchange = e => save(o, { memo: e.target.value }).then(() => toast("메모 저장"));
  el.querySelectorAll("[data-x]").forEach(b => b.onclick = () => ({ up: () => upload(o), dn: () => download(rec(o)), cp: () => clonePrev(o) })[b.dataset.x]());
  return el;
}
async function save(o, patch) {
  const row = { key: o.rule.key, period: o.period, ...(rec(o) ? {} : { status: "예정" }), ...patch, updated_at: new Date().toISOString() };
  const { data, error } = await sb.from("doc_records").upsert(row, { onConflict: "key,period" }).select().single();
  if (error) { toast("저장 실패: " + error.message); return; }
  recs[`${o.rule.key}|${o.period}`] = data;
}
function pickFile() { return new Promise(ok => { const f = $("#up"); f.value = ""; f.onchange = () => ok(f.files[0]); f.click(); }); }
// 저장소 경로는 영문·숫자만 (한글 파일명은 DB에 따로 보관)
const keyOf = (o, name) => `${o.rule.key}/${o.period}/${Date.now()}${(name.match(/\.[A-Za-z0-9]{1,6}$/) || [""])[0].toLowerCase()}`;
async function upload(o, file) {
  file = file || await pickFile(); if (!file) return;
  if (file.size > 45e6) return toast("45MB 이하 파일만 올릴 수 있습니다");
  const path = keyOf(o, file.name);
  toast("올리는 중…");
  const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (error) return toast("올리기 실패: " + error.message);
  const old = rec(o)?.file_path;
  await save(o, { file_path: path, file_name: file.name, status: rec(o)?.status === "예정" || !rec(o) ? "작성중" : rec(o).status });
  if (old && old !== path) sb.storage.from(BUCKET).remove([old]);
  toast("올렸습니다"); render();
}
async function download(r) {
  if (!r?.file_path) return;
  const { data, error } = await sb.storage.from(BUCKET).download(r.file_path);
  if (error) return toast("받기 실패: " + error.message);
  const a = document.createElement("a"); a.href = URL.createObjectURL(data); a.download = r.file_name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// 지난 회차 파일을 이번 회차로 복사 + 파일명 날짜 바꿈 → 내려받아 고쳐 쓰고 다시 올림
async function clonePrev(o) {
  const { data } = await sb.from("doc_records").select("*").eq("key", o.rule.key).lt("period", o.period).not("file_path", "is", null).order("period", { ascending: false }).limit(1);
  const p = data?.[0];
  if (!p) return toast("이전 회차에 올린 파일이 없습니다. 먼저 지난 파일을 한 번 올려 두세요.");
  const [y, m] = o.period.split("-"), yy = y.slice(2);
  const name = p.file_name
    .replace(/(20)?\d{2}[.\-_ ]?\d{2}[.\-_ ]?\d{2}(?=\D*$)/, `${yy}${m}${String(o.due.getDate()).padStart(2, "0")}`)
    .replace(/(\d{1,2})월/, `${+m}월`);
  const path = keyOf(o, name);
  const { error } = await sb.storage.from(BUCKET).copy(p.file_path, path);
  if (error) return toast("복제 실패: " + error.message);
  await save(o, { file_path: path, file_name: name, status: "작성중" });
  toast(`${p.period} 파일을 복제했습니다 — 내려받아 고친 뒤 '다시 올리기'`);
  await render(); download(rec(o));
}

/* 설정 */
$("#b-set").onclick = () => {
  const row = r => `<tr data-k="${esc(r.key)}"><td><input value="${esc(r.name)}" data-f="name"></td>
    <td><select data-f="cycle">${Object.entries(CYCLE).map(([k, v]) => `<option value="${k}" ${k === r.cycle ? "selected" : ""}>${v}</option>`).join("")}</select></td>
    <td><input data-f="months" value="${(r.months || []).join(",")}" placeholder="예: 4,10" title="분기·반기·연간일 때 해당 월"></td>
    <td><input class="num" type="number" data-f="due_day" value="${r.due_day}" title="1~31일, 0=말일, -3=말일 3일 전"></td>
    <td><select data-f="weekday">${["일", "월", "화", "수", "목", "금", "토"].map((x, i) => `<option value="${i}" ${i === (r.weekday ?? 5) ? "selected" : ""}>${x}</option>`).join("")}</select></td>
    <td><input class="num" type="number" data-f="lead" value="${r.lead}"></td>
    <td><input data-f="folder" value="${esc(r.folder)}"></td>
    <td><input type="checkbox" data-f="active" ${r.active ? "checked" : ""}></td></tr>`;
  $("#dlg-b").innerHTML = `<p class="muted small">마감일: 1~31 = 그 날짜, 0 = 말일, -6 = 말일 6일 전. 알림: 마감 며칠 전부터 '임박'으로 표시. 요일은 매주 항목에만 씁니다. 바꾸면 바로 저장됩니다.</p>
    <div style="overflow:auto"><table class="rules"><tr><th>서류</th><th>주기</th><th>월</th><th>마감일</th><th>요일</th><th>알림(일)</th><th>내 PC 폴더</th><th>사용</th></tr>${rules.map(row).join("")}</table></div>
    <div class="row" style="margin-top:10px"><input id="n-name" placeholder="새 서류 이름" style="flex:1"><button type="button" class="btn" id="n-add">＋ 추가</button></div>`;
  $("#dlg-b").querySelectorAll("tr[data-k] [data-f]").forEach(inp => inp.onchange = async () => {
    const k = inp.closest("tr").dataset.k, f = inp.dataset.f;
    let v = inp.type === "checkbox" ? inp.checked : inp.value;
    if (f === "months") v = String(v).split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 12);
    if (["due_day", "lead", "weekday"].includes(f)) v = +v;
    const { error } = await sb.from("doc_rules").update({ [f]: v }).eq("key", k);
    if (error) return toast("저장 실패: " + error.message);
    Object.assign(rules.find(r => r.key === k), { [f]: v }); toast("저장했습니다"); render();
  });
  $("#n-add").onclick = async () => {
    const name = $("#n-name").value.trim(); if (!name) return;
    const r = { key: "c" + Date.now().toString(36), ord: (rules.at(-1)?.ord || 0) + 10, name, cycle: "M", due_day: 0, lead: 5 };
    const { data, error } = await sb.from("doc_rules").insert(r).select().single();
    if (error) return toast("추가 실패: " + error.message);
    rules.push(data); $("#b-set").onclick(); render();
  };
  $("#dlg").showModal();
};

$("#b-prev").onclick = () => { if (--M < 1) { M = 12; Y--; } render(); };
$("#b-next").onclick = () => { if (++M > 12) { M = 1; Y++; } render(); };
$("#b-today").onclick = () => { const t = todayKST(); Y = t.getFullYear(); M = t.getMonth() + 1; render(); };
if (await loadRules()) render();
