import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

import { initRemind, loadRemind } from "./remind.js";
import { fetchWx, dayName } from "./weather/core.js";
import { occurrences, state as docState, dday } from "./lib/docdue.js";
import { icon, fillIcons } from "./lib/icons.js";
const WXI = { heat: "flame", cold: "snow", coldplan: "snow", wind: "wind", rain: "rain" };
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
// 접속 비밀번호로 열리는 테이블용 (일정 등)
let sbt = sb;
try { const r = await fetch("/__dbtoken", { cache: "no-store" }); const t = r.ok ? (await r.json()).t : ""; if (t) sbt = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { headers: { "x-pms-token": t } }, auth: { persistSession: false, storageKey: "pms-t" } }); } catch {}
// 누가 들어왔는지: admin(접속 비밀번호) | guest(카카오 승인 게스트)
let ROLE = "admin";
try { const r = await fetch("/__whoami", { cache: "no-store" }); if (r.ok) ROLE = (await r.json()).role || "admin"; } catch {}
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const toast = msg => { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2500); };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
                set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

/* ================= 메뉴 =================
   새 화면을 만들면 여기에 한 줄 추가하면 됩니다.  (url 이 없으면 '준비 중' 화면)
   예) { id: "tbm", name: "TBM보고서", icon: "file", url: "tbm/" }
   icon 은 lib/icons.js 의 이름 (camera, scale, weather, calendar, vest, userplus, photos, file, shield, building …)
   newWindow: true 를 붙이면 탭 대신 새 창으로 열림                                    */
const MENUS = [
  { name: "안전 AI 도구", items: [
    { id: "photo", name: "사진 위험요인 분석", icon: "camera", url: "photo/" },
    { id: "law", name: "법령·기준 찾기", icon: "scale", url: "law/" },
    { id: "weather", name: "날씨 경보", icon: "weather", url: "weather/" },
  ] },
  { name: "안전 서류", items: [
    { id: "docs", name: "월간 서류", icon: "calendar", url: "docs/" },
    { id: "ppe", name: "보호구 지급대장", icon: "vest", url: "ppe/" },
    { id: "newhire", name: "신규채용자", icon: "userplus", url: "newhire/" },
    { id: "ppephoto", name: "보호구 착용 사진대지", icon: "photos", url: "ppephoto/" },
    { id: "nozero", name: "일일 무재해 확인서", icon: "shield", url: "nozero/" },
  ] },
  { name: "문서 도구", items: [
    { id: "pdf", name: "PDF 편집·변환", icon: "file", url: "pdf/", sub: ["나누기·합치기 · JPG↔PDF"] },
    { id: "cad", name: "S-n CAD (웹 캐드)", icon: "edit", url: "cad/", sub: ["DWG·DXF 열기 · AI 도면 도우미"] },
    { id: "sheet", name: "S-n 시트 (웹 엑셀)", icon: "table", url: "sheet/", sub: ["엑셀 열기·저장 · 수식·피벗·차트 · AI 도우미"] },
  ] },
  ...(ROLE === "admin" ? [{ name: "관리", items: [
    { id: "guests", name: "게스트 승인", icon: "userplus", url: "guests/", sub: ["카카오 로그인 요청 승인·차단"] },
  ] }] : []),
  { name: "바로가기", items: [
    { id: "ansim", name: "안심 (SK 안전관리)", icon: "shield", url: "https://www.ansimpeople.com/", newWindow: true },
    { id: "erp", name: "신보 ERP", icon: "building", url: "https://nw.shinbonet.com:18800/erp/login/login.do", newWindow: true },
  ] },
];
const ITEM = Object.fromEntries(MENUS.flatMap(m => m.items.map(i => [i.id, { ...i, top: m.name }])));

$("#nav").innerHTML = `<a href="#" data-open="home" class="active"><i class="ic">${icon("home")}</i><span>홈</span></a>` +
  MENUS.map(m => `<div class="grp"><span>${esc(m.name)}</span></div>` + m.items.map(i =>
    `<a href="#" data-open="${i.id}" class="${i.url ? "" : "todo"}"><i class="ic">${icon(i.icon || "dot")}</i><span class="nm">${esc(i.name)}${i.sub ? i.sub.map(x => `<small>${esc(x)}</small>`).join("") : ""}</span>${i.newWindow ? `<em class="ext" title="새 창으로 열림">${icon("external")}</em>` : ""}</a>`).join("")).join("");
