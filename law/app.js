// 법령·기준 찾기 — AI 없이, 이 화면 안에서 조문·원청 기준을 찾는다
// 법령: laws.json (국가법령정보센터 공개 법령, legalize-kr 정리본에서 조문 단위로 추출)
// SKEP 기준: Supabase kb_bp 표 (원청 내부자료 — 사이트 비밀번호 통과자만 읽기, 공개 저장소에 올리지 않음)
import { sb, esc, toast } from "../lib/db.js";
const $ = s => document.querySelector(s);

const SHORT = { 기준규칙: "안전보건규칙", 법: "산안법", 령: "산안법 시행령", 칙: "산안법 시행규칙", 중처법: "중대재해처벌법", 중처령: "중처법 시행령", 전안법: "전기안전관리법", 전안령: "전기안전관리법 시행령", 전안칙: "전기안전관리법 시행규칙" };
const FILTERS = [["easy", "✅ 쉬운 설명"], ["all", "전체"], ["산안", "산안법·령·규칙"], ["기준규칙", "안전보건규칙"], ["중처", "중대재해처벌법"], ["전안", "전기안전관리법"]];
const inFilter = (k, f, a) => f === "easy" ? !!(a && EASY[ekey(a)]) : f === "all" || (f === "산안" ? ["법", "령", "칙"].includes(k) : f === "중처" ? k.startsWith("중처") : f === "전안" ? k.startsWith("전안") : k === f);

// 현장 말 → 법·기준에 쓰는 말
const SYN = {
  스카이: "고소작업대", 렌탈: "고소작업대", 시저: "고소작업대", 고소작업차: "고소작업대", 우마: "말비계", 아시바: "비계", 족장: "작업발판",
  안전벨트: "안전대", 하네스: "안전대", 그네식: "안전대", 카고: "이동식 크레인", 카고크레인: "이동식 크레인", 크레인: "양중기 크레인", 줄걸이: "와이어로프 달기구 슬링",
  분전반: "분전반 배전반 전기기계기구 충전부", 판넬: "분전반 배전반", 누전: "누전차단기 감전", 감전: "감전 충전부 전기", 엘오티오: "잠금장치 꼬리표 정전",
  loto: "잠금장치 꼬리표 정전작업", 활선: "활선작업 충전전로", 정전: "정전전로 정전작업", 접지: "접지 감전", 가설전기: "임시 전기 배선 이동전선", 임시전기: "임시 배선 이동전선",
  전선: "배선 이동전선 피복", 릴선: "이동전선 배선", 용접: "용접 화재감시자 불티 화재위험작업", 화기: "화재위험작업 화재감시자 불티", 질식: "밀폐공간 산소결핍",
  맨홀: "밀폐공간", 폭염: "폭염 온열 고열 휴식", 더위: "폭염 온열 고열", 열사병: "온열질환 고열", 한파: "한랭 동절기", 추위: "한랭",
  개구부: "개구부 덮개 안전난간", 낙하: "낙하물 비래", 비래: "낙하물", 떨어짐: "추락", 넘어짐: "전도", 끼임: "협착 끼임", 부딪힘: "충돌",
  tbm: "작업 전 안전점검회의 위험성평가", 위험성평가: "위험성평가", msds: "물질안전보건자료", 특별교육: "특별교육", 신규교육: "채용 시 교육", 정기교육: "정기교육",
  그라인더: "연삭기 숫돌", 핸드그라인더: "연삭기", 절단기: "절단 둥근톱", 전동공구: "전기기계기구 접지 누전차단기", 사다리: "사다리 이동식 사다리",
  비계: "비계 작업발판", 이동식비계: "이동식비계", 말비계: "말비계", 지게차: "지게차", 굴착기: "굴착기 차량계 건설기계", 백호: "굴착기 차량계 건설기계",
  추락: "추락 작업발판 안전난간 안전대", 보호구: "보호구 안전모 안전화", 안전관리비: "산업안전보건관리비", 작업허가: "작업허가 PTW", ptw: "작업허가",
};
// 주제 바로가기: [이름, 검색어, 핵심 조문 [법, 제목에 들어간 말]]
const TOPICS = [
  ["사다리", "이동식 사다리 사다리식 통로", [["기준규칙", "사다리식 통로"], ["기준규칙", "추락의 방지"]]],
  ["고소작업대", "고소작업대", [["기준규칙", "고소작업대"]]],
  ["개구부·난간", "개구부 안전난간", [["기준규칙", "개구부"], ["기준규칙", "안전난간"]]],
  ["비계·작업발판", "비계 작업발판", [["기준규칙", "작업발판의 구조"], ["기준규칙", "말비계"], ["기준규칙", "이동식비계"]]],
  ["감전·충전부", "감전 충전부 방호", [["기준규칙", "전기 기계ㆍ기구 등의 충전부 방호"], ["기준규칙", "누전차단기"]]],
  ["정전·LOTO", "정전전로 잠금장치 꼬리표", [["기준규칙", "정전전로에서의 전기작업"]]],
  ["활선·근접", "충전전로 접근한계거리", [["기준규칙", "충전전로에서의 전기작업"], ["기준규칙", "충전전로 인근"]]],
  ["임시 배선", "이동전선 임시 배선 피복", [["기준규칙", "배선 등의 절연피복"], ["기준규칙", "습윤한 장소의 이동전선"]]],
  ["양중·줄걸이", "양중기 와이어로프 달기구", [["기준규칙", "와이어로프 등 달기구의 안전계수"]]],
  ["밀폐공간", "밀폐공간 산소결핍 작업", [["기준규칙", "밀폐공간 작업 프로그램"]]],
  ["화기·용접", "화재위험작업 화재감시자 용접", [["기준규칙", "화재감시자"]]],
  ["폭염·한랭", "폭염 온열 고열 한랭 휴식", [["기준규칙", "온도ㆍ습도 조절"], ["기준규칙", "고열ㆍ폭염장해 예방"], ["기준규칙", "한랭장해 예방"]]],
  ["작업계획서", "작업계획서 사전조사", [["기준규칙", "사전조사 및 작업계획서"]]],
  ["안전교육", "안전보건교육 특별교육 채용 시", []],
  ["관리감독자", "관리감독자 유해 위험 방지", [["기준규칙", "관리감독자의 유해ㆍ위험 방지"]]],
  ["중대재해", "중대산업재해 안전보건관리체계", [["중처령", "안전보건관리체계의 구축"]]],
];

