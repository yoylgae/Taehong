// SKEP Rules — 모바일 법령·원청 기준 찾기 (skeprules.vercel.app)
// AI·API 키 없음. 법령: /law/laws.json, 쉬운 설명: /law/easy.json (공개 법령)
// SKEP 기준·쉬운 설명: Supabase kb_bp / kb_bp_easy (비밀번호 통과자만 — 공개 저장소에 원청 자료 없음)
import { sb, esc } from "/lib/db.js";
import { mountWeather } from "/rules/wx.js";
import { mountNewhire } from "/rules/newhire.js";
import { mountPpePhoto } from "/rules/ppephoto.js";
import { mountDailyOk } from "/rules/dailyok.js";
const $ = s => document.querySelector(s);
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem("rules." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("rules." + k, JSON.stringify(v)); } catch {} } };

const SHORT = { 기준규칙: "안전보건규칙", 법: "산안법", 령: "산안법 시행령", 칙: "산안법 시행규칙", 중처법: "중대재해처벌법", 중처령: "중처법 시행령", 전안법: "전기안전관리법", 전안령: "전기안전관리법 시행령", 전안칙: "전기안전관리법 시행규칙" };
const SYN = {
  스카이: "고소작업대", 렌탈: "고소작업대", 시저: "고소작업대", 고소작업차: "고소작업대", 우마: "말비계", 아시바: "비계", 족장: "작업발판",
  안전벨트: "안전대 안전고리", 하네스: "안전대", 그네식: "안전대", 카고: "이동식 크레인", 카고크레인: "이동식 크레인", 크레인: "양중기 크레인", 줄걸이: "와이어로프 달기구 슬링",
  분전반: "분전반 배전반 전기기계기구 충전부", 판넬: "분전반 배전반", 누전: "누전차단기 감전", 감전: "감전 충전부 전기", loto: "잠금장치 꼬리표 정전작업", 엘오티오: "잠금장치 꼬리표 정전",
  활선: "활선작업 충전전로", 정전: "정전전로 정전작업", 접지: "접지 감전", 가설전기: "임시 전기 배선 이동전선 릴선", 임시전기: "임시 배선 이동전선 릴선",
  전선: "배선 이동전선 피복", 릴선: "릴선 이동전선 배선", 용접: "용접 화재감시자 불티 화재위험작업", 화기: "화기작업 화재위험작업 화재감시자 불티", 질식: "밀폐공간 산소결핍",
  맨홀: "밀폐공간", 폭염: "폭염 혹서기 온열 고열 휴식", 더위: "폭염 혹서기 온열", 열사병: "온열질환 고열 폭염", 한파: "한랭 혹한기 동절기", 추위: "한랭 혹한기",
  개구부: "개구부 덮개 안전난간", 낙하: "낙하물 비래", 떨어짐: "추락", 넘어짐: "전도", 끼임: "협착 끼임", 부딪힘: "충돌",
  tbm: "TBM 안전조회 작업 전 안전점검회의", 위험성평가: "위험성평가", msds: "물질안전보건자료", 특별교육: "특별교육", 신규교육: "채용 시 교육",
  그라인더: "연삭기 숫돌 그라인더", 절단기: "절단 둥근톱", 전동공구: "전기기계기구 접지 누전차단기", 사다리: "사다리 이동식 사다리", 비계: "비계 작업발판",
  지게차: "지게차 차량계 하역운반기계", 굴착기: "굴착기 차량계 건설기계", 백호: "굴착기 차량계 건설기계", 추락: "추락 작업발판 안전난간 안전대 생명줄",
  보호구: "보호구 안전모 안전화", 안전관리비: "산업안전보건관리비", 작업허가: "작업허가 PTW", ptw: "작업허가 PTW", 골든룰: "Golden Rules 골든룰 One Strike",
  퇴출: "출입금지 퇴출 상벌", 벌칙: "상벌 카드", 강풍: "풍속 강풍 작업중지", 바람: "풍속 강풍", 생명줄: "생명줄 Life-Line 안전대",
};
// [아이콘, 이름, 검색어, 법 핵심조문 [법, 제목 일부], 원청 핵심기준 [제목 일부]]
const TOPICS = [
  ["🪜", "사다리", "이동식 사다리 사다리식 통로", [["기준규칙", "추락의 방지"], ["기준규칙", "사다리식 통로"]], ["S-5-03"]],
  ["🏗", "고소작업대", "고소작업대 시저 스카이", [["기준규칙", "고소작업대"]], ["S-4-02 고소작업대 상부", "S-4-02 고소작업대(시저)", "S-4-02 고소작업대 작업 종료"]],
  ["🚧", "개구부·난간", "개구부 안전난간 덮개", [["기준규칙", "개구부"], ["기준규칙", "안전난간"]], ["골든룰 ①"]],
  ["🧱", "비계·말비계", "비계 작업발판 말비계 이동식비계", [["기준규칙", "작업발판의 구조"], ["기준규칙", "말비계"], ["기준규칙", "이동식비계"]], ["S-5-05", "S-5-04", "S-5-01 비계 설치 기준", "S-5-01 비계 설치·해체"]],
  ["🪢", "생명줄·안전대", "생명줄 안전대 부착설비 안전고리", [["기준규칙", "안전대의 부착설비"]], ["S-5-02"]],
  ["⚡", "감전·분전반", "감전 충전부 분전반 누전차단기 접지", [["기준규칙", "전기 기계ㆍ기구 등의 충전부 방호"], ["기준규칙", "누전차단기"], ["기준규칙", "전기 기계ㆍ기구의 접지"]], []],
  ["🔒", "정전·LOTO", "정전전로 잠금장치 꼬리표 검전", [["기준규칙", "정전전로에서의 전기작업"]], []],
  ["🔌", "릴선·임시배선", "릴선 이동전선 임시 배선 꽂음접속기", [["기준규칙", "배선 등의 절연피복"], ["기준규칙", "꽂음접속기"], ["기준규칙", "통로바닥에서의 전선"]], ["S-6-09"]],
  ["🔆", "활선·근접", "충전전로 접근한계거리 활선", [["기준규칙", "충전전로에서의 전기작업"], ["기준규칙", "충전전로 인근"]], []],
  ["🔥", "화기·용접", "화기작업 용접 화재감시자 불티", [["기준규칙", "화재감시자"], ["기준규칙", "화재위험작업 시의 준수사항"]], ["S-3-01 화기작업 안전기준", "S-3-01 화재감시자", "S-3-01 화기작업 구간", "S-3-02 용접작업 인원", "S-3-02 용접기"]],
  ["🫁", "밀폐공간", "밀폐공간 산소결핍 유해가스", [["기준규칙", "밀폐공간 작업 프로그램"], ["기준규칙", "산소 및 유해가스 농도"]], ["H-2-02 밀폐공간 — ", "H-2-02 밀폐공간 작업"]],
  ["🪝", "양중·줄걸이", "양중 와이어로프 달기구 슬링 샤클", [["기준규칙", "와이어로프 등 달기구의 안전계수"], ["기준규칙", "변형되어 있는 훅"]], []],
  ["🚜", "지게차·장비", "지게차 차량계 하역운반기계 유도원", [["기준규칙", "탑승의 제한"]], ["S-4-07", "S-1-02 감시자"]],
  ["🌡", "폭염·한파", "폭염 혹서기 한랭 혹한기 휴식", [["기준규칙", "온도ㆍ습도 조절"], ["기준규칙", "고열ㆍ폭염장해 예방"], ["기준규칙", "한랭장해 예방"]], ["H-2-03", "H-2-04"]],
  ["🌬", "강풍", "풍속 강풍 작업중지 악천후", [["기준규칙", "악천후 및 강풍"]], ["S-3-12"]],
  ["📋", "작업허가·TBM", "작업허가 PTW TBM 안전조회 위험성평가", [["법", "위험성평가의 실시"]], ["S-2-04", "S-2-09", "9개 위험작업"]],
  ["🟥", "골든룰·상벌", "골든룰 상벌 출입금지 카드", [["법", "근로자의 작업중지"]], ["S-1-03", "골든룰 6가지", "골든룰 ①", "S-2-12 상벌", "S-2-12 Safety Ground"]],
  ["🦺", "보호구·복장", "보호구 안전모 조끼 장갑", [["기준규칙", "보호구의 지급"]], ["S-1-06", "S-3-11"]],
];