fillIcons();

document.addEventListener("click", e => {
  const a = e.target.closest("[data-open]"); if (!a) return;
  e.preventDefault();
  openTab(a.dataset.open, a.dataset.hash);
});

/* ================= 열린 화면 탭 ================= */
let tabs = [{ id: "home", name: "홈" }];
let active = "home";

function openTab(id, hash) {
  if (id === "home") return activate("home");
  const it = ITEM[id]; if (!it) return;
  if (it.newWindow) { window.open(it.url, "_blank", "noopener"); return; }
  if (!tabs.some(t => t.id === id)) {
    tabs.push({ id, name: it.name });
    const pane = document.createElement("section");
    pane.className = "pane"; pane.dataset.pane = id; pane.hidden = true;
    pane.innerHTML = it.url ? `<iframe title="${esc(it.name)}" src="${it.url}${hash || ""}" allow="camera; clipboard-read; clipboard-write; fullscreen"></iframe>`
      : `<div class="todo-page"><h2>${esc(it.name)}</h2><p>${esc(it.top)} › ${esc(it.name)} 화면은 아직 준비 중입니다.</p></div>`;
    $("#content").append(pane);
  } else if (hash) {
    const fr = $(`.pane[data-pane="${id}"] iframe`);
    if (fr) fr.contentWindow.location.hash = hash;
  }
  activate(id);
}

function closeTab(id) {
  if (id === "home") return;
  tabs = tabs.filter(t => t.id !== id);
  $(`.pane[data-pane="${id}"]`)?.remove();
  if (active === id) activate(tabs[tabs.length - 1].id); else drawTabs();
}

function activate(id) {
  active = id;
  document.querySelectorAll(".pane").forEach(p => p.hidden = p.dataset.pane !== id);
  document.querySelectorAll(".nav a").forEach(a => a.classList.toggle("active", a.dataset.open === id));
  const it = ITEM[id];
  $("#crumb").innerHTML = it ? `<span class="top">${esc(it.top)}<span class="sep">/</span></span>${esc(it.name)}` : "홈";
  document.querySelectorAll("#mnav [data-open]").forEach(a => a.classList.toggle("on", a.dataset.open === id));
  document.body.classList.remove("drawer"); $("#m-dim").hidden = true;
  $("#btn-pop").hidden = !it?.url;
  drawTabs();
  store.set("pms.tabs", tabs.filter(t => t.id !== "home").map(t => t.id));
  if (id === "home") loadDash();
}

function drawTabs() {
  // 홈만 열려 있으면 탭 줄은 비워 둠
  $("#tabbar").innerHTML = tabs.length < 2 ? "" : tabs.map(t => `<div class="t${t.id === active ? " active" : ""}" data-id="${t.id}">${esc(t.name)}${t.id === "home" ? "" : `<button type="button" class="x" title="닫기" aria-label="${esc(t.name)} 닫기">${icon("close", "sm")}</button>`}</div>`).join("");
}
$("#tabbar").addEventListener("click", e => {
  const t = e.target.closest(".t"); if (!t) return;
  if (e.target.matches(".x")) closeTab(t.dataset.id); else activate(t.dataset.id);
});
$("#tabbar").addEventListener("auxclick", e => { const t = e.target.closest(".t"); if (t && e.button === 1) closeTab(t.dataset.id); });
$("#logo").onclick = e => { e.preventDefault(); activate("home"); };
// 지금 화면을 새 창으로 열기 (로그인 등이 탭 안에서 막힐 때 사용)
$("#btn-pop").onclick = () => { const u = ITEM[active]?.url; if (u) window.open(new URL(u, location.href).href, "_blank", "noopener"); };

