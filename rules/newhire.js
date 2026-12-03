// 🆕 신규채용자 — 안전준수서약서·건강문진표·근골격계 증상조사표 (원청 양식 '11. 신규채용자 안전보건교육')
// 공개 주소에서 작성·제출만 가능. 저장은 submit_newhire(현장 코드 확인) → 열람은 S-on(비밀번호)에서만
export const PLEDGE = [
  "나는 산업안전보건법 제6조(근로자의 의무) 및 제40조(근로자의 안전조치 및 보건조치 준수)를 지킨다.",
  "나는 산업안전보건법 제52조(근로자의 작업중지)에 따라 급박한 위험이 있는 경우 작업 중지하고 즉시 보고한다.",
  "나는 현장에서 지급한 보호구 수령을 확인하며 수령한 안전보호구를 필히 착용하여 사고를 예방한다.",
  "나는 안전조회(TBM) 및 교육 등 현장의 안전활동에 반드시 참석하겠다.",
  "나는 작업 중 재해가 발생하면 즉시 보고하고 즉각적인 응급조치로 재해상태의 최소화에 최선을 다한다.",
  "나는 작업 중 음주, 취식행위 및 근로자 상호간 인신모독, 폭력행위를 절대로 하지 않겠다.",
  "나는 모든 작업도구를 목적에 맞게 사용하며 위험기계 사전 승인 및 위험작업 시 관리자의 승인을 받는다.",
  "나는 현장 내 이동 시 지정된 통로로만 통행하며 위험 통제 구역에는 출입을 삼간다.",
  "나는 작업종료 10분 전 작업장 주위를 항상 깨끗하게 정리정돈을 실시한다.",
  "나는 당사 『사고발생시 제재기준 매뉴얼』에 수립된 주요 안전수칙 항목(① 추락 ② 감전 ③ 협착 ④ 질식 ⑤ 온열질환(관리자만 해당) ⑥ 충돌 ⑦ 낙하(맞음))을 준수한다.",
];
export const MSDS = { items: ["대상 화학물질의 명칭(또는 제품명)", "물리적 위험성 및 건강 유해성", "취급상의 주의사항", "적절한 보호구", "응급조치 요령 및 사고 시 대처 방법", "물질안전보건자료 및 경고표지를 이해하는 방법"], subs: "용접봉, 박리제, 가스류(산소·LPG 등), 유류(경유·등유·휘발유 등), 페인트, 락카, 방수제 등" };
export const PPE = ["안전모", "안전화", "안전대", "보안경", "분진마스크", "절연보호구"];
const CARDIO = ["당뇨병", "고지혈증", "고혈압", "심근경색", "심부전", "뇌졸중", "뇌경색", "협심증", "빈혈"];
const MSK = ["퇴행성관절염", "손목터널증후군", "추간판 탈출증(디스크)", "근막동통"];
const RESP = ["결핵", "비염", "기관지천식", "만성기관지염", "폐렴", "만성폐질환", "인후염", "난청", "진폐증"];
const HOBBY = ["컴퓨터 관련활동", "악기연주(피아노 등)", "축구/농구/족구/스키", "테니스/배드민턴/스쿼시"];
const DIAG = ["류머티스 관절염", "당뇨병", "루프스병", "통풍", "알코올중독"];
const PARTS = ["손/손가락/손목", "팔/팔꿈치", "어깨", "목", "허리", "다리/발"];