/* ── 검색 엔진 (한글 2글자 BM25) ── */
function toks(s) { const o = []; for (const w of String(s).toLowerCase().match(/[가-힣]+|[a-z0-9]+/g) || []) { if (/^[가-힣]+$/.test(w)) { if (w.length === 1) o.push(w); else for (let i = 0; i < w.length - 1; i++) o.push(w.slice(i, i + 2)); } else if (w.length > 1) o.push(w); } return o; }
function makeIndex(docs, f) { const post = new Map(); let tot = 0; const lens = docs.map((d, i) => { const tf = new Map(), tk = f(d); tot += tk.length; tk.forEach(x => tf.set(x, (tf.get(x) || 0) + 1)); tf.forEach((n, x) => { let p = post.get(x); if (!p) post.set(x, p = []); p.push([i, n]); }); return tk.length; }); return { post, lens, avg: tot / Math.max(1, docs.length), N: docs.length }; }
function bm25(ix, wq) { const sc = new Map(); wq.forEach((w, x) => { const p = ix.post.get(x); if (!p) return; const idf = Math.log(1 + (ix.N - p.length + .5) / (p.length + .5)); for (const [i, n] of p) { const L = ix.lens[i]; sc.set(i, (sc.get(i) || 0) + w * idf * n * 2.2 / (n + 1.2 * (.25 + .75 * L / ix.avg))); } }); return sc; }
function expand(q) {
  const words = q.toLowerCase().split(/[\s,·/]+/).filter(Boolean), extra = [];
  words.forEach(w => { const k = w.replace(/[은는이가을를의에서도]$/, ""); if (SYN[k]) extra.push(SYN[k]); else if (SYN[w]) extra.push(SYN[w]); });
  const wq = new Map(); toks(q).forEach(x => wq.set(x, 1)); toks(extra.join(" ")).forEach(x => { if (!wq.has(x)) wq.set(x, .6); });
  return { wq, marks: [...new Set([...words, ...extra.join(" ").split(/\s+/)].filter(w => w.length >= 2))] };
}
const rank = (sc, min) => { const a = [...sc].sort((x, y) => y[1] - x[1]); const top = a[0]?.[1] || 0; return a.filter(([, s]) => s >= top * min).slice(0, 60).map(([i]) => i); };

