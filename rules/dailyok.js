// 일일 무재해 확인서 — 퇴근 전 근로자가 휴대폰으로 서명 (S-on 에서 날짜별 원본 양식으로 출력)
// 이름·소속·직종은 이 휴대폰에만 기억 → 다음 날부터는 서명만 하면 됨
const KEY = "dok.me";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const save = me => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch {} };
const W = ["일", "월", "화", "수", "목", "금", "토"];
const todayTxt = () => { const d = new Date(Date.now() + 9 * 3600e3); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${W[d.getUTCDay()]})`; };

export function mountDailyOk(box, api) {
  const { esc, toast, sb } = api;
  let me = load(), edit = !me, ok = true, rest = true, note = "", done = false;
  if (!me) me = { name: "", company: "(주)신보", job: "" };

  function view() {
    const head = `<div class="nh-top ok-top"><button class="nh-x" data-x="exit" aria-label="닫기">✕</button><div><b>✅ 퇴근 무재해 서명</b><small>${todayTxt()} · 일일 무재해 확인서</small></div></div>`;
    if (done) {
      box.innerHTML = head + `<div class="nh-body"><div class="nh-done"><div class="big">✅</div><h3>서명했습니다</h3><p>${esc(me.name)}님, 오늘도 수고하셨습니다.<br>${ok ? "안전하게 퇴근하세요." : "<b>현장 안전관리자에게 꼭 직접 알려 주세요.</b>"}</p><button class="ph-run" data-x="exit">처음 화면으로</button></div></div>`;
      return bind();
    }
    const who = edit ? `<div class="ok-me">
        <label class="nf"><span>성명</span><input data-k="name" value="${esc(me.name)}" autocomplete="name"></label>
        <label class="nf"><span>소속 (협력사)</span><input data-k="company" value="${esc(me.company)}" placeholder="(주)신보"></label>
        <label class="nf"><span>직종</span><input data-k="job" value="${esc(me.job)}" placeholder="예: 전기공"></label>
        <p class="ok-hint">이 휴대폰에 기억해 두고, 내일부터는 서명만 하면 됩니다.</p></div>`
      : `<div class="ok-who"><div><b>${esc(me.name)}</b><small>${esc(me.company)}${me.job ? " · " + esc(me.job) : ""}</small></div><button type="button" class="btn2" data-x="edit">바꾸기</button></div>`;
    const q = (k, title, yes, no, val) => `<div class="ok-q"><p>${title}</p><div class="rg"><button type="button" class="chip${val ? " on" : ""}" data-${k}="1">${yes}</button><button type="button" class="chip${!val ? " on bad" : ""}" data-${k}="0">${no}</button></div></div>`;
    box.innerHTML = head + `<div class="nh-body">${who}
      ${q("a", "1. 오늘 작업이 끝날 때까지 <b>다치거나 사고 난 일 없이</b> 작업을 마쳤나요?", "네, 없었어요", "있었어요", ok)}
      ${ok ? "" : `<div class="ok-bad"><b>⚠ 다친 사람이나 사고가 있었다면 지금 바로 현장 안전관리자에게 알려 주세요.</b><label class="nf"><span>무슨 일이 있었나요?</span><textarea data-k="note" rows="3" placeholder="예: 오후 3시 자재 옮기다 손가락 베임">${esc(note)}</textarea></label></div>`}
      ${q("b", "2. <b>휴게시간 2시간</b>(오전 15분 · 점심 1시간 30분 · 오후 15분)을 쉬었나요?", "네, 쉬었어요", "못 쉬었어요", rest)}
      <h4>본인 서명</h4><div class="nh-pad"><canvas id="ok-pad"></canvas><span id="ok-ph">여기에 손가락으로 서명하세요</span></div><button type="button" class="nh-clr" data-x="clr">서명 지우기</button>
      <p class="ok-hint">서명하면 일일 무재해 확인서의 <b>무재해 확인</b>·<b>휴게시간 확인</b> 칸에 들어갑니다. 급여 지급과는 무관합니다.</p>
    </div><div class="nh-foot"><span></span><button class="btn2 pri" data-x="send">서명 제출</button></div>`;
    bind(); setupPad();
  }
  function bind() {
    box.querySelectorAll("[data-x]").forEach(b => b.onclick = () => act(b.dataset.x));
    box.querySelectorAll("[data-k]").forEach(i => i.oninput = () => { if (i.dataset.k === "note") note = i.value; else me[i.dataset.k] = i.value; i.closest(".miss")?.classList.remove("miss"); });
    box.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { ok = b.dataset.a === "1"; keep(); });
    box.querySelectorAll("[data-b]").forEach(b => b.onclick = () => { rest = b.dataset.b === "1"; keep(); });
  }
  // 버튼 바꿀 때 서명 유지
  let signKeep = "";
  const keep = () => { signKeep = inked ? trimSign() : ""; const y = scrollY; view(); scrollTo(0, y); };
  let pad, g, inked = false, drawing = false, last;
  function setupPad() {
    pad = box.querySelector("#ok-pad"); g = pad.getContext("2d");
    const r = pad.getBoundingClientRect(), k = devicePixelRatio || 1; pad.width = r.width * k; pad.height = r.height * k;
    g.scale(k, k); g.lineWidth = 2.6; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#111"; inked = false;
    if (signKeep) { const im = new Image(); im.onload = () => { g.drawImage(im, 10, 10, Math.min(r.width - 20, im.width / k), Math.min(r.height - 20, im.height / k)); inked = true; box.querySelector("#ok-ph").hidden = true; }; im.src = signKeep; }
    const pos = e => { const b = pad.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e); g.beginPath(); g.arc(last[0], last[1], 1.3, 0, 7); g.fillStyle = "#111"; g.fill(); inked = true; box.querySelector("#ok-ph").hidden = true; };
    pad.onpointermove = e => { if (!drawing) return; e.preventDefault(); const p = pos(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
    pad.onpointerup = pad.onpointercancel = () => { drawing = false; };
  }
  function trimSign() {
    const Wd = pad.width, H = pad.height, px = g.getImageData(0, 0, Wd, H).data; let x0 = Wd, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < Wd; x += 2) if (px[(y * Wd + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return ""; x0 = Math.max(0, x0 - 6); y0 = Math.max(0, y0 - 6); x1 = Math.min(Wd, x1 + 6); y1 = Math.min(H, y1 + 6);
    const w = x1 - x0, h = y1 - y0, s = Math.min(1, 360 / w, 140 / h), c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(pad, x0, y0, w, h, 0, 0, c.width, c.height); return c.toDataURL("image/png");
  }
  const miss = (k, msg) => { if (!edit) { edit = true; keep(); } const i = box.querySelector(`[data-k=${k}]`); i?.closest(".nf")?.classList.add("miss"); i?.focus(); toast(msg); return false; };
  async function act(x) {
    if (x === "exit") { done = false; signKeep = ""; api.exit(); return; }
    if (x === "edit") { edit = true; keep(); return; }
    if (x === "clr") { signKeep = ""; setupPad(); box.querySelector("#ok-ph").hidden = false; return; }
    if (x === "send") {
      if (!String(me.name).trim()) return miss("name", "성명을 입력해 주세요");
      if (!String(me.company).trim()) return miss("company", "소속을 입력해 주세요");
      if (!ok && !note.trim()) { box.querySelector("[data-k=note]")?.focus(); return toast("무슨 일이 있었는지 적어 주세요"); }
      const sign = inked ? trimSign() : ""; if (!sign) return toast("서명을 해 주세요");
      const b = box.querySelector("[data-x=send]"); b.disabled = true; b.textContent = "보내는 중…";
      const { error } = await sb.rpc("submit_daily_ok", { p_name: me.name.trim(), p_company: me.company.trim(), p_job: (me.job || "").trim(), p_ok: ok, p_rest: rest, p_note: ok ? "" : note.trim(), p_sign: sign });
      if (error) { b.disabled = false; b.textContent = "서명 제출"; return toast("제출 실패: " + error.message, 5000); }
      save({ name: me.name.trim(), company: me.company.trim(), job: (me.job || "").trim() }); edit = false; done = true; signKeep = ""; view(); scrollTo(0, 0);
    }
  }
  return { show: () => { if (done) { done = false; ok = true; rest = true; note = ""; } view(); } };
}