export function mountNewhire(box, api) {
  const { esc, el, btn, toast, sb, sharePad } = api;
  const NEW = () => ({ company: "(주)신보" });
  let step = 0, d = NEW(), signData = "";
  const STEPS = ["인적사항", "서약·MSDS", "개인정보 동의", "건강문진", "근골격계", "보호구·서명"];
  const v = k => d[k] ?? "";
  const field = (k, label, attrs = "", req = false) => `<label class="nf"><span>${label}</span><input data-k="${k}" value="${esc(v(k))}" ${attrs}></label>`;
  const sel = (k, label, opts, req) => `<label class="nf"><span>${label}</span><select data-k="${k}"><option value="">선택</option>${opts.map(o => `<option ${v(k) === o ? "selected" : ""}>${o}</option>`).join("")}</select></label>`;
  const radio = (k, label, opts) => `<div class="nf"><span>${label}</span><div class="rg">${opts.map(o => `<button type="button" class="chip${v(k) === o ? " on" : ""}" data-r="${k}" data-v="${esc(o)}">${o}</button>`).join("")}</div></div>`;
  const multi = (k, label, opts, none = "없음") => { const a = d[k] || []; return `<div class="nf"><span>${label}</span><div class="rg">${(none ? [none, ...opts] : opts).map(o => `<button type="button" class="chip${a.includes(o) ? " on" : ""}" data-m="${k}" data-v="${esc(o)}" data-none="${esc(none)}">${o}</button>`).join("")}</div></div>`; };
  // 질환: 없음 / 항목들 / 기타 → 기타면 내용 칸, 하나라도 있으면 약물 복용 질문
  const has = k => (d[k] || []).some(x => x !== "없음" && x !== "해당 없음" && x !== "받지 않음");
  const etc = (k, ek, label = "기타 내용") => (d[k] || []).includes("기타") ? field(ek, label) : "";
  const dis = (k, label, opts, ek, mk, el) => multi(k, label, [...opts, "기타"]) + etc(k, ek, el) + (has(k) ? radio(mk, "약물 복용", ["미복용", "복용"]) : "");
  const ck = (k, text) => `<label class="ck"><input type="checkbox" data-c="${k}" ${d[k] ? "checked" : ""}><span>${text}</span></label>`;

  function view() {
    const head = `<div class="nh-top"><button class="nh-x" data-x="exit">✕</button><div><b>신규채용자 서약서·건강문진</b><small>${step < STEPS.length ? `${step + 1}/${STEPS.length} · ${STEPS[step]}` : "제출 완료"}</small></div></div><div class="nh-bar"><i style="width:${Math.min(1, (step + 1) / STEPS.length) * 100}%"></i></div>`;
    let body = "";
    if (step === 0) body = `<div class="nh-note">첫 출근 안전교육 때 작성하는 <b>안전준수서약서·건강문진표·근골격계 증상조사표</b>입니다. 작성한 내용은 현장 안전관리자만 보며, 근로자 건강관리와 재해 발생 시 처리 목적으로만 쓰이고 프로젝트 종료 후 3년간 보관됩니다.</div>${field("company", "소속 회사", 'placeholder="(주)신보"', true)}${field("name", "성명", 'autocomplete="name"', true)}${field("birth", "생년월일", 'type="date"', true)}
      ${sel("blood", "혈액형", ["A", "B", "O", "AB", "모름"])}${sel("gender", "성별", ["남", "여"])}
      ${field("phone", "본인 연락처", 'type="tel" inputmode="tel" placeholder="010-0000-0000"', true)}${field("addr", "주소")}
      <h4>비상 연락 가족</h4>${field("fam_name", "가족 성명")}${field("fam_phone", "가족 연락처", 'type="tel" inputmode="tel"')}${field("fam_rel", "본인과의 관계", 'placeholder="예: 배우자"')}
      <h4>경력</h4>${field("job", "직종", 'placeholder="예: 전기공, 신호수"', true)}${field("basic_edu", "건설업 기초안전보건교육 이수일", 'type="date"')}${radio("injury", "과거 산재 여부", ["무", "유"])}
      ${radio("foreign", "외국인 근로자", ["아니오", "예"])}${v("foreign") === "예" ? field("nation", "국적") + field("visa", "비자 종류") + radio("permit", "특례 외국인 근로자 건설업 취업인정증", ["O", "X"]) : ""}`;
    if (step === 1) body = `<h4>안전보건교육 및 준수서약서</h4><ol class="nh-ol">${PLEDGE.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
      <div class="nh-note">※ 위 준수 사항을 위반하여 재해 발생 시, 당사 『사고발생시 제재기준 매뉴얼』에 따라 회사의 조치를 따릅니다.</div>
      ${ck("pledge", "위 내용을 읽었으며 지키겠습니다")}
      <h4>물질안전보건교육 (MSDS)</h4><ul class="nh-ul">${MSDS.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul><p class="nh-p small">해당 물질: ${esc(MSDS.subs)}</p>
      ${ck("msds", "MSDS 교육을 받았습니다")}`;
    if (step === 2) body = `<h4>응급처치(수혈 등) 가능성에 대한 고지 및 동의</h4><p class="nh-p small">응급상황 발생 시 생명존중이 최우선임을 인식하고 응급처치 및 치료 과정에서 수혈 등의 처치가 필요하면 이에 동의합니다.</p>${ck("c_transfusion", "동의합니다")}
      <h4>개인정보 수집·활용 동의</h4><table class="nh-t"><tr><th>항목</th><td>성명, 생년월일, 전화번호, 가족관계(연락처), 산업재해 건강정보 등</td></tr><tr><th>목적</th><td>개인식별, 작업 중 재해 발생 시 처리, 공지사항 전달, 근로자 건강을 위한 근로자 투입</td></tr><tr><th>보유</th><td>프로젝트 종료 후 3년</td></tr></table>
      ${radio("c_privacy", "개인정보 수집·활용", ["동의함", "동의 안함"])}
      <h4>제3자 제공 동의</h4><table class="nh-t"><tr><th>받는 자</th><td>발주처, 국가기관</td></tr><tr><th>목적</th><td>발주처 등에 취급 위탁</td></tr><tr><th>항목</th><td>수집한 개인정보의 항목</td></tr><tr><th>보유</th><td>프로젝트 종료 후 3년</td></tr></table>
      ${radio("c_third", "제3자 제공", ["동의함", "동의 안함"])}
      <h4>민감정보 수집·이용 동의</h4><table class="nh-t"><tr><th>항목</th><td>혈액형, 혈압, 맥박수, 음주량, 흡연 등</td></tr><tr><th>목적</th><td>현장 출입 시 본인식별 / 작업 전 건강상태 판단</td></tr><tr><th>보유</th><td>프로젝트 종료 후 3년</td></tr></table>
      ${radio("c_sensitive", "민감정보 수집·이용", ["동의함", "동의 안함"])}
      <p class="nh-p small">동의를 거부할 수 있으나, 거부할 경우 정보 서비스 및 기타 지원 활동 등에 제한을 받을 수 있습니다.</p>`;
    if (step === 3) body = `<p class="nh-p small">작성한 개인정보는 근로자 건강상태 파악과 법령에 따른 항목 외에 다른 목적으로 쓰이지 않습니다. 모르는 항목은 관리감독자·안전담당자에게 물어보세요.</p>
      <h4>1. 혈압</h4><div class="nh-2">${field("bp_sys", "최고(수축기)", 'type="number" inputmode="numeric" placeholder="예: 130"')}${field("bp_dia", "최저(이완기)", 'type="number" inputmode="numeric" placeholder="예: 85"')}</div>
      <h4>2. 질환 및 생활습관</h4>${dis("cardio", "1) 뇌심혈관계 질환", CARDIO, "cardio_etc", "cardio_med")}
      ${dis("msk", "2) 근골격계 질환", MSK, "msk_etc", "msk_med", "기타 질환 및 통증 부위")}
      ${dis("resp", "3) 호흡기계·이비인후과계 질환", RESP, "resp_etc", "resp_med")}
      ${radio("other_yn", "4) 그 외 질환", ["없음", "있음"])}${v("other_yn") === "있음" ? field("other_dis", "질환 이름") + radio("other_med", "약물 복용", ["미복용", "복용"]) : ""}
      ${radio("drink", "5) 음주 — 1주일 평균 음주 일수", ["안함", "1일 이하", "2일", "3일", "4일", "5일", "6일", "매일"])}${v("drink") && v("drink") !== "안함" ? field("drink_amt", "1회 평균 음주량", 'placeholder="예: 소주 1병"') : ""}
      ${radio("smoke", "6) 흡연", ["없음", "과거 흡연(현재 안함)", "흡연"])}${v("smoke") === "흡연" ? `<div class="nh-2">${field("smoke_y", "총 흡연 기간(년)", 'type="number" inputmode="numeric"')}${field("smoke_n", "하루 개비", 'type="number" inputmode="numeric"')}</div>` : ""}
      ${radio("avoid", "7) 피하고 싶은 작업", ["없음", "있음"])}${v("avoid") === "있음" ? field("avoid_work", "작업 내용", 'placeholder="예: 중량물 운반, 고소음 작업"') + field("avoid_why", "사유", 'placeholder="예: 과거 부상, 질병"') : ""}`;
    if (step === 4) body = `<h4>근골격계질환 증상조사표</h4>${field("work_now", "현재 하고 있는 작업 (구체적으로)", 'placeholder="예: 분전반 설치, 케이블 포설"')}
      <div class="nh-2">${field("career_all", "건설업 총경력(년)", 'type="number" inputmode="decimal"')}${field("career_site", "현 사업장 경력(년)", 'type="number" inputmode="decimal"')}</div>
      <div class="nh-2">${field("work_h", "1일 근무시간", 'type="number" inputmode="numeric" placeholder="예: 8"')}${field("rest", "휴식(식사 제외)", 'placeholder="예: 10분씩 3회"')}</div>
      ${multi("hobby", "1) 규칙적인 여가·취미활동 (30분 이상, 주 2~3회)", [...HOBBY, "기타"])}${etc("hobby", "hobby_etc", "기타 활동")}
      ${radio("housework", "2) 하루 평균 가사노동시간", ["없음", "1시간 미만", "1~2시간 미만", "2~3시간 미만", "3시간 이상"])}
      ${radio("diag_yn", "3) 의사 진단을 받은 질병", ["아니오", "예"])}${v("diag_yn") === "예" ? multi("diag", "진단 질병", DIAG, "해당 없음") + radio("diag_state", "현재 상태", ["완치", "치료나 관찰 중"]) : ""}
      ${radio("hurt_yn", "4) 과거 운동·사고로 손·팔·어깨·목·허리·다리를 다친 적", ["아니오", "예"])}${v("hurt_yn") === "예" ? multi("hurt", "상해 부위", PARTS, "해당 없음") : ""}
      ${radio("burden", "5) 현재 일의 육체적 부담 정도", ["전혀 힘들지 않음", "견딜 만 함", "약간 힘듦", "매우 힘듦"])}
      ${radio("pain_yn", "6) 지난 1년 동안 손·팔·어깨·허리·다리 등에 통증이나 불편함", ["아니오", "예"])}${v("pain_yn") === "예" ? multi("pain", "통증 부위", PARTS, "해당 없음") : ""}`;
    if (step === 5) body = `<h4>개인보호구 지급 확인</h4><p class="nh-p small">오늘 받은 보호구를 모두 누르세요. 하나도 안 받았으면 '받지 않음'을 누르세요.</p>
      ${multi("ppe", "받은 보호구", [...PPE, "기타"], "받지 않음")}${etc("ppe", "ppe_etc", "기타 보호구 이름")}
      <div class="nh-note">상기 본인은 신규채용자 안전보건교육을 수강하였으며, 현장에서 작업 중 산업안전보건법에 의거한 안전규정 및 당사 안전수칙을 준수할 것을 서약하고, 문진표 작성이 사실과 틀림없음을 확인합니다.</div>
      <h4>서명 <b>*</b></h4><div class="nh-pad"><canvas id="nh-pad"></canvas><span id="nh-ph">여기에 손가락으로 서명하세요</span></div><button type="button" class="nh-clr" data-x="clr">서명 지우기</button>`;
    if (step === 6) body = `<div class="nh-done"><div class="big">✅</div><h3>제출했습니다</h3><p>${esc(v("name"))}님, 수고하셨습니다.<br>교육 담당자에게 <b>이름</b>을 말씀해 주세요.</p>
      <ul class="nh-ul"><li>안전모·안전화 등 보호구를 꼭 착용하세요</li><li>아침 TBM과 안전교육에 꼭 참석하세요</li><li>위험하면 작업을 멈추고 바로 알리세요 (작업중지권)</li></ul><div class="nh-next">다음 할 일 · <b>1주일 안에</b><button class="ph-run" data-x="ppe">🦺 보호구 착용 사진대지 작성 →</button></div><button class="btn2" data-x="exit" style="width:100%">처음 화면으로</button></div>`;
    if (step < 6) body = `<p class="nh-req">모든 항목을 빠짐없이 작성해야 다음으로 넘어갑니다.</p>` + body;
    const foot = step === 6 ? "" : `<div class="nh-foot">${step ? `<button class="btn2" data-x="prev">← 이전</button>` : `<span></span>`}<button class="btn2 pri" data-x="next">${step === 5 ? "제출하기" : "다음 →"}</button></div>`;
    box.innerHTML = head + `<div class="nh-body">${body}</div>` + foot;
    bind(); window.scrollTo(0, 0);
    if (step === 5) setupPad();
  }
  function bind() {
    box.querySelectorAll("[data-k]").forEach(i => i.oninput = i.onchange = () => { d[i.dataset.k] = i.value; i.closest(".miss")?.classList.remove("miss"); });
    box.querySelectorAll("[data-c]").forEach(i => i.onchange = () => { d[i.dataset.c] = i.checked; i.closest(".miss")?.classList.remove("miss"); });
    box.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { d[b.dataset.r] = b.dataset.v; keep(view); });
    box.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const k = b.dataset.m, val = b.dataset.v, none = b.dataset.none; let a = d[k] || [];
      a = val === none ? (a.includes(none) ? [] : [none]) : (a.includes(val) ? a.filter(x => x !== val) : [...a.filter(x => x !== none), val]);
      d[k] = a; keep(view);
    });
    box.querySelectorAll("[data-x]").forEach(b => b.onclick = () => act(b.dataset.x));
  }
  const keep = f => { const y = window.scrollY; f(); window.scrollTo(0, y); };
  // 서명판
  let pad, g, inked = false, drawing = false, last;
  function setupPad() {
    pad = box.querySelector("#nh-pad"); g = pad.getContext("2d");
    const r = pad.getBoundingClientRect(), k = devicePixelRatio || 1; pad.width = r.width * k; pad.height = r.height * k;
    g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = "round"; g.lineWidth = 3.2; g.strokeStyle = "#111"; inked = false;
    if (signData) { const im = new Image(); im.onload = () => { g.drawImage(im, 10, 10, Math.min(r.width - 20, im.width), Math.min(r.height - 20, im.height)); inked = true; box.querySelector("#nh-ph").hidden = true; }; im.src = signData; }
    const pos = e => { const b = pad.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    pad.onpointerdown = e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e); g.beginPath(); g.arc(last[0], last[1], 1.4, 0, 7); g.fillStyle = "#111"; g.fill(); inked = true; box.querySelector("#nh-ph").hidden = true; };
    pad.onpointermove = e => { if (!drawing) return; e.preventDefault(); const p = pos(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
    pad.onpointerup = pad.onpointercancel = () => { drawing = false; };
  }
  function trimSign() {
    const W = pad.width, H = pad.height, px = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 <= x0) return "";
    const m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
    const w = x1 - x0, h = y1 - y0, s = Math.min(1, 420 / w, 170 / h), c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(pad, x0, y0, w, h, 0, 0, c.width, c.height); return c.toDataURL("image/png");
  }
  // 화면에 보이는 모든 항목이 필수 — 빈 칸이 있으면 그 칸으로 이동해 표시
  function check() {
    box.querySelectorAll(".miss").forEach(n => n.classList.remove("miss"));
    for (const n of box.querySelectorAll(".nh-body .nf, .nh-body .ck")) {
      const i = n.querySelector("[data-k]"), r = n.querySelector("[data-r]"), m = n.querySelector("[data-m]"), c = n.querySelector("[data-c]");
      const label = (n.querySelector("span")?.textContent || "").replace(/^\d+\)\s*/, "").trim();
      let ok = true, msg = `'${label}' 항목을 ${i && i.tagName !== "SELECT" && i.type !== "date" ? "입력" : "선택"}해 주세요`;
      if (i) {
        const val = String(v(i.dataset.k)).trim(); ok = val !== "";
        if (ok && i.type === "number" && !(Number(val) >= 0)) { ok = false; msg = `'${label}'에 숫자를 넣어 주세요`; }
        if (ok && i.type === "tel" && val.replace(/\D/g, "").length < 9) { ok = false; msg = `'${label}' 번호를 정확히 넣어 주세요`; }
        if (ok && i.dataset.k === "bp_sys" && (val < 60 || val > 260)) { ok = false; msg = "최고 혈압 숫자를 확인해 주세요 (예: 130)"; }
        if (ok && i.dataset.k === "bp_dia" && (val < 30 || val > 180)) { ok = false; msg = "최저 혈압 숫자를 확인해 주세요 (예: 85)"; }
      }
      else if (r) ok = !!d[r.dataset.r];
      else if (m) ok = (d[m.dataset.m] || []).length > 0;
      else if (c) { ok = !!d[c.dataset.c]; msg = `'${label}'에 체크해 주세요`; }
      if (!ok) {
        n.classList.add("miss"); n.scrollIntoView({ block: "center", behavior: "smooth" });
        if (i) setTimeout(() => i.focus({ preventScroll: true }), 300);
        toast(msg); return false;
      }
    }
    return true;
  }
  async function act(x) {
    if (x === "ppe") { step = 0; d = NEW(); signData = ""; dispatchEvent(new Event("go-ppe")); return; }
    if (x === "exit") { if (step < 6 && (d.name || step > 0) && !confirm("작성을 그만둘까요? 입력한 내용은 지워집니다.")) return; d = NEW(); signData = ""; step = 0; api.exit(); return; }
    if (x === "clr") { signData = ""; setupPad(); box.querySelector("#nh-ph").hidden = false; return; }
    if (x === "prev") { if (step === 5 && inked) signData = trimSign(); step--; return view(); }
    if (x === "next") {
      if (!check()) return;
      if (step < 5) { step++; return view(); }
      const sign = inked ? trimSign() : ""; if (!sign) return toast("서명을 해 주세요");
      const b = box.querySelector('[data-x="next"]'); b.disabled = true; b.textContent = "제출 중…";
      // 숨겨진(선택 안 한) 하위 항목 값 정리
      const drop = (cond, ...ks) => { if (cond) ks.forEach(k => delete d[k]); };
      drop(d.foreign !== "예", "nation", "visa", "permit");
      for (const [k, ek, mk] of [["cardio", "cardio_etc", "cardio_med"], ["msk", "msk_etc", "msk_med"], ["resp", "resp_etc", "resp_med"]]) { drop(!(d[k] || []).includes("기타"), ek); drop(!has(k), mk); }
      drop(d.other_yn !== "있음", "other_dis", "other_med"); drop(!d.drink || d.drink === "안함", "drink_amt"); drop(d.smoke !== "흡연", "smoke_y", "smoke_n");
      drop(d.avoid !== "있음", "avoid_work", "avoid_why"); drop(d.diag_yn !== "예", "diag", "diag_state"); drop(d.hurt_yn !== "예", "hurt"); drop(d.pain_yn !== "예", "pain");
      drop(!(d.hobby || []).includes("기타"), "hobby_etc"); drop(!(d.ppe || []).includes("기타"), "ppe_etc");
      const { name, company, job, birth, phone, ...rest } = d;
      const age = birth ? Math.floor((Date.now() - new Date(birth)) / 31557600000) : null;
      const { error } = await sb.rpc("submit_newhire", { p_code: null, p_name: name, p_company: company, p_job: job, p_birth: birth || null, p_phone: phone, p_data: { ...rest, age, submitted: new Date().toISOString(), form: "11. 신규채용자 안전보건교육(안전준수 서약서, 근골격계 조사표)" }, p_sign: sign });
      if (error) { b.disabled = false; b.textContent = "제출하기"; toast("제출 실패: " + (error.message || "").replace(/^.*?:\s*/, "")); return; }
      step = 6; d = { name }; signData = ""; view();
    }
  }
  return { show: () => { if (step === 6) { step = 0; d = NEW(); } view(); }, reset: () => { step = 0; d = NEW(); signData = ""; } };
}
