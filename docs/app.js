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
  const occAll = occurrences(rules, Y, M);
  // 지난 달 미완료
  const pm = M === 1 ? [Y - 1, 12] : [Y, M - 1], prev = occurrences(rules, ...pm);
  await loadRecs([...occAll, ...prev].map(o => o.period));
  const occ = occAll.filter(o => state(o, rec(o)) !== "skip"), skipped = occAll.filter(o => state(o, rec(o)) === "skip");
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
  if (skipped.length) { const p = document.createElement("div"); p.className = "skipped"; p.innerHTML = `이 달에서 뺀 회차: ${skipped.map(o => `${esc(short(o.rule.name))} <button class="btn sm" data-i="${skipped.indexOf(o)}">다시 넣기</button>`).join(" · ")}`;
    p.querySelectorAll("button").forEach(b => b.onclick = async () => { await save(skipped[+b.dataset.i], { status: "예정" }); toast("다시 넣었습니다"); render(); }); box.append(p); }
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
      h += `<td data-day="${k}" class="${d.getMonth() !== M - 1 ? "o" : ""} ${k === t ? "td" : ""}" title="${d.getMonth() === M - 1 ? "눌러서 이 날에 서류 추가" : ""}"><span class="n">${d.getDate()}</span>${ds.map(o => `<span class="d s-${state(o, rec(o))}" data-k="${o.rule.key}|${o.period}" title="${esc(o.rule.name)}">${esc(short(o.rule.name))}</span>`).join("")}</td>`;
    }
    h += "</tr>"; if (start.getMonth() !== M - 1 && w > 3) break;
  }
  $("#cal").innerHTML = h + "</table>";
  const byK = Object.fromEntries(occ.map(o => [o.rule.key + "|" + o.period, o]));
  $("#cal").querySelectorAll("[data-k]").forEach(e => e.onclick = ev => { ev.stopPropagation(); openQuick(byK[e.dataset.k]); });
  $("#cal").querySelectorAll("td[data-day]:not(.o)").forEach(td => td.onclick = () => openQuick(null, td.dataset.day));
}
const short = n => n.replace(/\(.*?\)/g, "").replace(/\s*\+.*$/, "").trim().slice(0, 14);

