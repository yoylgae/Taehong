import { sb, esc, toast, today, ai } from "../lib/db.js";
const $ = s => document.querySelector(s);
const SEV = { 상: 3, 중: 2, 하: 1 };
let shots = [];      // [{ dataUrl, img }]
let cur = 0;          // 보고 있는 사진
let res = null;       // { scene, hazards[], good[], uncertain[] }
let savedId = null;

$("#f-date").value = today();
try { $("#f-who").value = localStorage.getItem("insp.who") || ""; } catch {}

/* ---------- 사진 고르기 (긴 변 1568px JPEG) ---------- */
const shrink = file => new Promise((ok, no) => {
  const fr = new FileReader(); fr.onerror = no;
  fr.onload = () => { const img = new Image(); img.onerror = no; img.onload = () => {
    const k = Math.min(1, 1568 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.85), im2 = new Image(); im2.onload = () => ok({ dataUrl, img: im2 }); im2.src = dataUrl;
  }; img.src = fr.result; }; fr.readAsDataURL(file);
});
$("#pick").onchange = async e => {
  const files = [...e.target.files].slice(0, 3); if (!files.length) return;
  shots = await Promise.all(files.map(shrink)); cur = 0; res = null; savedId = null; $("#result").hidden = true;
  $("#thumbs").innerHTML = shots.map((s, i) => `<img src="${s.dataUrl}" data-i="${i}" class="${i ? "" : "on"}">`).join("");
  $("#b-run").disabled = false; e.target.value = "";
};

/* ---------- 분석 ---------- */
$("#b-run").onclick = async () => {
  const b = $("#b-run"); b.disabled = true; b.innerHTML = `<span class="spin"></span> 분석 중… (20~40초)`;
  try {
    const ctx = `구역: ${$("#f-zone").value}${$("#f-ctx").value ? " / " + $("#f-ctx").value : ""}`;
    res = await ai({ task: "photo", images: shots.map(s => s.dataUrl), context: ctx });
    res.hazards = (res.hazards || []).map(h => ({ due: "즉시", owner: "", ...h, photo: Math.min(shots.length - 1, Math.max(0, +h.photo || 0)) })).sort((a, b) => (SEV[b.severity] || 0) - (SEV[a.severity] || 0));
    savedId = null; show();
  } catch (e) { toast("분석 실패: " + e.message); }
  b.disabled = false; b.textContent = "🔍 위험요인 분석";
};

function show() {
  $("#result").hidden = false; $("#hist").hidden = true;
  $("#r-scene").textContent = res.scene ? "· " + res.scene : "";
  $("#pager").innerHTML = shots.length > 1 ? shots.map((_, i) => `<button class="btn sm ${i === cur ? "primary" : ""}" data-p="${i}">사진 ${i + 1}</button>`).join("") : "";
  draw(); renderList();
  const more = [];
  if (res.good?.length) more.push(`<h3>👍 잘 지켜지고 있는 점</h3><ul>${res.good.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`);
  if (res.uncertain?.length) more.push(`<h3>🔎 사진만으로 판단이 어려운 점 (현장 확인)</h3><ul>${res.uncertain.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`);
  more.push(`<div class="note">AI가 사진만 보고 찾은 초안입니다. 놓치거나 잘못 본 것이 있을 수 있으니 현장에서 직접 확인하고 고쳐서 쓰세요. 관련 규정의 조문 번호는 원문으로 확인하세요.</div>`);
  $("#r-more").innerHTML = more.join("");
}
$("#pager").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; cur = +b.dataset.p; show(); };