/* ── 표시 도우미 ── */
function hl(t, marks) { let h = esc(t); (marks || []).slice().sort((a, b) => b.length - a.length).forEach(w => { const e = esc(w); if (e.length >= 2) h = h.split(e).join(`\u0001${e}\u0002`); }); return h.replace(/\u0001/g, "<mark>").replace(/\u0002/g, "</mark>"); }
const UNIT = "(?:밀리암페어|센티미터|밀리미터|킬로그램|킬로볼트|볼트암페어|미터|볼트|암페어|퍼센트|도|초|분|시간|명|개월|년|개|(?:mA|kV|kg|cm|mm|m|V|A|ppm|LEL|km\\/h|kgf)(?![A-Za-z])|%|℃)";
const NUM_RE = new RegExp(`((?:영하\\s*)?\\d+(?:[.,~]\\d+)?(?:천)?\\s*${UNIT}(?:\\s*(?:이상|이하|이내|초과|미만|마다))?)`, "g");
const bnum = h => h.replace(NUM_RE, '<b class="num">$1</b>');
function snip(t, marks, n = 120) { const s = t.replace(/\s+/g, " "); let at = -1; for (const w of marks || []) { const i = s.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; } const st = Math.max(0, at - 30); return (st ? "…" : "") + s.slice(st, st + n); }
const artNo = a => a.bx || `제${a.n}조${a.s ? "의" + a.s : ""}`;
let L = null, A = [], AIX, BP = [], BIX, EASY = {}, BEL = [], BEASY = {};
const ekey = a => `${a.l}|${a.n}|${a.s}`, bkey = b => `${b.d}|${b.p}`;
const lawName = k => L.laws.find(x => x.k === k)?.n || k;
const artUrl = a => a.u || `https://www.law.go.kr/법령/${encodeURIComponent(lawName(a.l).replace(/\s+/g, ""))}/${encodeURIComponent(artNo(a))}`;
function xref(h, a) {
  const base = a.l.startsWith("중처") ? ["중처법", "중처령"] : a.l.startsWith("전안") ? ["전안법", "전안령"] : ["법", "령"];
  return h.replace(/(법\s|영\s)?제(\d+)조(의(\d+))?/g, (m, pre, n, _, s) => `<a class="xref" data-l="${pre?.startsWith("법") ? base[0] : pre?.startsWith("영") ? base[1] : a.l}" data-n="${n}" data-s="${s || 0}">${m}</a>`);
}
function fmtLaw(t, marks, a) {
  return t.split("\n").filter(x => x.trim()).map(line => {
    const ind = line.match(/^\s*/)[0].length, body = line.trim();
    if (/^[│┌└├┬┼┴─]/.test(body)) return `<div class="tbl">${esc(body)}</div>`;
    let h = xref(bnum(hl(body, marks)), a).replace(/&lt;(개정|신설|전문개정|본조신설|제목개정|삭제)[^&]*?&gt;/g, m => `<span class="rev">${m}</span>`);
    const cls = /^[①-⑳]/.test(body) ? "hang" : /^\d+(의\d+)?\./.test(body) ? "ho" : /^[가-하]\./.test(body) ? "mok" : ind >= 4 ? "mok" : ind ? "ho" : "hang";
    if (cls === "hang") h = h.replace(/^([①-⑳])/, '<span class="hn">$1</span>');
    return `<div class="${cls}">${h}</div>`;
  }).join("");
}
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2200); }
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("복사했습니다 — 카톡·TBM 공지에 붙여넣으세요"); } catch { const x = document.createElement("textarea"); x.value = t; document.body.append(x); x.select(); document.execCommand("copy"); x.remove(); toast("복사했습니다"); } }
async function share(title, text) { if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e?.name === "AbortError") return; } } copy(text); }

/* ── 글자 크게 ── */
const big = ls.get("big", false); document.body.classList.toggle("big", big); $("#b-big").setAttribute("aria-pressed", big);
$("#b-big").onclick = () => { const on = !document.body.classList.contains("big"); document.body.classList.toggle("big", on); $("#b-big").setAttribute("aria-pressed", on); ls.set("big", on); };

/* ── 데이터 불러오기 ── */
async function load() {
  const [lj, ez, bp, be] = await Promise.all([
    fetch("/law/laws.json").then(r => r.ok ? r.json() : Promise.reject(new Error("법령 " + r.status))),
    fetch("/law/easy.json").then(r => r.ok ? r.json() : {}).catch(() => ({})),
    sb.from("kb_bp").select("id,d,p,t").order("id").limit(5000).then(r => r.error ? [] : r.data).catch(() => []),
    sb.from("kb_bp_easy").select("d,p,title,one,items,ord").order("ord").then(r => r.error ? [] : r.data).catch(() => []),
  ]);
  L = lj; A = lj.a; EASY = ez; BP = bp; BEL = be; be.forEach(e => BEASY[`${e.d}|${e.p}`] = e);
  AIX = makeIndex(A, a => { const h = toks(a.h), e = EASY[ekey(a)]; return [...h, ...h, ...h, ...toks(a.t), ...toks(a.c), ...(e ? toks(e.one + " " + e.do.join(" ")) : [])]; });
  BIX = makeIndex(BP, b => { const e = BEASY[bkey(b)], et = e ? toks(e.title + " " + e.one + " " + e.items.join(" ")) : []; return [...toks(b.d), ...toks(b.t), ...et, ...et]; });
  $("#loading").hidden = true;
  $("#n-law").textContent = `쉬운 설명 ${Object.keys(EASY).filter(k => k !== "_").length}개 조문`;
  $("#n-bp").textContent = BP.length ? `쉬운 설명 ${BEL.length}개 기준` : "불러오지 못함 — 다시 로그인해 보세요";
  const eff = L.laws.filter(x => ["기준규칙", "법"].includes(x.k)).map(x => `${SHORT[x.k]} ${x.eff}`).join(", ");
  $("#info").textContent = `법령 ${A.length.toLocaleString()}개 조문(${eff} 시행본 기준) · SKEP 용인 FAB 1기 지원시설 안전보건표준·BP가이드 ${BP.length}쪽. 쉬운 설명은 이해를 돕는 요약이며 정확한 기준은 원문을 따릅니다. 법과 원청 기준이 다르면 더 엄격한 쪽을 따르세요.`;
  renderHero();
}