function item(o) {
  const r = rec(o) || {}, st = state(o, r), el = document.createElement("div");
  el.className = `it s-${st}`; el.id = "it-" + o.rule.key + "|" + o.period;
  const dl = `${o.due.getMonth() + 1}/${o.due.getDate()}(${"일월화수목금토"[o.due.getDay()]})`;
  el.innerHTML = `<div class="dday">${st === "done" ? "완료" : dday(o.due)}<small>${dl}</small></div>
    <div><div class="nm">${esc(o.rule.name)}<span class="cy">${CYCLE[o.rule.cycle]}${o.rule.cycle === "W" ? " " + o.period.slice(5) : ""}</span></div>
      <div class="meta">${o.rule.note ? esc(o.rule.note) + " · " : ""}${o.rule.folder ? `내 PC <code title="눌러서 경로 복사">${esc(o.rule.folder)}</code>` : ""}</div></div>
    <div class="ctl"><button class="btn sm ed" data-x="ed" title="수정·삭제">✎</button><select aria-label="상태">${STS.map(s => `<option ${s === (r.status || "예정") ? "selected" : ""}>${s}</option>`).join("")}</select></div>
    <div class="bot"><input class="memo" placeholder="메모 (예: 25일 메일 제출, 승인 대기)" value="${esc(r.memo || "")}">
      ${r.file_path ? `<span class="file" title="${esc(r.file_name)}">📎 ${esc(r.file_name)}</span><button class="btn sm" data-x="dn">받기</button>` : ""}
      <button class="btn sm" data-x="up">${r.file_path ? "다시 올리기" : "📤 파일 올리기"}</button>
      ${!["W", "O"].includes(o.rule.cycle) ? `<button class="btn sm" data-x="cp">📋 지난 회차 복제</button>` : ""}</div>`;
  el.querySelector("code")?.addEventListener("click", () => { navigator.clipboard?.writeText(ROOT + o.rule.folder).then(() => toast("경로를 복사했습니다 — 파일 탐색기 주소창에 붙여넣으세요")); });
  el.querySelector("select").onchange = async e => { await save(o, { status: e.target.value, done_at: ["제출", "승인"].includes(e.target.value) ? ymd(todayKST()) : null }); render(); };
  el.querySelector(".memo").onchange = e => save(o, { memo: e.target.value }).then(() => toast("메모 저장"));
  el.querySelectorAll("[data-x]").forEach(b => b.onclick = () => ({ up: () => upload(o), dn: () => download(rec(o)), cp: () => clonePrev(o), ed: () => openQuick(o) })[b.dataset.x]());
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

/* ── 달력에서 바로 추가·수정·삭제 ── */
const WD = "일월화수목금토";
const parseD = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
// 날짜 하나로 반복 규칙 만들기
function cycOpts(k) {
  const d = parseD(k), m = d.getMonth() + 1, day = d.getDate(), last = new Date(d.getFullYear(), m, 0).getDate() === day;
  const ms = n => [...Array(12 / n)].map((_, i) => ((m - 1 + i * n) % 12) + 1).sort((a, b) => a - b);
  return [
    ["O", `한 번만 (${m}/${day})`, { cycle: "O", once_date: k }],
    ["W", `매주 ${WD[d.getDay()]}요일`, { cycle: "W", weekday: d.getDay() }],
    ["M", `매월 ${day}일`, { cycle: "M", due_day: day }],
    ...(last || day >= 28 ? [["ML", "매월 말일", { cycle: "M", due_day: 0 }]] : []),
    ["Q", `분기마다 (${ms(3).join("·")}월 ${day}일)`, { cycle: "Q", months: ms(3), due_day: day }],
    ["H", `반기마다 (${ms(6).join("·")}월 ${day}일)`, { cycle: "H", months: ms(6), due_day: day }],
    ["Y", `매년 ${m}월 ${day}일`, { cycle: "Y", months: [m], due_day: day }],
  ];
}
const curCyc = r => r.cycle === "M" && !r.due_day ? "ML" : r.cycle;
function fillCyc(sel) { const k = $("#q-date").value; if (!k) return; const v = $("#q-cyc").value || sel; $("#q-cyc").innerHTML = cycOpts(k).map(([id, t]) => `<option value="${id}">${t}</option>`).join(""); $("#q-cyc").value = [...$("#q-cyc").options].some(o => o.value === v) ? v : "O"; }
$("#q-date").onchange = () => fillCyc();
$("#q-x").onclick = () => $("#qd").close();
let qOcc = null;
function openQuick(o, day) {
  qOcc = o || null; const r = o?.rule;
  $("#qd-t").textContent = o ? "서류 수정·삭제" : "서류 추가";
  $("#q-name").value = r?.name || ""; $("#q-note").value = r?.note || ""; $("#q-lead").value = r?.lead ?? 5;
  $("#q-date").value = o ? ymd(o.due) : (day || ymd(todayKST()));
  $("#q-cyc").value = ""; fillCyc(r ? curCyc(r) : "O");
  $("#q-ok").textContent = o ? "저장" : "추가";
  $("#q-hint").textContent = o && r.cycle !== "O" ? "날짜나 반복을 바꾸면 이 서류의 모든 회차에 적용됩니다." : "";
  const del = $("#q-del"); del.hidden = !o;
  if (o) {
    del.innerHTML = r.cycle === "O" ? `<button type="button" class="btn danger" data-d="all">🗑 삭제</button>`
      : `<button type="button" class="btn" data-d="one">이번 회차만 빼기 (${o.rule.cycle === "W" ? `${o.due.getMonth() + 1}/${o.due.getDate()}` : `${o.due.getMonth() + 1}월`})</button><button type="button" class="btn danger" data-d="all">🗑 이 서류 삭제 (모든 회차)</button>`;
    del.querySelectorAll("[data-d]").forEach(b => b.onclick = () => b.dataset.d === "one" ? skipOne(o) : removeRule(r));
  }
  $("#qd").showModal(); setTimeout(() => (o ? null : $("#q-name").focus()), 50);
}
$("#qf").onsubmit = async e => {
  if (e.submitter?.value !== "ok") return;
  e.preventDefault();
  const name = $("#q-name").value.trim(), k = $("#q-date").value; if (!name || !k) return;
  const pick = cycOpts(k).find(x => x[0] === $("#q-cyc").value)[2];
  const row = { name, note: $("#q-note").value.trim(), lead: Math.max(0, +$("#q-lead").value || 0), months: [], due_day: 0, weekday: null, once_date: null, active: true, ...pick };
  if (qOcc) {
    const { error } = await sb.from("doc_rules").update(row).eq("key", qOcc.rule.key);
    if (error) return toast("저장 실패: " + error.message);
    Object.assign(qOcc.rule, row); toast("저장했습니다");
  } else {
    const ins = { key: "c" + Date.now().toString(36), ord: Math.max(0, ...rules.map(r => r.ord || 0)) + 10, folder: "", ...row };
    const { data, error } = await sb.from("doc_rules").insert(ins).select().single();
    if (error) return toast("추가 실패: " + error.message);
    rules.push(data); toast(`'${name}' 추가했습니다`);
  }
  $("#qd").close();
  const d = parseD(k); if (!qOcc && (d.getFullYear() !== Y || d.getMonth() + 1 !== M)) { Y = d.getFullYear(); M = d.getMonth() + 1; }
  render();
};
async function skipOne(o) {
  await save(o, { status: "제외" }); $("#qd").close(); toast("이번 회차만 뺐습니다 — 목록 아래 '다시 넣기'로 되돌릴 수 있습니다"); render();
}
async function removeRule(r) {
  const { data: rs } = await sb.from("doc_records").select("period,file_path").eq("key", r.key);
  const files = (rs || []).filter(x => x.file_path).map(x => x.file_path);
  if (!confirm(`'${r.name}'을(를) 삭제할까요?${files.length ? `\n올려 둔 파일 ${files.length}개도 함께 지워집니다.` : ""}\n되돌릴 수 없습니다.`)) return;
  if (files.length) await sb.storage.from(BUCKET).remove(files);
  await sb.from("doc_records").delete().eq("key", r.key);
  const { error } = await sb.from("doc_rules").delete().eq("key", r.key);
  if (error) return toast("삭제 실패: " + error.message);
  rules = rules.filter(x => x.key !== r.key); Object.keys(recs).forEach(k => k.startsWith(r.key + "|") && delete recs[k]);
  $("#qd").close(); if ($("#dlg").open) $("#b-set").onclick(); toast("삭제했습니다"); render();
}
$("#b-add").onclick = () => { const t = todayKST(); openQuick(null, Y === t.getFullYear() && M === t.getMonth() + 1 ? ymd(t) : `${Y}-${String(M).padStart(2, "0")}-01`); };

/* 설정 */
$("#b-set").onclick = () => {
  const row = r => `<tr data-k="${esc(r.key)}"><td><input value="${esc(r.name)}" data-f="name"></td>
    <td><select data-f="cycle">${Object.entries(CYCLE).map(([k, v]) => `<option value="${k}" ${k === r.cycle ? "selected" : ""}>${v}</option>`).join("")}</select></td>
    <td><input data-f="months" value="${(r.months || []).join(",")}" placeholder="예: 4,10" title="분기·반기·연간일 때 해당 월"></td>
    <td><input class="num" type="number" data-f="due_day" value="${r.due_day}" title="1~31일, 0=말일, -3=말일 3일 전"></td>
    <td><select data-f="weekday">${["일", "월", "화", "수", "목", "금", "토"].map((x, i) => `<option value="${i}" ${i === (r.weekday ?? 5) ? "selected" : ""}>${x}</option>`).join("")}</select></td>
    <td><input class="num" type="number" data-f="lead" value="${r.lead}"></td>
    <td><input data-f="folder" value="${esc(r.folder)}"></td>
    <td><input type="checkbox" data-f="active" ${r.active ? "checked" : ""}></td><td class="del"><button type="button" class="btn sm danger" data-del title="삭제">🗑</button></td></tr>`;
  $("#dlg-b").innerHTML = `<p class="muted small">마감일: 1~31 = 그 날짜, 0 = 말일, -6 = 말일 6일 전. 알림: 마감 며칠 전부터 '임박'으로 표시. 요일은 매주 항목에만 씁니다. 바꾸면 바로 저장됩니다.</p>
    <div style="overflow:auto"><table class="rules"><tr><th>서류</th><th>주기</th><th>월</th><th>마감일</th><th>요일</th><th>알림(일)</th><th>내 PC 폴더</th><th>사용</th><th></th></tr>${rules.map(row).join("")}</table></div>
    <div class="row" style="margin-top:10px"><button type="button" class="btn primary" id="n-add">＋ 서류 추가</button><span class="muted small">'한 번' 항목의 날짜는 달력에서 서류를 눌러 바꾸세요.</span></div>`;
  $("#dlg-b").querySelectorAll("tr[data-k] [data-del]").forEach(b => b.onclick = () => removeRule(rules.find(r => r.key === b.closest("tr").dataset.k)));
  $("#dlg-b").querySelectorAll("tr[data-k] [data-f]").forEach(inp => inp.onchange = async () => {
    const k = inp.closest("tr").dataset.k, f = inp.dataset.f;
    let v = inp.type === "checkbox" ? inp.checked : inp.value;
    if (f === "months") v = String(v).split(/[,\s]+/).map(Number).filter(n => n >= 1 && n <= 12);
    if (["due_day", "lead", "weekday"].includes(f)) v = +v;
    const { error } = await sb.from("doc_rules").update({ [f]: v }).eq("key", k);
    if (error) return toast("저장 실패: " + error.message);
    Object.assign(rules.find(r => r.key === k), { [f]: v }); toast("저장했습니다"); render();
  });
  $("#n-add").onclick = () => { $("#dlg").close(); $("#b-add").onclick(); };
  $("#dlg").showModal();
};

$("#b-prev").onclick = () => { if (--M < 1) { M = 12; Y--; } render(); };
$("#b-next").onclick = () => { if (++M > 12) { M = 1; Y++; } render(); };
$("#b-today").onclick = () => { const t = todayKST(); Y = t.getFullYear(); M = t.getMonth() + 1; render(); };
if (await loadRules()) render();