/* ================= 사이드바 접기 ================= */
const setMini = on => { document.body.classList.toggle("mini", on); $("#side-tg .ic").style.transform = on ? "scaleX(-1)" : ""; store.set("pms.mini", on); };
$("#side-tg").onclick = () => setMini(!document.body.classList.contains("mini"));
const PHONE = matchMedia("(max-width:760px)");
setMini(PHONE.matches ? false : store.get("pms.mini", false));
// 휴대폰: 왼쪽 메뉴는 서랍처럼 열고 닫음
const drawer = on => { document.body.classList.toggle("drawer", on); $("#m-dim").hidden = !on; };
// 데스크탑: ☰ 로 왼쪽 메뉴 통째로 접기/펼치기 (Ctrl+B 도 가능), 휴대폰: 서랍 메뉴
const setHide = on => { document.body.classList.toggle("side-off", on); $("#m-menu").setAttribute("aria-label", on ? "메뉴 펼치기" : "메뉴 접기"); $("#m-menu").title = (on ? "메뉴 펼치기" : "메뉴 접기") + " (Ctrl+B)"; store.set("pms.sideOff", on); };
setHide(!PHONE.matches && store.get("pms.sideOff", false));
$("#m-menu").onclick = () => PHONE.matches ? drawer(true) : setHide(!document.body.classList.contains("side-off"));
addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b" && !PHONE.matches && !e.target.closest("input,textarea,[contenteditable]")) { e.preventDefault(); setHide(!document.body.classList.contains("side-off")); } });
$("#mnav-more").onclick = e => { e.preventDefault(); drawer(!document.body.classList.contains("drawer")); };
$("#m-dim").onclick = () => drawer(false);

/* ================= 현장 설정 ================= */
let site = {};
async function loadSite() {
  const { data } = await sb.from("site_settings").select("*").eq("id", 1).maybeSingle();
  site = data || {};
  $("#site-label").textContent = site.site_name ? `${site.site_name}${site.site_code ? ` · ${site.site_code}` : ""}` : "현장 설정 필요";
  $("#avatar").textContent = (site.user_name || "U").slice(0, 1);
  document.title = site.site_name ? `${site.site_name} - S-on` : "S-on · 신보 현장관리";
}
const openSettings = e => {
  e?.preventDefault();
  if (ROLE !== "admin") { toast("현장 설정은 관리자만 바꿀 수 있습니다."); return; }
  const f = $("#f-settings");
  for (const k of ["site_name", "site_code", "user_name", "start_date", "end_date"]) f[k].value = site[k] || "";
  $("#dlg-settings").showModal();
};
$("#btn-settings").onclick = openSettings;
if (ROLE !== "admin") $("#btn-settings").hidden = true;
document.addEventListener("click", e => { if (e.target.closest(".set-link")) openSettings(e); });
$("#dlg-settings").addEventListener("close", async () => {
  const d = $("#dlg-settings"), rv = d.returnValue; d.returnValue = "";   // Esc·뒤로가기는 returnValue 를 안 바꿈
  if (rv !== "save") return;
  const f = $("#f-settings"), v = k => f[k].value.trim() || null;
  const row = { id: 1, site_name: v("site_name"), site_code: v("site_code"), user_name: v("user_name"), start_date: v("start_date"), end_date: v("end_date"), updated_at: new Date().toISOString() };
  if (row.start_date && row.end_date && row.end_date < row.start_date) return toast("공사 종료일이 시작일보다 빠릅니다.");
  const { error } = await sb.from("site_settings").upsert(row);
  if (error) return toast("저장 실패: " + error.message);
  toast("현장 설정을 저장했습니다.");
  await loadSite(); loadDash();
});