/* ── 검색 엔진: 한글 2글자 단위 BM25 ── */
function toks(s) {
  const out = [];
  for (const w of String(s).toLowerCase().match(/[가-힣]+|[a-z0-9]+/g) || []) {
    if (/^[가-힣]+$/.test(w)) { if (w.length === 1) out.push(w); else for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2)); }
    else if (w.length > 1) out.push(w);
  }
  return out;
}
function makeIndex(docs, textOf) {
  const post = new Map(); let tot = 0;
  const lens = docs.map((d, i) => {
    const tf = new Map(); const tk = textOf(d); tot += tk.length;
    tk.forEach(x => tf.set(x, (tf.get(x) || 0) + 1));
    tf.forEach((n, x) => { let p = post.get(x); if (!p) post.set(x, p = []); p.push([i, n]); });
    return tk.length;
  });
  return { post, lens, avg: tot / Math.max(1, docs.length), N: docs.length };
}
function bm25(ix, wq) { // wq: Map(token → weight)
  const sc = new Map();
  wq.forEach((w, x) => {
    const p = ix.post.get(x); if (!p) return;
    const idf = Math.log(1 + (ix.N - p.length + .5) / (p.length + .5));
    for (const [i, n] of p) { const L = ix.lens[i]; sc.set(i, (sc.get(i) || 0) + w * idf * n * 2.2 / (n + 1.2 * (.25 + .75 * L / ix.avg))); }
  });
  return sc;
}
function expand(q) {
  const words = q.toLowerCase().split(/[\s,·/]+/).filter(Boolean), extra = [];
  words.forEach(w => { const k = w.replace(/[은는이가을를의에서도]$/, ""); if (SYN[k]) extra.push(SYN[k]); else if (SYN[w]) extra.push(SYN[w]); });
  const wq = new Map();
  toks(q).forEach(x => wq.set(x, 1));
  toks(extra.join(" ")).forEach(x => { if (!wq.has(x)) wq.set(x, .6); });
  const marks = [...new Set([...words, ...extra.join(" ").split(/\s+/)].filter(w => w.length >= 2))];
  return { wq, marks };
}

