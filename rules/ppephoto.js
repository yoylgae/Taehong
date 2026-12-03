// 개인 보호구 착용 확인 사진대지 — 근로자가 휴대폰으로 사진 4장 + 자필 서명 제출 (S-on 에서 원본 양식으로 출력)
export const SLOTS = [
  { k: "mask", n: "①", t: "방진마스크", req: true, tip: "마스크를 쓴 얼굴이 정면으로 보이게 (상반신)" },
  { k: "ear", n: "②", t: "귀마개", req: true, tip: "귀마개를 낀 귀와 얼굴이 함께 보이게 (옆모습도 좋아요)" },
  { k: "goggle", n: "③", t: "보안경", req: true, tip: "보안경을 쓴 얼굴이 정면으로 보이게 (상반신)" },
  { k: "glove", n: "④", t: "협착·진동 방지 장갑", req: false, tip: "장갑을 낀 손과 얼굴이 함께 보이게" },
];

// 사진 줄이기: 긴 변 1280px, JPG
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const s = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    for (const q of [0.8, 0.68, 0.55]) { const d = c.toDataURL("image/jpeg", q); if (d.length < 850000) return d; }
    return c.toDataURL("image/jpeg", 0.45);
  } finally { URL.revokeObjectURL(url); }
}

export function mountPpePhoto(box, api) {
  const { esc, toast, sb } = api;
  const STEPS = ["인적사항", "보호구 착용 사진", "서명·제출"];
  const NEW = () => ({ company: "(주)신보", photos: {} });
  let step = 0, d = NEW(), signData = "";
  const v = k => d[k] ?? "";
  const field = (k, label, attrs = "") => `<label class="nf"><span>${label}</span><input data-k="${k}" value="${esc(v(k))}" ${attrs}></label>`;

  function view() {
    const head = `<div class="nh-top pp-top"><button class="nh-x" data-x="exit">✕</button><div><b>🦺 보호구 착용 확인 사진대지</b><small>${step < 3 ? `${step + 1}/3 · ${STEPS[step]}` : "제출 완료"}</small></div></div><div class="nh-bar"><i style="width:${Math.min(1, (step + 1) / 3) * 100}%"></i></div>`;
    let body = "";
    if (step === 0) body = `<div class="nh-note"><b>현장 신규 투입 근로자 전원</b>이 <b>최초 투입일로부터 1주일 이내</b>에 내야 합니다.<br>기한 안에 안 내면 <b>작업 투입이 제한</b>될 수 있습니다.</div>
      ${field("company", "협력사(Biz P.)", 'placeholder="(주)신보"')}${field("name", "근로자 성명", 'autocomplete="name"')}${field("job", "공종 · 직종", 'placeholder="예: 전기 · 전기공"')}
      <div class="pp-how"><b>📸 찍는 요령</b><ul class="nh-ul"><li>보호구를 <b>실제로 착용한 상태</b>로 찍습니다</li><li><b>본인 얼굴이 알아볼 수 있게</b> 찍습니다</li><li>마스크·귀마개·보안경은 <b>상반신 위주</b>로, 보호구가 잘 보이게</li><li>혼자 찍기 어려우면 동료에게 부탁하세요</li></ul></div>`;
    if (step === 1) body = SLOTS.map(s => {
      const off = s.k === "glove" && d.glove_na !== false;
      const ph = d.photos[s.k];
      return `<div class="pp-slot nf${off ? " off" : ""}" data-slot="${s.k}"><span class="pp-h"><b>${s.n} ${s.t}</b><em class="${s.req ? "req" : "opt"}">${s.req ? "필수" : "해당 시"}</em></span>
        ${s.k === "glove" ? `<div class="pp-q">협착·진동 위험 작업(진동공구, 중량물 등)을 하나요?<div class="rg"><button type="button" class="chip${d.glove_na === true ? " on" : ""}" data-g="na">아니오 (해당 없음)</button><button type="button" class="chip${d.glove_na === false ? " on" : ""}" data-g="yes">예</button></div></div>` : ""}
        ${off ? "" : `<p class="pp-tip">${s.tip}</p>
        <div class="pp-img">${ph ? `<img src="${ph}" alt="${s.t} 사진">` : `<span>아직 사진이 없습니다</span>`}</div>
        <div class="pp-btns"><label class="btn2 pri">📷 ${ph ? "다시 찍기" : "사진 찍기"}<input type="file" accept="image/*" capture="user" data-p="${s.k}" hidden></label><label class="btn2">🖼 앨범<input type="file" accept="image/*" data-p="${s.k}" hidden></label></div>`}</div>`;
    }).join("");
    if (step === 2) body = `<div class="pp-sum">${SLOTS.filter(s => d.photos[s.k] && !(s.k === "glove" && d.glove_na)).map(s => `<figure><img src="${d.photos[s.k]}" alt=""><figcaption>${s.n} ${s.t}</figcaption></figure>`).join("")}</div>
      <div class="nh-note">상기 근로자는 지급받은 개인 보호구를 정상 착용하였음을 확인합니다.<br><b>${esc(v("company"))} · ${esc(v("job"))} · ${esc(v("name"))}</b></div>
      <h4>근로자 본인 자필 서명</h4><div class="nh-pad"><canvas id="pp-pad"></canvas><span id="pp-ph">여기에 손가락으로 서명하세요</span></div><button type="button" class="nh-clr" data-x="clr">서명 지우기</button>`;
    if (step === 3) body = `<div class="nh-done"><div class="big">✅</div><h3>제출했습니다</h3><p>${esc(v("name"))}님, 수고하셨습니다.<br>안전관리자가 확인 후 원청에 제출합니다.</p><button class="ph-run" data-x="exit">처음 화면으로</button></div>`;
    if (step < 3) body = `<p class="nh-req">모든 항목을 빠짐없이 작성해야 다음으로 넘어갑니다.</p>` + body;
    const foot = step === 3 ? "" : `<div class="nh-foot">${step ? `<button class="btn2" data-x="prev">← 이전</button>` : `<span></span>`}<button class="btn2 pri" data-x="next">${step === 2 ? "제출하기" : "다음 →"}</button></div>`;
    box.innerHTML = head + `<div class="nh-body">${body}</div>` + foot;
    bind(); if (step === 2) setupPad();
  }
  const keep = f => { const y = window.scrollY; f(); window.scrollTo(0, y); };
  function bind() {
    box.querySelectorAll("[data-k]").forEach(i => i.oninput = () => { d[i.dataset.k] = i.value; i.closest(".miss")?.classList.remove("miss"); });
    box.querySelectorAll("[data-x]").forEach(b => b.onclick = () => act(b.dataset.x));
    box.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { d.glove_na = b.dataset.g === "na"; keep(view); });
    box.querySelectorAll("[data-p]").forEach(i => i.onchange = async () => {
      const f = i.files[0]; if (!f) return;
      try { toast("사진 정리 중…", 1200); d.photos[i.dataset.p] = await shrink(f); keep(view); } catch { toast("사진을 읽지 못했습니다. 다시 찍어 주세요"); }
    });
  }
  // 서명판
  let pad, g, inked = false, drawing = false, last;
  function setupPad() {
    pad = box.querySelector("#pp-pad"); g = pad.getContext("2d");
    const r = pad.getBoundingClientRect(), k = devicePixelRatio || 1; pad.width = r.width * k; pad.height = r.height * k;
    g.scale(k, k); g.lineWidth = 2.6; g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#111"; inked = false;
    if (signData) { const im = new Image(); im.onload = () => { g.drawImage(im, 10, 10, Math.min(r.width - 20, im.width), Math.min(r.height - 20, im.height)); inked = true; box.querySelector("#pp-ph").hidden = true; }; im.src = signData; }
    const pos = e => { const b = pad.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e); g.beginPath(); g.arc(last[0], last[1], 1.3, 0, 7); g.fillStyle = "#111"; g.fill(); inked = true; box.querySelector("#pp-ph").hidden = true; };
    pad.onpointermove = e => { if (!drawing) return; e.preventDefault(); const p = pos(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
    pad.onpointerup = pad.onpointercancel = () => { drawing = false; };
  }
  function trimSign() {
    const W = pad.width, H = pad.height, px = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return ""; x0 = Math.max(0, x0 - 6); y0 = Math.max(0, y0 - 6); x1 = Math.min(W, x1 + 6); y1 = Math.min(H, y1 + 6);
    const w = x1 - x0, h = y1 - y0, s = Math.min(1, 420 / w, 170 / h), c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(pad, x0, y0, w, h, 0, 0, c.width, c.height); return c.toDataURL("image/png");
  }
  function miss(sel, msg) { const n = box.querySelector(sel); n?.classList.add("miss"); n?.scrollIntoView({ block: "center", behavior: "smooth" }); toast(msg); return false; }
  function check() {
    box.querySelectorAll(".miss").forEach(n => n.classList.remove("miss"));
    if (step === 0) {
      for (const [k, l] of [["company", "협력사"], ["name", "근로자 성명"], ["job", "공종 · 직종"]]) if (!String(v(k)).trim()) { box.querySelector(`[data-k=${k}]`).focus(); return miss(`.nf:has([data-k=${k}])`, `'${l}'을(를) 입력해 주세요`); }
    }
    if (step === 1) {
      for (const s of SLOTS) {
        if (s.k === "glove" && d.glove_na === undefined) return miss(`[data-slot=glove]`, "④ 장갑: 해당 작업을 하는지 골라 주세요");
        if (s.k === "glove" && d.glove_na) continue;
        if (!d.photos[s.k]) return miss(`[data-slot=${s.k}]`, `${s.n} ${s.t} 사진을 찍어 주세요`);
      }
    }
    return true;
  }
  async function act(x) {
    if (x === "exit") { if (step < 3 && (d.name || Object.keys(d.photos).length) && !confirm("작성을 그만둘까요? 입력한 내용은 지워집니다.")) return; d = NEW(); signData = ""; step = 0; api.exit(); return; }
    if (x === "clr") { signData = ""; setupPad(); box.querySelector("#pp-ph").hidden = false; return; }
    if (x === "prev") { if (step === 2 && inked) signData = trimSign(); step--; view(); window.scrollTo(0, 0); return; }
    if (x === "next") {
      if (step < 2) { if (!check()) return; step++; view(); window.scrollTo(0, 0); return; }
      const sign = inked ? trimSign() : ""; if (!sign) return toast("서명을 해 주세요");
      const photos = {}; for (const s of SLOTS) if (d.photos[s.k] && !(s.k === "glove" && d.glove_na)) photos[s.k] = d.photos[s.k];
      const b = box.querySelector("[data-x=next]"); b.disabled = true; b.textContent = "보내는 중…";
      const { error } = await sb.rpc("submit_ppe_photo", { p_name: d.name.trim(), p_company: d.company.trim(), p_job: d.job.trim(), p_photos: photos, p_glove_na: !!d.glove_na, p_sign: sign });
      if (error) { b.disabled = false; b.textContent = "제출하기"; return toast("제출 실패: " + error.message, 5000); }
      step = 3; d = { name: d.name, photos: {} }; signData = ""; view(); window.scrollTo(0, 0);
    }
  }
  return { show: () => { if (step === 3) { step = 0; d = NEW(); } view(); } };
}