/* ================= 홈 대시보드 ================= */
const ymd = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const DAY = 86400000;
async function loadDash() {
  const now = new Date(), today = ymd(now);
  const h = now.getHours();
  $("#d-hello").textContent = `${h < 12 ? "좋은 아침입니다" : h < 18 ? "안녕하세요" : "수고하셨습니다"}, ${site.user_name || "사용자"}님`;
  $("#d-now").textContent = `${today.replaceAll("-", ". ")} (${["일", "월", "화", "수", "목", "금", "토"][now.getDay()]})`;
  $("#h-site").textContent = site.site_name || "현장 설정을 해주세요";
  $("#h-eye").textContent = site.site_code ? `신보 현장관리 · ${site.site_code}` : "신보 현장관리";

  if (site.start_date && site.end_date) {
    const s = new Date(site.start_date), e = new Date(site.end_date), total = Math.round((e - s) / DAY) + 1;
    const done = Math.min(Math.max(Math.round((new Date(today) - s) / DAY) + 1, 0), total), left = total - done;
    const pd = total ? Math.round(done / total * 100) : 0;
    $("#d-term").textContent = `${site.start_date} ~ ${site.end_date}`;
    $("#d-done").textContent = `${done}일 (${pd}%)`;
    $("#d-left").textContent = `${left}일`;
    $("#p-done").style.width = pd + "%";
    $("#kv-prog").innerHTML = `${pd}<small>%</small>`; $("#kb-prog").style.width = pd + "%";
    $("#kv-left").textContent = left > 0 ? `D-${left}` : "준공"; $("#kv-s").textContent = site.start_date.replaceAll("-", "."); $("#kv-end").textContent = site.end_date.replaceAll("-", ".");
  } else {
    $("#d-term").innerHTML = `<a href="#" class="link set-link">현장 설정에서 공사기간을 입력하세요</a>`;
    $("#d-done").textContent = $("#d-left").textContent = "-";
    $("#p-done").style.width = "0";
    $("#kv-prog").textContent = $("#kv-left").textContent = "-"; $("#kb-prog").style.width = "0";
  }

  loadRemind([]);
}

// 지도(iframe)에서 다른 화면 열기 요청
addEventListener("message", e => {
  if (e.origin !== location.origin || e.data?.pms !== "open") return;
  if (ITEM[e.data.id]) openTab(e.data.id, e.data.hash);
});

initRemind({ sb: sbt, toast, openTab });

/* ================= 홈: 날씨 경보 ================= */
async function loadWx() {
  const el = $("#d-wx"); if (!el) return;
  try {
    const wx = await fetchWx(), days = wx.days.slice(0, 3);
    el.innerHTML = days.map((d, i) => `<div class="wx-d"><b>${esc(dayName(d.date, i))}</b><span class="wx-n">${d.tMin.toFixed(0)}~${d.tMax.toFixed(0)}℃ · 풍속 ${d.gustMax.toFixed(0)}m/s</span>
      ${d.alerts.length ? d.alerts.map(a => `<div class="wx-a ${a.sev}">${icon(WXI[a.kind] || "snow", "sm")}${esc(a.title)}</div>`).join("") : `<div class="wx-a ok">작업기준 도달 없음</div>`}</div>`).join("");
    const n = days.slice(0, 2).reduce((s, d) => s + d.alerts.filter(a => a.sev !== "info").length, 0);
    $("#wx-n").textContent = n ? `경보 ${n}건` : ""; $("#wx-n").hidden = !n;
    heroWx(wx, days);
  } catch (e) { el.innerHTML = `<div class="wx-a">예보를 불러오지 못했습니다</div>`; $("#h-w").textContent = $("#co-wx-t").textContent = "예보를 불러오지 못했습니다"; $("#hw-bars").innerHTML = ""; $("#hw-foot").textContent = "예보를 불러오지 못했습니다. 잠시 뒤 다시 불러옵니다."; }
}
const WIND = 10; // 크레인·고소작업 작업중지 순간풍속 기준 (weather/core.js DEF.wind)
function heroWx(wx, days) {
  // 지금 기온: 현재 시각에 가장 가까운 시간값
  const hrs = days.flatMap(d => d.all), nowT = Date.now();
  const cur = hrs.reduce((b, h) => Math.abs(new Date(h.time + ":00+09:00") - nowT) < Math.abs(new Date(b.time + ":00+09:00") - nowT) ? h : b, hrs[0]);
  if (cur) { $("#h-t").textContent = `${Math.round(cur.t)}°`; $("#h-w").textContent = `풍속 ${cur.ws.toFixed(1)} m/s · 체감 ${Math.round(cur.feel)}°`; }
  const al = days.slice(0, 2).flatMap((d, i) => d.alerts.filter(a => a.sev !== "info").map(a => ({ ...a, i, d })));
  $("#h-st").textContent = al.length ? `오늘·내일 경보 ${al.length}건` : "오늘·내일 작업기준 도달 없음";
  $("#h-st").className = "h-st " + (al.length ? "bad" : "ok");
  // 크레인 콜아웃: 사흘 중 기준 넘는 첫날, 없으면 가장 센 날
  const over = days.findIndex(d => d.gustMax >= WIND), k = over >= 0 ? over : days.reduce((b, d, i) => d.gustMax > days[b].gustMax ? i : b, 0), d = days[k];
  $("#co-wx").classList.toggle("bad", over >= 0);
  $("#co-wx-d").textContent = over >= 0 ? (k === 0 ? "오늘" : `D-${k}`) : "정상";
  $("#co-wx-t").textContent = over >= 0 ? "크레인 · 고소작업 중지" : "크레인 · 고소작업 가능";
  $("#co-wx-s").innerHTML = `${esc(dayName(d.date, k))} 순간 <b class="num">${d.gustMax.toFixed(1)}</b> m/s · 기준 ${WIND}`;
  // 풍속 막대
  const top = Math.max(WIND * 1.4, ...days.map(x => x.gustMax));
  $("#hw-bars").innerHTML = `<div class="hw-plot"><div class="hw-line" style="bottom:${WIND / top * 100}%"><span>기준 ${WIND}</span></div>` + days.map(x => { const p = Math.max(3, x.gustMax / top * 100);
    return `<div class="hw-c${x.gustMax >= WIND ? " over" : ""}"><i style="height:${p}%"></i><span class="num" style="bottom:calc(${p}% + 4px)">${x.gustMax.toFixed(1)}</span></div>`; }).join("") + `</div><div class="hw-x">${days.map((x, i) => `<em>${esc(dayName(x.date, i).split(" ")[0])}</em>`).join("")}</div>`;
  const cold = days.reduce((b, x) => x.tMin < b.tMin ? x : b, days[0]);
  const ca = days.flatMap(x => x.alerts).find(a => a.kind === "cold" || a.kind === "heat");
  $("#hw-foot").innerHTML = ca ? `${esc(ca.title.split(" — ")[0])} — <b>${esc(dayName(days[days.findIndex(x => x.alerts.includes(ca))].date, days.findIndex(x => x.alerts.includes(ca))))}</b>`
    : `사흘 최저 <b class="num">${cold.tMin.toFixed(0)}°C</b> · 최고 <b class="num">${Math.max(...days.map(x => x.tMax)).toFixed(0)}°C</b>`;
}
loadWx(); setInterval(loadWx, 30 * 60 * 1000);