/* ── 데이터 ── */
let EASY = {}, BEASY = {}, BEL = []; const bkey = b => `${b.d}|${b.p}`;
let EASY0; const ekey = a => `${a.l}|${a.n}|${a.s}`;
let L = null, A = [], AIX = null, BP = [], BIX = null, filter = "all", view = "law";
const lawName = k => L.laws.find(x => x.k === k)?.n || k;
const artNo = a => a.bx || `제${a.n}조${a.s ? "의" + a.s : ""}`;
const artUrl = a => a.u || `https://www.law.go.kr/법령/${encodeURIComponent(lawName(a.l).replace(/\s+/g, ""))}/${encodeURIComponent(artNo(a))}`;

async function load() {
  const [lj, bp, ez, be] = await Promise.all([
    fetch("laws.json").then(r => r.ok ? r.json() : Promise.reject(new Error("법령 " + r.status))),
    sb.from("kb_bp").select("id,d,p,t").order("id").limit(5000).then(r => r.error ? [] : r.data).catch(() => []),
    fetch("easy.json").then(r => r.ok ? r.json() : {}).catch(() => ({})),
    sb.from("kb_bp_easy").select("d,p,title,one,items,ord").order("ord").then(r => r.error ? [] : r.data).catch(() => []),
  ]);
  BEL = be; be.forEach(e => { BEASY[`${e.d}|${e.p}`] = e; });
  L = lj; A = lj.a; BP = bp; EASY = ez;
  AIX = makeIndex(A, a => { const h = toks(a.h), e = EASY[ekey(a)]; return [...h, ...h, ...h, ...toks(a.t), ...toks(a.c), ...(e ? toks(e.one + " " + e.do.join(" ")) : [])]; });
  BIX = makeIndex(BP, b => { const e = BEASY[bkey(b)], et = e ? toks(e.title + " " + e.one + " " + e.items.join(" ")) : []; return [...toks(b.d), ...toks(b.t), ...et, ...et]; });
  const eff = L.laws.filter(x => ["기준규칙", "법", "령", "칙"].includes(x.k)).map(x => `${SHORT[x.k]} ${x.eff}`).join(" · ");
  $("#info").innerHTML = `법령 ${L.laws.length}종 ${A.length.toLocaleString()}개 조문·별표 · SKEP 기준 ${BP.length ? `${new Set(BP.map(b => b.d)).size}종 ${BP.length}쪽` : "<b style='color:var(--danger)'>불러오지 못함 (다시 로그인해 보세요)</b>"}<br>시행일: ${esc(eff)} — 시행일이 앞으로인 개정 조문이 섞여 있을 수 있으니 중요한 판단은 '원문' 단추로 확인하세요.`;
}

/* ── 화면 ── */
FILTERS.forEach(([k, n]) => { const b = document.createElement("button"); b.textContent = n; b.dataset.f = k; b.setAttribute("aria-pressed", k === filter); b.onclick = () => { filter = k; document.querySelectorAll("#filters button").forEach(x => x.setAttribute("aria-pressed", x.dataset.f === k)); run(); }; $("#filters").append(b); });
{ const b = document.createElement("button"); b.className = "must"; b.textContent = "👷 근로자 필수 조문"; b.onclick = () => { showMust(); setView("law"); }; $("#topics").append(b); }
{ const b = document.createElement("button"); b.className = "must bpm"; b.textContent = "🏗 원청(SKEP) 필수 기준"; b.onclick = () => showBpMust(); $("#topics").append(b); }
TOPICS.forEach(([n, q, pins]) => { const b = document.createElement("button"); b.textContent = n; b.onclick = () => { $("#q").value = q; run(pins); }; $("#topics").append(b); });
{ const big = (() => { try { return localStorage.getItem("law.big") === "1"; } catch { return false; } })(); document.body.classList.toggle("big", big);
  const b = $("#b-big"); b.setAttribute("aria-pressed", big);
  b.onclick = () => { const on = !document.body.classList.contains("big"); document.body.classList.toggle("big", on); b.setAttribute("aria-pressed", on); try { localStorage.setItem("law.big", on ? "1" : "0"); } catch {} }; }