/* ── 첫 화면 ── */
function renderHero() {
  const g = BEL.find(e => e.title.includes("S-1-03")), g6 = BEL.find(e => e.title.includes("6가지"));
  if (!g) { $("#hero").innerHTML = ""; return; }
  const rules = g.items.filter(x => /^[①-⑤]/.test(x));
  $("#hero").innerHTML = `<div class="hero"><span class="k">ONE STRIKE OUT</span><h3>현장 필수 안전수칙 (골든룰)</h3><ol>${rules.map(x => `<li>${esc(x.replace(/^[①-⑤]\s*/, ""))}</li>`).join("")}</ol>${g6 ? `<div class="chg"><b>📢 변경 공지 (9/1 시행, 6가지로 변경)</b><ul>${g6.items.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join("")}</ul><small>최종 6가지 항목은 원청 공지로 확인하세요</small></div>` : ""}<button class="more" id="h-more">위반하면? 제재 기준 보기</button></div>`;
  $("#h-more").onclick = () => openBp(BP.findIndex(b => b.d === g.d && b.p === g.p));
}
TOPICS.forEach(([ic, n, q, lp, bpp]) => { const b = document.createElement("button"); b.className = "tile"; b.innerHTML = `<i>${ic}</i><b>${n}</b>`; b.onclick = () => go({ q, topic: n }); $("#tiles").append(b); });
function renderRecent() {
  const r = ls.get("recent", []);
  $("#recent").innerHTML = r.length ? `<h2 class="h">최근 찾은 말</h2><div class="chips">${r.map(x => `<button>${esc(x)}</button>`).join("")}</div>` : "";
  $("#recent").querySelectorAll("button").forEach(b => b.onclick = () => go({ q: b.textContent }));
}
renderRecent();
$("#l-law").onclick = () => go({ list: "law" });
$("#l-bp").onclick = () => go({ list: "bp" });