/* ================= 홈: 월간 서류 마감 ================= */
async function loadDocs() {
  const el = $("#d-docs"); if (!el) return;
  const { data: rules, error } = await sbt.from("doc_rules").select("*").order("ord");
  if (error) { el.innerHTML = `<div class="wx-a">불러오지 못했습니다</div>`; return; }
  const t = new Date(Date.now() + 9 * 3600e3), y = t.getUTCFullYear(), m = t.getUTCMonth() + 1;
  const pm = m === 1 ? [y - 1, 12] : [y, m - 1], nm = m === 12 ? [y + 1, 1] : [y, m + 1];
  const occ = [...occurrences(rules, ...pm), ...occurrences(rules, y, m), ...occurrences(rules, ...nm)];
  const { data: recs } = await sbt.from("doc_records").select("key,period,status").in("period", [...new Set(occ.map(o => o.period))]);
  const R = Object.fromEntries((recs || []).map(r => [r.key + "|" + r.period, r]));
  const now = new Date(y, m - 1, t.getUTCDate());
  const list = occ.map(o => ({ o, s: docState(o, R[o.rule.key + "|" + o.period]) }))
    .filter(x => x.s === "soon" || (x.s === "late" && (x.o.rule.cycle !== "W" || now - x.o.due < 7 * 864e5))); // 매주 항목은 지난 1주일 것만
  el.innerHTML = list.length ? list.slice(0, 6).map(({ o, s }) => `<div class="wx-a ${s === "late" ? "danger" : "warn"}"><b>${dday(o.due)}</b> ${esc(o.rule.name.replace(/\s*\(.*$/, ""))}</div>`).join("") + (list.length > 6 ? `<div class="wx-a">외 ${list.length - 6}건</div>` : "")
    : `<div class="wx-a ok">마감 임박·지난 서류 없음</div>`;
  $("#docs-n").textContent = list.length ? `${list.length}건` : ""; $("#docs-n").hidden = !list.length;
  // 이번 달 막대 (완료 / 남음 / 지남)
  const cur = occ.filter(o => o.due.getFullYear() === y && o.due.getMonth() === m - 1).map(o => docState(o, R[o.rule.key + "|" + o.period])).filter(x => x !== "skip");
  const c = { done: cur.filter(x => x === "done").length, late: cur.filter(x => x === "late").length }; c.open = cur.length - c.done - c.late;
  $("#kv-dn").innerHTML = cur.length ? `${c.done}<small> / ${cur.length} 완료</small>` : `<small>이번 달 일정 없음</small>`;
  $("#kb-docs").innerHTML = cur.length ? [["done", c.done], ["open", c.open], ["late", c.late]].filter(x => x[1]).map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join("") : "";
  $("#kl-docs").innerHTML = `<span><i class="dk"></i>완료 ${c.done}</span><span><i></i>남음 ${c.open}</span><span class="bad"><i class="or"></i>지남 ${c.late}</span>`;
  const late = list.filter(x => x.s === "late");
  $("#kv-docs").textContent = late.length ? `지남 ${late.length}` : list.length ? `임박 ${list.length}` : "정상";
  $("#k-docs").classList.toggle("alert", !!late.length);
  const f = list[0];
  $("#co-docs").classList.toggle("bad", !!late.length);
  $("#co-docs-d").textContent = f ? dday(f.o.due) : "정상";
  $("#co-docs-t").textContent = f ? f.o.rule.name.replace(/\s*\(.*$/, "") : "마감 임박·지난 서류 없음";
  $("#co-docs-s").textContent = list.length > 1 ? `외 ${list.length - 1}건 · ${late.length ? `지남 ${late.length}건` : "임박"}` : f ? (f.s === "late" ? "마감 지남" : "마감 임박") : "이번 달 서류 확인";
}
loadDocs(); setInterval(loadDocs, 30 * 60 * 1000);

/* ================= 홈: 신규채용자 · 보호구 착용 사진대지 (이름·개인정보는 화면에 안 씀, 건수만) ================= */
async function loadNh() {
  const kst = t => new Date(new Date(t).getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const [nh, pp] = await Promise.all([sbt.from("newhire").select("created_at,name").gte("created_at", since), sbt.from("ppe_photo").select("name").gte("created_at", new Date(Date.now() - 60 * 864e5).toISOString())]);
  if (nh.error) { $("#co-nh-t").textContent = "불러오지 못했습니다"; return; }
  const got = new Set((pp.data || []).map(r => (r.name || "").replace(/\s/g, "")));
  const rows = (nh.data || []).map(r => ({ d: kst(r.created_at), ok: got.has((r.name || "").replace(/\s/g, "")) }));
  const days = Array.from({ length: 14 }, (_, i) => kst(Date.now() - (13 - i) * 864e5));
  $("#kb-nh").innerHTML = days.map(d => { const a = rows.filter(r => r.d === d), miss = a.filter(r => !r.ok).length;
    return `<i class="${!a.length ? "" : miss ? "or" : "dk"}" title="${+d.slice(5, 7)}/${+d.slice(8)} · ${a.length ? `투입 ${a.length}명${miss ? ` · 미제출 ${miss}` : ""}` : "투입 없음"}"></i>`; }).join("");
  const miss = rows.filter(r => !r.ok).length;
  $("#kv-nhn").textContent = `${rows.length}명`;
  $("#kv-nh").innerHTML = rows.length ? `${Math.round((rows.length - miss) / rows.length * 100)}<small>% 제출</small>` : `<small>투입 없음</small>`;
  $("#k-nh").classList.toggle("alert", !!miss);
  const wk = rows.filter(r => r.d >= days[7]), wm = wk.filter(r => !r.ok).length;
  $("#co-nh").classList.toggle("bad", !!wm);
  $("#co-nh-d").textContent = `${wk.length}명`;
  $("#co-nh-t").textContent = wk.length ? (wm ? `사진대지 ${wm}명 미제출` : "사진대지 모두 제출") : "최근 7일 투입 없음";
  $("#co-nh-s").textContent = "문진표 · 보호구 착용 사진대지";
}
loadNh(); setInterval(loadNh, 30 * 60 * 1000);

/* ================= 홈: 상자 배치 (끌어서 옮기기, 이 브라우저에 저장) ================= */
const LAY_KEY = "pms.homeLayout";
const cols = () => [...document.querySelectorAll("#dash-grid > .col")];
const cardsIn = c => [...c.querySelectorAll(":scope > .card[data-k]")];
const defLayout = cols().map(c => cardsIn(c).map(x => x.dataset.k));
function applyLayout(lay) {
  if (!Array.isArray(lay)) return;
  const all = Object.fromEntries([...document.querySelectorAll("#dash-grid .card[data-k]")].map(x => [x.dataset.k, x])), used = new Set();
  lay.forEach((ks, i) => { const c = cols()[i]; if (!c) return; ks.forEach(k => { if (all[k] && !used.has(k)) { c.append(all[k]); used.add(k); } }); });
  Object.keys(all).forEach(k => { if (!used.has(k)) cols()[defLayout.findIndex(a => a.includes(k))]?.append(all[k]); }); // 새로 생긴 상자는 기본 자리
}
const saveLayout = () => store.set(LAY_KEY, cols().map(c => cardsIn(c).map(x => x.dataset.k)));
applyLayout(store.get(LAY_KEY, null));
document.querySelectorAll("#dash-grid .card[data-k] .card-h").forEach(h => h.querySelector("h3").insertAdjacentHTML("afterbegin", '<span class="grip" title="끌어서 옮기기">⠿</span>'));
function setEdit(on) {
  $("#dash-grid").classList.toggle("editing", on);
  $("#lay-edit").innerHTML = on ? `${icon("check")}완료` : `${icon("move")}배치 편집`; $("#lay-edit").classList.toggle("primary", on);
  $("#lay-reset").hidden = !on; $("#lay-tip").hidden = !on;
  if (!on) saveLayout();
}
$("#lay-edit").onclick = () => setEdit(!$("#dash-grid").classList.contains("editing"));
$("#lay-reset").onclick = () => { applyLayout(defLayout); saveLayout(); toast("기본 배치로 돌렸습니다"); };
$("#dash-grid").addEventListener("pointerdown", e => {
  if (!$("#dash-grid").classList.contains("editing")) return;
  const card = e.target.closest(".card[data-k]"); if (!card || e.target.closest("button,a,input,select,textarea")) return;
  e.preventDefault();
  const r = card.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
  const ph = document.createElement("div"); ph.className = "card-ph"; ph.style.height = r.height + "px"; card.after(ph);
  Object.assign(card.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", zIndex: 999, pointerEvents: "none" }); card.classList.add("dragging");
  const pane = $("#home");
  const move = ev => {
    card.style.left = ev.clientX - dx + "px"; card.style.top = ev.clientY - dy + "px";
    // 가장자리에서 자동 스크롤
    if (ev.clientY < 70) pane.scrollTop -= 14; else if (ev.clientY > innerHeight - 70) pane.scrollTop += 14;
    let col = cols().find(c => { const b = c.getBoundingClientRect(); return ev.clientX >= b.left && ev.clientX <= b.right; });
    if (!col) col = cols().reduce((a, c) => { const b = c.getBoundingClientRect(), d = Math.abs(ev.clientX - (b.left + b.right) / 2); return d < a.d ? { c, d } : a; }, { d: 1e9 }).c;
    if (getComputedStyle($("#dash-grid")).gridTemplateColumns.split(" ").length < 2) col = cols().find(c => { const b = c.getBoundingClientRect(); return ev.clientY <= b.bottom; }) || cols().at(-1); // 한 줄 화면
    const before = cardsIn(col).filter(x => x !== card).find(x => { const b = x.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    before ? col.insertBefore(ph, before) : col.append(ph);
  };
  const up = () => {
    removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
    ph.replaceWith(card); card.removeAttribute("style"); card.classList.remove("dragging"); saveLayout();
  };
  addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
});

/* ================= 시작 ================= */
await loadSite();
store.get("pms.tabs", []).forEach(id => { if (ITEM[id] && !ITEM[id].newWindow) openTab(id); });
activate("home");