document.querySelectorAll("#mtabs button").forEach(b => b.onclick = () => setView(b.dataset.c));
function setView(c) { view = c; document.querySelectorAll("#mtabs button").forEach(x => x.setAttribute("aria-pressed", x.dataset.c === c)); $("#c-law").classList.toggle("off", c !== "law"); $("#c-bp").classList.toggle("off", c !== "bp"); }
setView("law");

function hl(text, marks) {
  let h = esc(text);
  marks.slice().sort((a, b) => b.length - a.length).forEach(w => { const e = esc(w); if (e.length >= 2) h = h.split(e).join(`\u0001${e}\u0002`); });
  return h.replace(/\u0001/g, "<mark>").replace(/\u0002/g, "</mark>");
}
function snip(t, marks, n = 200) {
  const s = t.replace(/\s+/g, " ");
  let at = -1; for (const w of marks) { const i = s.indexOf(w); if (i >= 0 && (at < 0 || i < at)) at = i; }
  const st = Math.max(0, at - 50);
  return (st ? "…" : "") + s.slice(st, st + n) + (s.length > st + n ? "…" : "");
}
// 조문 안의 "제N조" → 같은 법(또는 '법 '·'영 ' 앞말이 있으면 그 법) 조문 열기
function xref(h, a) {
  const base = a.l.startsWith("중처") ? ["중처법", "중처령"] : a.l.startsWith("전안") ? ["전안법", "전안령"] : ["법", "령"];
  return h.replace(/(법\s|영\s|규칙\s)?제(\d+)조(의(\d+))?/g, (m, pre, n, _, s) => {
    const k = pre?.startsWith("법") ? base[0] : pre?.startsWith("영") ? base[1] : a.l;
    return `<a class="xref" data-l="${k}" data-n="${n}" data-s="${s || 0}">${m}</a>`;
  });
}