/* 사진 위 표시 */
function draw(target = $("#cv"), idx = cur) {
  const s = shots[idx]; if (!s) return;
  const c = target, g = c.getContext("2d"); c.width = s.img.width; c.height = s.img.height; g.drawImage(s.img, 0, 0);
  const L = Math.max(c.width, c.height);
  (res?.hazards || []).forEach((h, i) => {
    if (!Array.isArray(h.box) || h.box.length !== 4 || (h.photo || 0) !== idx) return;
    const [x1, y1, x2, y2] = h.box.map((v, k) => v / 1000 * (k % 2 ? c.height : c.width));
    const col = h.severity === "상" ? "#dc2626" : h.severity === "중" ? "#f59e0b" : "#16a34a";
    g.lineWidth = Math.max(3, L / 300); g.strokeStyle = col; g.setLineDash([L / 80, L / 160]); g.strokeRect(x1, y1, x2 - x1, y2 - y1); g.setLineDash([]);
    const r = Math.max(14, L / 55); g.fillStyle = col; g.beginPath(); g.arc(x1 + r * 0.2, y1 + r * 0.2, r, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.font = `bold ${r * 1.2}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(i + 1, x1 + r * 0.2, y1 + r * 0.25);
  });
}

/* 위험요인 카드 (고칠 수 있음) */
function renderList() {
  const hz = res.hazards;
  $("#hz-list").innerHTML = hz.length ? hz.map((h, i) => `<div class="hzc" data-i="${i}">
    <div class="top"><span class="no" style="background:${h.severity === "상" ? "#dc2626" : h.severity === "중" ? "#f59e0b" : "#16a34a"}">${i + 1}</span>
      <input data-k="title" value="${esc(h.title)}"><select data-k="severity">${["상", "중", "하"].map(v => `<option ${v === h.severity ? "selected" : ""}>${v}</option>`).join("")}</select>
      <span class="tag t-info">${esc(h.category || "기타")}</span><button class="btn sm x noprint" data-del="${i}" title="빼기">✕</button></div>
    <dl><dt>위치·근거</dt><dd><textarea rows="2" data-k="evidence">${esc([h.where, h.evidence].filter(Boolean).join(" — "))}</textarea></dd>
      <dt>즉시 조치</dt><dd><textarea rows="2" data-k="action">${esc(h.action)}</textarea></dd>
      <dt>개선대책</dt><dd><textarea rows="2" data-k="improve">${esc(h.improve)}</textarea></dd>
      <dt>조치기한</dt><dd class="row"><input data-k="due" value="${esc(h.due)}" style="width:110px"><input data-k="owner" value="${esc(h.owner)}" placeholder="조치 담당" style="width:130px"></dd>
      <dt>관련 규정</dt><dd><input class="law" data-k="law" value="${esc(h.law || "확인 필요")}"></dd></dl></div>`).join("")
    : `<p class="muted">사진에서 뚜렷한 위험요인을 찾지 못했습니다. 필요하면 직접 추가하세요.</p>`;
}
$("#hz-list").addEventListener("input", e => { const c = e.target.closest(".hzc"), k = e.target.dataset.k; if (!c || !k) return; res.hazards[+c.dataset.i][k] = e.target.value; if (k === "severity") { draw(); renderList(); } });
$("#hz-list").addEventListener("click", e => { const d = e.target.closest("[data-del]"); if (!d) return; res.hazards.splice(+d.dataset.del, 1); draw(); renderList(); });
$("#b-addhz").onclick = () => { res.hazards.push({ title: "", severity: "중", category: "기타", where: "", evidence: "", action: "", improve: "", law: "확인 필요", due: "즉시", owner: "", box: null, photo: cur }); renderList(); };

/* ---------- 안심 입력용 복사 ---------- */
$("#b-copy").onclick = async () => {
  const t = [`[${$("#f-date").value} ${$("#f-zone").value}] ${$("#f-ctx").value || res.scene || ""}`.trim()]
    .concat(res.hazards.map((h, i) => `${i + 1}. (${h.severity}) ${h.title}\n - 내용: ${h.evidence || h.where || ""}\n - 조치: ${h.action}\n - 대책: ${h.improve}`)).join("\n");
  try { await navigator.clipboard.writeText(t); toast("복사했습니다. 안심 '작업 외 점검' 상세내용에 붙여 넣으세요"); } catch { prompt("아래 내용을 복사하세요", t); }
};

/* ---------- 저장 ---------- */
$("#b-save").onclick = async () => {
  const b = $("#b-save"); b.disabled = true;
  try {
    try { localStorage.setItem("insp.who", $("#f-who").value); } catch {}
    const paths = [];
    for (let i = 0; i < shots.length; i++) {
      const blob = await (await fetch(shots[i].dataUrl)).blob(), path = `${$("#f-date").value}/${Date.now()}-${i}.jpg`;
      const { error } = await sb.storage.from("insp-photos").upload(path, blob, { contentType: "image/jpeg" }); if (error) throw error; paths.push(path);
    }
    const row = { insp_date: $("#f-date").value, place: `${$("#f-zone").value} ${$("#f-ctx").value}`.trim(), inspector: $("#f-who").value, photo_path: paths.join("|"), result: res, status: res.hazards.length ? "지적" : "양호" };
    const q = savedId ? sb.from("insp_records").update(row).eq("id", savedId).select("id").single() : sb.from("insp_records").insert(row).select("id").single();
    const { data, error } = await q; if (error) throw error; savedId = data.id; toast("점검 기록을 저장했습니다");
  } catch (e) { toast("저장 실패: " + (e.message || e)); }
  b.disabled = false;
};

/* ---------- 점검 기록 ---------- */
$("#b-hist").onclick = async () => {
  const h = $("#hist"); h.hidden = !h.hidden; if (h.hidden) return;
  const { data, error } = await sb.from("insp_records").select("id,insp_date,place,inspector,status,result,photo_path").order("insp_date", { ascending: false }).order("id", { ascending: false }).limit(200);
  if (error) return toast("기록을 불러오지 못했습니다: " + error.message);
  const top = r => { const s = Math.max(0, ...(r.result?.hazards || []).map(x => SEV[x.severity] || 0)); return s ? ["", "하", "중", "상"][s] : "-"; };
  $("#h-body").innerHTML = data.length ? data.map(r => `<tr><td>${esc(r.insp_date)}</td><td>${esc(r.place)}<div class="small muted">${esc(r.inspector)}</div></td>
    <td>${(r.result?.hazards || []).slice(0, 3).map(x => esc(x.title)).join("<br>") || "-"}${(r.result?.hazards || []).length > 3 ? `<div class="small muted">외 ${(r.result.hazards.length - 3)}건</div>` : ""}</td>
    <td>${top(r) === "-" ? "-" : `<span class="tag t-${top(r)}">${top(r)}</span>`}</td>
    <td><select data-st="${r.id}">${["지적", "조치중", "조치완료", "양호"].map(v => `<option ${v === r.status ? "selected" : ""}>${v}</option>`).join("")}</select></td>
    <td><button class="btn sm" data-open="${r.id}">열기</button> <button class="btn sm danger" data-rm="${r.id}">삭제</button></td></tr>`).join("")
    : `<tr><td colspan="6" class="muted">저장한 점검 기록이 없습니다.</td></tr>`;
  h.scrollIntoView({ behavior: "smooth" });
};
$("#h-body").addEventListener("change", async e => { const s = e.target.closest("[data-st]"); if (!s) return; const { error } = await sb.from("insp_records").update({ status: s.value }).eq("id", s.dataset.st); toast(error ? "실패: " + error.message : "상태를 바꿨습니다"); });
$("#h-body").addEventListener("click", async e => {
  const o = e.target.closest("[data-open]"), d = e.target.closest("[data-rm]");
  if (d) { if (!confirm("이 점검 기록을 삭제할까요? 사진도 함께 지워집니다.")) return;
    const { data } = await sb.from("insp_records").select("photo_path").eq("id", d.dataset.rm).single();
    if (data?.photo_path) await sb.storage.from("insp-photos").remove(data.photo_path.split("|"));
    await sb.from("insp_records").delete().eq("id", d.dataset.rm); d.closest("tr").remove(); toast("삭제했습니다"); return; }
  if (!o) return;
  const { data, error } = await sb.from("insp_records").select("*").eq("id", o.dataset.open).single(); if (error) return toast(error.message);
  shots = [];
  for (const p of (data.photo_path || "").split("|").filter(Boolean)) {
    const { data: blob } = await sb.storage.from("insp-photos").download(p); if (!blob) continue;
    const url = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
    const img = await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.src = url; }); shots.push({ dataUrl: url, img });
  }
  res = data.result; savedId = data.id; cur = 0;
  $("#f-date").value = data.insp_date; $("#f-who").value = data.inspector || "";
  const [z, ...rest] = (data.place || "").split(" "); if ([...$("#f-zone").options].some(x => x.value === z)) { $("#f-zone").value = z; $("#f-ctx").value = rest.join(" "); } else $("#f-ctx").value = data.place || "";
  $("#thumbs").innerHTML = shots.map((s, i) => `<img src="${s.dataUrl}" data-i="${i}" class="${i ? "" : "on"}">`).join(""); $("#b-run").disabled = !shots.length;
  show(); scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- 지적서 · 개선요청서 인쇄 ---------- */
$("#b-print").onclick = () => {
  const date = $("#f-date").value, place = `${$("#f-zone").value} ${$("#f-ctx").value}`.trim(), who = $("#f-who").value;
  const imgs = shots.map((_, i) => { const c = document.createElement("canvas"); draw(c, i); return c.toDataURL("image/jpeg", 0.85); });
  const hz = res.hazards;
  const sign = `<table><tr><th rowspan="2" style="width:12%">확인</th><th>점검자</th><th>현장소장</th><th>조치 담당</th></tr><tr><td style="height:42px">${esc(who)}</td><td></td><td></td></tr></table>`;
  $("#printArea").innerHTML = `<div class="pd">
  <div class="pg"><h1>안 전 점 검 지 적 서</h1>
    <table><tr><th style="width:14%">현장명</th><td>용인 FAB 1기 지원시설 건설공사</td><th style="width:12%">업체명</th><td>㈜신보</td></tr>
    <tr><th>점검일</th><td>${esc(date)}</td><th>장소</th><td>${esc(place)}</td></tr></table>
    ${imgs.map((u, i) => `<table><tr><th style="text-align:left">점검 사진 ${imgs.length > 1 ? i + 1 : ""}</th></tr><tr><td><img src="${u}"></td></tr></table>`).join("")}
    <table><tr><th style="width:5%">No</th><th style="width:7%">등급</th><th>지적 사항</th><th style="width:30%">위치·근거</th><th style="width:20%">관련 규정</th></tr>
    ${hz.map((h, i) => `<tr><td style="text-align:center">${i + 1}</td><td style="text-align:center">${esc(h.severity)}</td><td><b>${esc(h.title)}</b></td><td>${esc([h.where, h.evidence].filter(Boolean).join(" — "))}</td><td>${esc(h.law || "")}</td></tr>`).join("")}</table>${sign}</div>
  <div class="pg"><h1>안 전 개 선 요 청 서</h1>
    <table><tr><th style="width:14%">수신</th><td>${esc(place)} 작업팀 · 작업반장</td><th style="width:12%">요청일</th><td>${esc(date)}</td></tr></table>
    <p>아래 지적사항에 대하여 조치기한 내 개선하고, 조치 후 사진을 첨부하여 회신하여 주시기 바랍니다.</p>
    <table><tr><th style="width:5%">No</th><th style="width:22%">지적 사항</th><th>즉시 조치</th><th>개선대책</th><th style="width:10%">조치기한</th><th style="width:10%">담당</th><th style="width:10%">조치확인</th></tr>
    ${hz.map((h, i) => `<tr><td style="text-align:center">${i + 1}</td><td>${esc(h.title)}</td><td>${esc(h.action)}</td><td>${esc(h.improve)}</td><td>${esc(h.due)}</td><td>${esc(h.owner)}</td><td></td></tr>`).join("")}</table>
    <table><tr><th style="text-align:left">조치 후 사진</th></tr><tr><td style="height:300px"></td></tr></table>${sign}</div></div>`;
  setTimeout(() => print(), 300);
};
$("#thumbs").onclick = e => { const im = e.target.closest("img[data-i]"); if (!im) return; cur = +im.dataset.i; document.querySelectorAll("#thumbs img").forEach(x => x.classList.toggle("on", x === im)); if (res) show(); };