/* ── 화면 이동 (뒤로가기 지원) ── */
let view = "all", cur = null;
document.querySelectorAll("#seg button").forEach(b => b.onclick = () => { view = b.dataset.v; document.querySelectorAll("#seg button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderRes(); });
function go(st, push = true) {
  if (push) history.pushState(st, "", st.tab ? "?tab=" + st.tab : st.q ? "?q=" + encodeURIComponent(st.q) : st.list ? "?list=" + st.list : "/");
  apply(st);
}
function apply(st) {
  closeSheet(false);
  cur = st || {};
  const tab = ["photo", "wx", "new", "ppe", "ok"].includes(cur.tab) ? cur.tab : "", home = !tab && !cur.q && !cur.list;
  document.querySelectorAll("#tabbar button").forEach(b => b.dataset.t === (tab || "find") ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  $("#v-photo").hidden = tab !== "photo"; $("#v-wx").hidden = tab !== "wx"; $("#v-new").hidden = tab !== "new"; $("#v-ppe").hidden = tab !== "ppe"; $("#v-ok").hidden = tab !== "ok";
  document.body.classList.toggle("nh-mode", tab === "new" || tab === "ppe" || tab === "ok");
  if (tab === "new") nhView?.show(); if (tab === "ppe") ppView?.show(); if (tab === "ok") okView?.show(); $("#f").hidden = !!tab;
  $("#v-home").hidden = !home; $("#v-res").hidden = home || !!tab; $("#seg").hidden = home || !!tab;
  if (tab === "wx") wxView?.show();
  if (tab) { window.scrollTo(0, 0); return; }
  $("#q").value = cur.topic || cur.q || ""; $("#clr").hidden = !cur.q;
  if (home) { renderRecent(); window.scrollTo(0, 0); return; }
  if (!L) { $("#res").innerHTML = `<div class="loading"><div class="spin"></div>불러오는 중…</div>`; return; }
  search(); window.scrollTo(0, 0);
}
let skipPop = false;
addEventListener("popstate", e => { if (skipPop) { skipPop = false; return; } if ($("#sheet").hidden === false && !e.state?.sheet) { closeSheet(false); return; } apply(e.state || fromUrl()); });
function fromUrl() { const u = new URLSearchParams(location.search); return { q: u.get("q") || "", list: u.get("list") || "", tab: u.get("tab") || "" }; }
document.querySelectorAll("#tabbar button").forEach(b => b.onclick = () => go(b.dataset.t === "find" ? {} : { tab: b.dataset.t }));
$("#f").onsubmit = e => { e.preventDefault(); const q = $("#q").value.trim(); if (!q) return; $("#q").blur(); const r = ls.get("recent", []).filter(x => x !== q); r.unshift(q); ls.set("recent", r.slice(0, 8)); go({ q }); };
$("#q").oninput = () => $("#clr").hidden = !$("#q").value;
$("#clr").onclick = () => { $("#q").value = ""; $("#clr").hidden = true; $("#q").focus(); };
$("#home").onclick = e => { e.preventDefault(); go({}); };

/* ── 검색 ── */
const REF = /(안전보건규칙|기준규칙|규칙|시행규칙|시행령|중처법|중대재해|전기안전관리법|전안법|산안법|법)?\s*제?\s*(\d{1,3})\s*조(?:\s*의\s*(\d+))?/;
const REFKEY = { 안전보건규칙: "기준규칙", 기준규칙: "기준규칙", 규칙: "기준규칙", 시행규칙: "칙", 시행령: "령", 중처법: "중처법", 중대재해: "중처법", 전기안전관리법: "전안법", 전안법: "전안법", 산안법: "법", 법: "법" };
let R = { law: [], bp: [], pinL: [], pinB: [], marks: [], title: "" }, shown = { law: 20, bp: 20 };
function search() {
  shown = { law: 20, bp: 20 };
  if (cur.list === "law") { R = { law: Object.keys(EASY).filter(k => k !== "_").map(k => A.findIndex(a => !a.bx && ekey(a) === k)).filter(i => i >= 0), bp: [], pinL: [], pinB: [], marks: [], title: "근로자 필수 법 조문" }; view = "law"; syncSeg(); renderRes(); return; }
  if (cur.list === "bp") { const seen = new Set(), ids = []; BEL.forEach(e => { const i = BP.findIndex(b => b.d === e.d && b.p === e.p); if (i >= 0 && !seen.has(bkey(BP[i]))) { seen.add(bkey(BP[i])); ids.push(i); } }); R = { law: [], bp: ids, pinL: [], pinB: [], marks: [], title: "원청(SKEP) 필수 기준" }; view = "bp"; syncSeg(); renderRes(); return; }
  const q = cur.q, { wq, marks } = expand(q), topic = TOPICS.find(t => t[1] === cur.topic);
  const pinL = [], pinB = [];
  const m = q.match(REF);
  if (m) { const k = m[1] ? REFKEY[m[1]] : null; A.forEach((a, i) => { if (!a.bx && a.n === +m[2] && a.s === +(m[3] || 0) && (!k || a.l === k)) pinL.push(i); }); pinL.sort((x, y) => (A[x].l === "기준규칙" ? 0 : 1) - (A[y].l === "기준규칙" ? 0 : 1)); }
  if (topic) {
    topic[3].forEach(([k, w]) => { const i = A.findIndex(a => a.l === k && a.h.includes(w)); if (i >= 0 && !pinL.includes(i)) pinL.push(i); });
    topic[4].forEach(w => { const e = BEL.find(x => x.title.includes(w)); if (!e) return; const i = BP.findIndex(b => b.d === e.d && b.p === e.p); if (i >= 0 && !pinB.includes(i)) pinB.push(i); });
  }
  const onlyRef = m && q.replace(REF, "").trim().length < 2;
  let law = onlyRef ? [] : rank(bm25(AIX, wq), .15).filter(i => !pinL.includes(i));
  { const ez = law.slice(0, 12).filter(i => EASY[ekey(A[i])]); law = [...ez, ...law.filter(i => !ez.includes(i))]; }
  let bp = BP.length ? rank(bm25(BIX, onlyRef ? expand(pinL.map(i => A[i].h).join(" ")).wq : wq), .25) : [];
  { const seen = new Set(pinB.map(i => bkey(BP[i]))), ez = []; bp.slice(0, 12).forEach(i => { const k = bkey(BP[i]); if (BEASY[k] && !seen.has(k)) { seen.add(k); ez.push(i); } }); bp = [...ez, ...bp.filter(i => !ez.includes(i) && !seen.has(bkey(BP[i])))]; }
  R = { law, bp, pinL, pinB, marks, title: topic ? `${topic[0]} ${topic[1]}` : `"${q}"` };
  if (view !== "all" && !(view === "law" ? law.length + pinL.length : bp.length + pinB.length)) view = "all";
  syncSeg(); renderRes();
}
function syncSeg() {
  const nl = R.law.length + R.pinL.length, nb = R.bp.length + R.pinB.length;
  const [a, l, b] = document.querySelectorAll("#seg button");
  a.innerHTML = `전체`; l.innerHTML = `⚖ 법령 <span>${nl}</span>`; b.innerHTML = `🏗 원청기준 <span>${nb}</span>`;
  document.querySelectorAll("#seg button").forEach(x => x.setAttribute("aria-pressed", x.dataset.v === view));
}
function lawCard(i, pin) {
  const a = A[i], e = EASY[ekey(a)], b = document.createElement("button"); b.className = "card" + (pin ? " pin" : "");
  b.innerHTML = `<div class="tg"><span class="bd law L-${a.l}">${esc(SHORT[a.l])} ${esc(artNo(a))}</span>${e ? `<span class="bd ez">쉬운 설명</span>` : ""}${pin ? `<span class="bd law">핵심</span>` : ""}</div>
    <div class="tt">${hl(a.h, R.marks)}</div><div class="sn">${e ? "💡 " + bnum(hl(e.one, R.marks)) : a.t ? hl(snip(a.t, R.marks), R.marks) : "별표·서식 (PDF)"}</div>`;
  b.onclick = () => openLaw(i); return b;
}
function bpCard(i, pin) {
  const b0 = BP[i], e = BEASY[bkey(b0)], b = document.createElement("button"); b.className = "card" + (pin ? " pin" : "");
  b.innerHTML = `<div class="tg"><span class="bd bp">SKEP</span>${e ? `<span class="bd ezy">쉬운 설명</span>` : ""}${pin ? `<span class="bd bp">핵심</span>` : ""}</div>
    <div class="tt">${e ? hl(e.title, R.marks) : esc(b0.d) + ` <span style="font-weight:500;color:var(--mut)">${b0.p}쪽</span>`}</div>
    <div class="sn">${e ? "💡 " + bnum(hl(e.one, R.marks)) : hl(snip(b0.t, R.marks), R.marks)}</div>${e ? `<div class="src">${esc(b0.d)} · ${b0.p}쪽</div>` : ""}`;
  b.onclick = () => openBp(i); return b;
}
function renderRes() {
  const box = $("#res"); box.innerHTML = "";
  const head = (t, n) => { const d = document.createElement("div"); d.className = "rh"; d.innerHTML = `<b>${t}</b><span>${n}건</span>`; box.append(d); };
  const part = (kind) => {
    const pins = kind === "law" ? R.pinL : R.pinB, list = kind === "law" ? R.law : R.bp, mk = kind === "law" ? lawCard : bpCard;
    const lim = view === "all" ? Math.min(shown[kind], 5) : shown[kind];
    pins.forEach(i => box.append(mk(i, true)));
    list.slice(0, lim).forEach(i => box.append(mk(i)));
    const rest = list.length - lim;
    if (rest > 0) { const m = document.createElement("button"); m.className = "more"; m.textContent = view === "all" ? `${kind === "law" ? "법령" : "원청기준"} ${rest}건 더 보기` : `더 보기 (${rest}건)`; m.onclick = () => { if (view === "all") { view = kind; syncSeg(); } else shown[kind] += 20; renderRes(); }; box.append(m); }
  };
  const nl = R.law.length + R.pinL.length, nb = R.bp.length + R.pinB.length;
  if (view !== "bp" && nl) { head(view === "all" ? `⚖ 법령 조문 — ${R.title}` : R.title, nl); part("law"); }
  if (view !== "law" && nb) { if (view === "all") { const sp = document.createElement("div"); sp.style.height = "10px"; box.append(sp); } head(view === "all" ? `🏗 SKEP 원청기준 — ${R.title}` : R.title, nb); part("bp"); }
  if (!nl && !nb) box.innerHTML = `<div class="empty">찾는 내용이 없습니다.<br>다른 말로 찾아보세요. (예: 스카이, 우마, 릴선)</div>`;
  if (!BP.length && view !== "law") box.insertAdjacentHTML("beforeend", `<div class="empty">원청 기준을 불러오지 못했습니다. 다시 로그인해 보세요.</div>`);
}

/* ── 상세 화면 ── */
function openSheet(title, sub, body, acts) {
  $("#sh-t").innerHTML = `${title}<small>${sub}</small>`; $("#sh-body").innerHTML = ""; $("#sh-body").append(...body); $("#sh-acts").innerHTML = ""; $("#sh-acts").append(...acts);
  if ($("#sheet").hidden) history.pushState({ ...(history.state || cur), sheet: 1 }, "");
  $("#sheet").hidden = false; $("#sh-body").scrollTop = 0; document.body.style.overflow = "hidden";
}
function closeSheet(back = true) { if ($("#sheet").hidden) return; $("#sheet").hidden = true; document.body.style.overflow = ""; if (back && history.state?.sheet) { skipPop = true; history.back(); } }
$("#sh-back").onclick = () => closeSheet(true);
const el = (h) => { const d = document.createElement("div"); d.innerHTML = h; return d.firstElementChild || d; };
const btn = (t, f, cls = "") => { const b = document.createElement("button"); b.className = cls; b.innerHTML = t; b.onclick = f; return b; };
function easyHtml(one, items, y) { return `<div class="easy${y ? " y" : ""}"><div class="one">💡 ${bnum(hl(one, R.marks))}</div><ul>${items.map(x => `<li>${bnum(hl(x, R.marks))}</li>`).join("")}</ul><div class="note">이해를 돕기 위한 요약입니다. 정확한 기준은 아래 원문을 따릅니다.</div></div>`; }
function relSection(title, ids, mk) { if (!ids.length) return null; const s = el(`<div class="sec rel"><h4>${title}</h4></div>`); ids.forEach(i => s.append(mk(i))); return s; }
function openLaw(i) {
  const a = A[i], e = EASY[ekey(a)], parts = [];
  if (e) parts.push(el(easyHtml(e.one, e.do, false)));
  if (a.t) {
    const o = el(`<div class="sec"><h4>법 원문</h4><div class="orig">${fmtLaw(a.t, R.marks, a)}</div></div>`);
    if (e) { o.hidden = true; const f = btn("법 원문 펼쳐 보기 ▾", () => { o.hidden = false; f.remove(); }, "fold"); const w = el(`<div class="sec"></div>`); w.append(f); parts.push(w); }
    parts.push(o);
  } else parts.push(el(`<div class="sec"><div class="orig">별표·서식은 원문 PDF로 확인합니다.</div></div>`));
  if (BP.length) { const { wq } = expand(a.h + " " + (cur.q || "")); const ids = rank(bm25(BIX, wq), .3).filter(j => BEASY[bkey(BP[j])]).filter((j, k, arr) => arr.findIndex(x => bkey(BP[x]) === bkey(BP[j])) === k).slice(0, 3); const s = relSection("🏗 관련 원청(SKEP) 기준", ids, bpCard); if (s) parts.push(s); }
  const text = `${lawName(a.l)} ${artNo(a)}(${a.h})\n` + (e ? `▶ ${e.one}\n${e.do.map(x => "- " + x).join("\n")}\n` : a.t.slice(0, 1500));
  const lk = document.createElement("a"); lk.href = artUrl(a); lk.target = "_blank"; lk.rel = "noopener"; lk.textContent = a.u ? "원문 PDF" : "법령정보센터";
  openSheet(`${esc(SHORT[a.l])} ${esc(artNo(a))} ${esc(a.h)}`, esc(a.c || lawName(a.l)), parts, [btn("공유", () => share(`${artNo(a)} ${a.h}`, text), "pri"), btn("복사", () => copy(text)), lk]);
  $("#sh-body").querySelectorAll("a.xref").forEach(x => x.onclick = ev => { ev.preventDefault(); const j = A.findIndex(z => !z.bx && z.l === x.dataset.l && z.n === +x.dataset.n && z.s === +x.dataset.s); if (j >= 0) openLaw(j); else toast("해당 조문을 찾지 못했습니다"); });
}
function openBp(i) {
  if (i < 0) return;
  const b = BP[i], e = BEASY[bkey(b)], parts = [];
  if (e) parts.push(el(easyHtml(e.one, e.items, true)));
  const pageText = BP.filter(x => x.d === b.d && x.p === b.p).map(x => x.t).join("\n");
  const o = el(`<div class="sec"><h4>원문 (${esc(b.d)} ${b.p}쪽)</h4><div class="orig raw">${bnum(hl(pageText, R.marks))}</div>${/[a-z]{3,}\s[a-z]{3,}/i.test(pageText) && pageText.length < 900 ? `<div class="warnline">스캔본이라 글자가 일부 깨졌을 수 있습니다. 원본 문서를 확인하세요.</div>` : ""}</div>`);
  if (e) { o.hidden = true; const f = btn("원청 원문 펼쳐 보기 ▾", () => { o.hidden = false; f.remove(); }, "fold"); const w = el(`<div class="sec"></div>`); w.append(f); parts.push(w); }
  parts.push(o);
  const { wq } = expand((e ? e.title + " " + e.one : snip(b.t, [], 200)));
  const ids = rank(bm25(AIX, wq), .35).slice(0, 8).filter(j => EASY[ekey(A[j])]).slice(0, 3);
  const s = relSection("⚖ 관련 법 조문", ids, lawCard); if (s) parts.push(s);
  const text = e ? `[SKEP ${e.title}]\n▶ ${e.one}\n${e.items.map(x => "- " + x).join("\n")}\n(${b.d} ${b.p}쪽)` : `[${b.d} ${b.p}쪽]\n${pageText.slice(0, 1500)}`;
  openSheet(e ? esc(e.title) : esc(b.d), `${esc(b.d)} · ${b.p}쪽`, parts, [btn("공유", () => share(e ? e.title : b.d, text), "pri"), btn("복사", () => copy(text))]);
}

/* ── 📷 사진 점검 ── */
const SEVN = { 상: 3, 중: 2, 하: 1 };
let shots = [], pcur = 0, pres = null, busy = false;
const shrink = file => new Promise((ok, no) => {
  const fr = new FileReader(); fr.onerror = no;
  fr.onload = () => { const img = new Image(); img.onerror = no; img.onload = () => {
    const k = Math.min(1, 1568 / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL("image/jpeg", 0.85), im2 = new Image(); im2.onload = () => ok({ dataUrl, img: im2 }); im2.src = dataUrl;
  }; img.src = fr.result; }; fr.readAsDataURL(file);
});
async function addFiles(fl) {
  const fs = [...fl].filter(f => /^image\//.test(f.type)).slice(0, 3 - shots.length);
  if (!fs.length) { if (shots.length >= 3) toast("사진은 3장까지입니다"); return; }
  for (const f of fs) { try { shots.push(await shrink(f)); } catch { toast("읽을 수 없는 사진입니다"); } }
  pres = null; pcur = 0; renderShots(); $("#ph-res").innerHTML = "";
}
$("#ph-file").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
$("#ph-alb").onchange = e => { addFiles(e.target.files); e.target.value = ""; };
function renderShots() {
  const box = $("#ph-shots"); box.innerHTML = "";
  shots.forEach((s, i) => { const d = document.createElement("div"); d.innerHTML = `<img src="${s.dataUrl}" alt="사진 ${i + 1}"><button aria-label="사진 빼기">✕</button>`; d.querySelector("button").onclick = () => { shots.splice(i, 1); pres = null; $("#ph-res").innerHTML = ""; renderShots(); }; box.append(d); });
  $("#ph-cam").classList.toggle("sm", shots.length > 0); $("#ph-cam").hidden = shots.length >= 3;
  $("#ph-cam b").textContent = shots.length ? "한 장 더 찍기" : "사진 찍기";
  $("#ph-intro").hidden = shots.length > 0;
  $("#ph-run").disabled = !shots.length || busy;
}
$("#ph-run").onclick = async () => {
  if (!shots.length || busy) return;
  busy = true; renderShots();
  const t0 = Date.now(), box = $("#ph-res");
  box.innerHTML = `<div class="ph-busy"><div class="spin"></div><b>AI가 사진을 보는 중… <span id="ph-sec">0</span>초</b><small>보통 20~40초 걸립니다. 화면을 끄지 마세요.</small></div>`;
  const tick = setInterval(() => { const e = $("#ph-sec"); if (e) e.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
  try {
    const r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task: "photo", images: shots.map(s => s.dataUrl), context: $("#ph-ctx").value.trim() ? "작업 내용: " + $("#ph-ctx").value.trim() : "" }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "서버 오류 " + r.status);
    pres = j; pres.hazards = (j.hazards || []).map(h => ({ ...h, photo: Math.min(shots.length - 1, Math.max(0, +h.photo || 0)) })).sort((a, b) => (SEVN[b.severity] || 0) - (SEVN[a.severity] || 0));
    pcur = 0; renderPhotoRes(); box.scrollIntoView({ behavior: "smooth" });
  } catch (e) { box.innerHTML = `<div class="ph-box"><h4>분석하지 못했습니다</h4><ul><li>${esc(e.message)}</li><li>잠시 뒤 다시 눌러 보세요. (무료 AI가 붐비면 실패할 수 있습니다)</li></ul></div>`; }
  clearInterval(tick); busy = false; renderShots();
};
function drawPhoto(c, idx, scale = 1) {
  const s = shots[idx]; if (!s) return;
  const g = c.getContext("2d"); c.width = s.img.width; c.height = s.img.height; g.drawImage(s.img, 0, 0);
  const L = Math.max(c.width, c.height);
  (pres?.hazards || []).forEach((h, i) => {
    if (!Array.isArray(h.box) || h.box.length !== 4 || h.photo !== idx) return;
    const [x1, y1, x2, y2] = h.box.map((v, k) => v / 1000 * (k % 2 ? c.height : c.width));
    const col = h.severity === "상" ? "#d7261e" : h.severity === "하" ? "#13854a" : "#e8890c";
    g.lineWidth = Math.max(4, L / 220) * scale; g.strokeStyle = col; g.strokeRect(x1, y1, x2 - x1, y2 - y1);
    const r = Math.max(18, L / 40); g.fillStyle = col; g.beginPath(); g.arc(x1 + r * .3, y1 + r * .3, r, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.font = `900 ${r * 1.15}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x1 + r * .3, y1 + r * .35);
  });
}
function relFor(h) {
  const q = `${h.title} ${h.category || ""} ${h.evidence || ""}`, out = [];
  if (AIX) { const { wq } = expand(q); const i = rank(bm25(AIX, wq), .3).slice(0, 10).find(j => EASY[ekey(A[j])]); if (i != null) out.push({ k: "law", i, t: `⚖ ${SHORT[A[i].l]} ${artNo(A[i])} ${A[i].h}` }); }
  if (BIX && BP.length) { const { wq } = expand(q); const i = rank(bm25(BIX, wq), .3).slice(0, 10).find(j => BEASY[bkey(BP[j])]); if (i != null) out.push({ k: "bp", i, t: `🏗 ${BEASY[bkey(BP[i])].title}` }); }
  return out;
}
function renderPhotoRes() {
  const box = $("#ph-res"); box.innerHTML = "";
  const wrap = el(`<div class="ph-canvas"><canvas id="ph-cv"></canvas></div>`); box.append(wrap);
  if (shots.length > 1) { const pg = el(`<div class="ph-pg">${shots.map((_, i) => `<button data-i="${i}" aria-pressed="${i === pcur}">사진 ${i + 1}</button>`).join("")}</div>`); pg.onclick = e => { const b = e.target.closest("[data-i]"); if (b) { pcur = +b.dataset.i; renderPhotoRes(); } }; box.append(pg); }
  drawPhoto($("#ph-cv"), pcur);
  if (pres.scene) box.append(el(`<div class="ph-scene">📍 ${esc(pres.scene)}</div>`));
  if (!pres.hazards.length) box.append(el(`<div class="ph-box"><h4>뚜렷한 위험요인을 찾지 못했습니다</h4><ul><li>그래도 현장에서 직접 한 번 더 확인하세요.</li></ul></div>`));
  pres.hazards.forEach((h, n) => {
    const d = el(`<div class="hz s${esc(h.severity || "중")}"><div class="h"><span class="no">${n + 1}</span><b>${esc(h.title)}</b><span class="sv">${esc(h.severity || "중")}</span></div>
      <dl>${h.evidence ? `<dt>현황</dt><dd>${esc(h.evidence)}</dd>` : ""}${h.action ? `<dt>즉시조치</dt><dd>${esc(h.action)}</dd>` : ""}${h.improve ? `<dt>개선</dt><dd>${esc(h.improve)}</dd>` : ""}${h.law && h.law !== "확인 필요" ? `<dt>법</dt><dd>${esc(h.law)}</dd>` : ""}${shots.length > 1 ? `<dt>사진</dt><dd>${h.photo + 1}번</dd>` : ""}</dl>
      <div class="rels"></div><button class="x">✕ 잘못 본 항목이면 빼기</button></div>`);
    relFor(h).forEach(r => { const b = document.createElement("button"); b.className = r.k === "bp" ? "b" : ""; b.textContent = r.t; b.onclick = () => r.k === "law" ? openLaw(r.i) : openBp(r.i); d.querySelector(".rels").append(b); });
    d.querySelector(".x").onclick = () => { pres.hazards.splice(n, 1); renderPhotoRes(); toast("뺐습니다"); };
    if (h.photo !== pcur && shots.length > 1) d.onclick = e => { if (e.target.closest("button")) return; pcur = h.photo; renderPhotoRes(); };
    box.append(d);
  });
  if (pres.good?.length) box.append(el(`<div class="ph-box"><h4>👍 잘 지켜지고 있는 점</h4><ul>${pres.good.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`));
  if (pres.uncertain?.length) box.append(el(`<div class="ph-box"><h4>🔎 사진만으로 판단이 어려운 점 (현장 확인)</h4><ul>${pres.uncertain.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`));
  const acts = el(`<div class="ph-acts"></div>`);
  acts.append(btn("공유", () => share("사진 점검 결과", photoText()), "pri"), btn("복사", () => copy(photoText())), btn("사진 저장", savePhoto));
  box.append(acts);
}
function photoText() {
  const d = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), ctx = $("#ph-ctx").value.trim();
  return `[사진 점검 ${d}]${ctx ? " " + ctx : ""}\n` + (pres.hazards.length ? pres.hazards.map((h, n) => `${n + 1}. [${h.severity || "중"}] ${h.title}${h.evidence ? `\n- 현황: ${h.evidence}` : ""}${h.action ? `\n- 즉시조치: ${h.action}` : ""}${h.improve ? `\n- 개선: ${h.improve}` : ""}${h.law && h.law !== "확인 필요" ? `\n- 근거: ${h.law}` : ""}`).join("\n") : "뚜렷한 위험요인 없음");
}
async function savePhoto() {
  const c = document.createElement("canvas"); drawPhoto(c, pcur);
  const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", .88)), name = `사진점검_${pcur + 1}.jpg`;
  const file = new File([blob], name, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "사진 점검", text: photoText() }); return; } catch (e) { if (e?.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ── 🌤 날씨·작업중지 ── */
const wxView = mountWeather($("#v-wx"), {
  esc, el, btn, share, copy, toast,
  openBpDP: (d, p) => { if (!BP.length) return toast("원청 기준을 불러오는 중입니다"); const i = BP.findIndex(b => b.d === d && b.p === p); i >= 0 ? openBp(i) : toast("원문 쪽을 찾지 못했습니다"); },
  openLawRef: (l, n) => { if (!A.length) return toast("법령을 불러오는 중입니다"); const i = A.findIndex(a => !a.bx && a.l === l && a.n === n && a.s === 0); i >= 0 ? openLaw(i) : toast("조문을 찾지 못했습니다"); },
});

/* ── 🆕 신규채용자 ── */
const nhView = mountNewhire($("#v-new"), { esc, el, btn, toast, sb, exit: () => go({}) });
$("#go-new").onclick = () => go({ tab: "new" });
const ppView = mountPpePhoto($("#v-ppe"), { esc, toast, sb, exit: () => go({}) });
$("#go-ppe").onclick = () => go({ tab: "ppe" });
const okView = mountDailyOk($("#v-ok"), { esc, toast, sb, exit: () => go({}) });
$("#go-ok").onclick = () => go({ tab: "ok" });
addEventListener("go-ppe", () => go({ tab: "ppe" }));

/* ── 시작 ── */
history.replaceState(fromUrl(), "");
apply(fromUrl());
load().then(() => apply(history.state?.sheet ? fromUrl() : (history.state || fromUrl()))).catch(e => { $("#loading").innerHTML = "자료를 불러오지 못했습니다: " + esc(e.message); });