let state = { law: [], bp: [], marks: [], shownL: 15, shownB: 12, pins: [] };
function lawCard(a, marks, pin) {
  const d = document.createElement("div"); d.className = "it" + (pin ? " pin" : "");
  d.innerHTML = `<div class="t"><span class="law L-${a.l}">${esc(SHORT[a.l])}</span><b class="no">${esc(artNo(a))}</b><span>${hl(a.h, marks)}</span>${pin ? `<span class="tag">핵심</span>` : ""}</div>
    <div class="path">${esc(a.c)}</div>
    ${easyBox(a, marks)}
    ${EASY[ekey(a)] ? "" : a.t ? `<div class="sn">${hl(snip(a.t, marks), marks)}</div>` : `<div class="sn muted">별표·서식은 원문 파일(PDF)로 확인합니다.</div>`}
    <div class="acts">${a.t ? `<button data-x="open">${EASY[ekey(a)] ? "법 원문 보기" : "전문 보기"}</button>` : ""}<a href="${esc(artUrl(a))}" target="_blank" rel="noopener">원문${a.u ? " PDF" : " (법령정보센터)"}</a>${a.t ? `<button data-x="copy">${EASY[ekey(a)] ? "설명+조문 복사" : "조문 복사"}</button>` : ""}${BP.length ? `<button data-x="bp">SKEP 기준에서 찾기</button>` : ""}</div>`;
  d.querySelector(".t").onclick = () => toggle(d, a, marks);
  d.querySelectorAll("[data-x]").forEach(b => b.onclick = e => {
    e.stopPropagation();
    if (b.dataset.x === "open") toggle(d, a, marks);
    if (b.dataset.x === "copy") { const e = EASY[ekey(a)]; copy(`${lawName(a.l)} ${artNo(a)}(${a.h})\n` + (e ? `▶ ${e.one}\n${e.do.map(x => "- " + x).join("\n")}\n\n[원문]\n` : "") + a.t); }
    if (b.dataset.x === "bp") { searchBP(`${a.h} ${$("#q").value}`); setView("bp"); $("#c-bp").scrollIntoView({ behavior: "smooth" }); }
  });
  return d;
}
function toggle(d, a, marks) {
  const f = d.querySelector(".full"); if (f) { f.remove(); return; }
  if (!a.t) return;
  const x = document.createElement("div"); x.className = "full"; x.innerHTML = fmtLaw(a.t, marks, a); d.append(x);
}
// 숫자 기준 강조 (2미터 이상, 30밀리암페어 이하 …)
const UNIT = "(?:밀리암페어|센티미터|밀리미터|킬로그램|킬로볼트|볼트암페어|미터|볼트|암페어|퍼센트|도|초|분|시간|명|개월|년|(?:mA|kV|kg|cm|m|V|A)(?![A-Za-z])|%)";
const NUM_RE = new RegExp(`(\\d+(?:[.,]\\d+)?(?:천)?\\s*${UNIT}(?:\\s*(?:이상|이하|이내|초과|미만|마다))?)`, "g");
const bnum = h => h.replace(NUM_RE, '<b class="num">$1</b>');
function easyBox(a, marks) {
  const e = EASY[ekey(a)]; if (!e) return "";
  return `<div class="easy"><div class="one">💡 ${bnum(hl(e.one, marks))}</div><ul>${e.do.map(x => `<li>${bnum(hl(x, marks))}</li>`).join("")}</ul><div class="enote">쉬운 설명은 이해를 돕기 위한 요약입니다. 정확한 기준은 법 원문을 따릅니다.</div></div>`;
}
// 조문 원문을 항(①)·호(1.)·목(가.)으로 나눠 읽기 쉽게
function fmtLaw(t, marks, a) {
  return t.split("\n").filter(x => x.trim()).map(line => {
    const raw = line.replace(/\s+$/, ""), ind = raw.match(/^\s*/)[0].length, body = raw.trim();
    let h = xref(bnum(hl(body, marks)), a).replace(/&lt;(개정|신설|전문개정|본조신설|제목개정|삭제)[^&]*?&gt;/g, m => `<span class="rev">${m}</span>`);
    const cls = /^[①-⑳]/.test(body) ? "hang" : /^\d+(의\d+)?\./.test(body) ? "ho" : /^[가-하]\./.test(body) ? "mok" : ind >= 4 ? "mok" : ind ? "ho" : "hang";
    if (cls === "hang") h = h.replace(/^([①-⑳])/, '<span class="hn">$1</span>');
    if (/^[│┌└├┬┼┴─]/.test(body)) return `<div class="tbl">${esc(body)}</div>`;
    return `<div class="${cls}">${h}</div>`;
  }).join("");
}
function bpCard(b, marks) {
  const d = document.createElement("div"); d.className = "it"; const e = BEASY[bkey(b)];
  d.innerHTML = `<div class="t"><span class="law bp">SKEP</span><b>${e ? hl(e.title, marks) : esc(b.d)}</b><span class="muted">${e ? esc(b.d) + " · " : ""}${b.p}쪽</span></div>
    ${e ? `<div class="easy bpe"><div class="one">💡 ${bnum(hl(e.one, marks))}</div><ul>${e.items.map(x => `<li>${bnum(hl(x, marks))}</li>`).join("")}</ul><div class="enote">원청 기준을 근로자용으로 쉽게 정리한 것입니다. 정확한 기준은 원문 쪽을 확인하세요.</div></div>` : `<div class="sn">${hl(snip(b.t, marks, 240), marks)}</div>`}
    <div class="acts"><button data-x="open">${e ? "원문 쪽 보기" : "이 쪽 전체 보기"}</button><button data-x="copy">${e ? "설명 복사" : "복사"}</button></div>`;
  const tg = () => { const f = d.querySelector(".full"); if (f) return f.remove(); const x = document.createElement("div"); x.className = "full"; x.innerHTML = hl(b.t, marks) + (/[a-z]{3,}\s[a-z]{3,}/i.test(b.t) && b.t.length < 900 ? `<div class="warnline">스캔본이라 글자가 일부 깨졌을 수 있습니다. 원본 문서 ${esc(b.d)} ${b.p}쪽을 확인하세요.</div>` : ""); d.append(x); };
  d.querySelector(".t").onclick = tg;
  d.querySelector("[data-x=open]").onclick = tg;
  d.querySelector("[data-x=copy]").onclick = () => copy(e ? `[SKEP ${e.title}]\n▶ ${e.one}\n${e.items.map(x => "- " + x).join("\n")}\n(${b.d} ${b.p}쪽)` : `[${b.d} ${b.p}쪽]\n${b.t}`);
  return d;
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast("복사했습니다"); }
  catch { const ta = document.createElement("textarea"); ta.value = t; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); toast("복사했습니다"); }
}

function renderLaw() {
  const box = $("#r-law"); box.innerHTML = "";
  const pins = state.pins, pinSet = new Set(pins);
  pins.forEach(i => box.append(lawCard(A[i], state.marks, true)));
  const rest = state.law.filter(i => !pinSet.has(i));
  rest.slice(0, state.shownL).forEach(i => box.append(lawCard(A[i], state.marks)));
  if (!pins.length && !rest.length) box.innerHTML = `<p class="muted">맞는 조문이 없습니다. 다른 낱말로 찾아보세요.</p>`;
  if (rest.length > state.shownL) { const b = document.createElement("button"); b.className = "btn more"; b.textContent = `더 보기 (${rest.length - state.shownL}건 남음)`; b.onclick = () => { state.shownL += 15; renderLaw(); }; box.append(b); }
  const n = pins.length + rest.length; $("#h-law").textContent = n ? `${n}건` : ""; $("#n-law").textContent = n ? `(${n})` : "";
}
function renderBP() {
  const box = $("#r-bp"); box.innerHTML = "";
  if (!BP.length) { box.innerHTML = `<p class="muted">SKEP 기준을 불러오지 못했습니다. 로그아웃 후 다시 로그인해 보세요.</p>`; return; }
  state.bp.slice(0, state.shownB).forEach(i => box.append(bpCard(BP[i], state.bpMarks || state.marks)));
  if (!state.bp.length) box.innerHTML = `<p class="muted">원청 기준 문서에서 찾지 못했습니다.</p>`;
  if (state.bp.length > state.shownB) { const b = document.createElement("button"); b.className = "btn more"; b.textContent = `더 보기 (${state.bp.length - state.shownB}건 남음)`; b.onclick = () => { state.shownB += 12; renderBP(); }; box.append(b); }
  $("#h-bp").textContent = state.bp.length ? `${state.bp.length}건` : ""; $("#n-bp").textContent = state.bp.length ? `(${state.bp.length})` : "";
}
function rank(sc, min = .15) { const a = [...sc].sort((x, y) => y[1] - x[1]); const top = a[0]?.[1] || 0; return a.filter(([, s]) => s >= top * min).slice(0, 80).map(([i]) => i); }
function searchBP(q) {
  const { wq, marks } = expand(q); state.bp = rank(bm25(BIX, wq), .25);
  { const top = state.bp.slice(0, 12), ez = [], seen = new Set(); top.forEach(i => { const k = bkey(BP[i]); if (BEASY[k] && !seen.has(k)) { seen.add(k); ez.push(i); } }); state.bp = [...ez, ...state.bp.filter(i => !ez.includes(i) && !(seen.has(bkey(BP[i]))))]; }
  state.bpMarks = marks; state.shownB = 12; renderBP();
}

// "42조", "기준규칙 제42조의2", "시행령 13조" 처럼 조문 번호로 찾기
const REF = /(안전보건규칙|기준규칙|규칙|시행규칙|시행령|중처법|중대재해|전기안전관리법|전안법|산안법|법)?\s*제?\s*(\d{1,3})\s*조(?:\s*의\s*(\d+))?/;
const REFKEY = { 안전보건규칙: "기준규칙", 기준규칙: "기준규칙", 규칙: "기준규칙", 시행규칙: "칙", 시행령: "령", 중처법: "중처법", 중대재해: "중처법", 전기안전관리법: "전안법", 전안법: "전안법", 산안법: "법", 법: "법" };

function showBpMust(go = true) {
  if (!L) return;
  const seen = new Set(); state.bp = [];
  BEL.forEach(e => { const i = BP.findIndex(b => b.d === e.d && b.p === e.p); if (i >= 0 && !seen.has(bkey(BP[i]))) { seen.add(bkey(BP[i])); state.bp.push(i); } });
  state.bpMarks = []; state.shownB = 100; renderBP();
  $("#h-bp").textContent = state.bp.length ? `원청 필수 ${state.bp.length}개` : "";
  if (go) { setView("bp"); $("#c-bp").scrollIntoView({ behavior: "smooth" }); }
}
function showMust() {
  if (!L) return;
  $("#q").value = ""; state.marks = []; state.pins = []; state.shownL = 100;
  const order = Object.keys(EASY).filter(k => k !== "_");
  state.law = order.map(k => A.findIndex(a => !a.bx && ekey(a) === k)).filter(i => i >= 0);
  renderLaw(); showBpMust(false);
  $("#h-law").textContent = `현장 필수 ${state.law.length}개`;
}
function run(pinDefs) {
  if (!L) return;
  const q = $("#q").value.trim();
  try { history.replaceState(null, "", q ? "#q=" + encodeURIComponent(q) : location.pathname); } catch {}
  if (!q) return;
  const { wq, marks } = expand(q); state.marks = marks; state.shownL = 15; state.pins = [];
  const m = q.match(REF);
  if (m) {
    const k = m[1] ? REFKEY[m[1]] : null, n = +m[2], s = +(m[3] || 0);
    let hits = A.map((a, i) => [a, i]).filter(([a]) => !a.bx && a.n === n && a.s === s && (k ? a.l === k : inFilter(a.l, filter === "easy" ? "all" : filter, a)));
    hits.sort((x, y) => Object.keys(SHORT).indexOf(x[0].l) - Object.keys(SHORT).indexOf(y[0].l));
    state.pins = hits.map(([, i]) => i);
  }
  if (pinDefs?.length) pinDefs.forEach(([k, w]) => { const i = A.findIndex(a => a.l === k && a.h.includes(w)); if (i >= 0 && !state.pins.includes(i)) state.pins.push(i); });
  const rest = m && q.replace(REF, "").trim().length < 2 ? new Map() : bm25(AIX, wq);
  state.law = rank(rest).filter(i => inFilter(A[i].l, filter, A[i]));
  { const top = state.law.slice(0, 15), ez = top.filter(i => EASY[ekey(A[i])]); state.law = [...ez, ...state.law.filter(i => !ez.includes(i))]; }
  renderLaw();
  const qb = m ? (state.pins.map(i => A[i].h).join(" ") + " " + q.replace(REF, "")) : q;
  searchBP(qb);
  if (state.pins.length) setTimeout(() => { const f = $("#r-law .it.pin"); if (f && !f.querySelector(".full") && !EASY[ekey(A[state.pins[0]])]) toggle(f, A[state.pins[0]], marks); }, 0);
}
$("#b-go").onclick = () => run();
$("#q").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) run(); });
document.addEventListener("click", e => {
  const x = e.target.closest("a.xref"); if (!x) return;
  e.preventDefault();
  const i = A.findIndex(a => !a.bx && a.l === x.dataset.l && a.n === +x.dataset.n && a.s === +x.dataset.s);
  if (i < 0) { toast("해당 조문을 찾지 못했습니다"); return; }
  const card = lawCard(A[i], state.marks, true); toggle(card, A[i], state.marks);
  x.closest(".it").after(card); card.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

load().then(() => {
  const h = decodeURIComponent((location.hash.match(/q=([^&]+)/) || [])[1] || "");
  if (h) { $("#q").value = h; run(); } else showMust();
  $("#q").focus();
}).catch(e => { $("#info").textContent = "자료를 불러오지 못했습니다: " + e.message; });
