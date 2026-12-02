// 🌤 날씨 · 작업중지 기준 (skeprules) — 예보(Open-Meteo, 무료·키 없음) + SKEP 기준 + 산안법
// 기준 출처
//  · 혹서기: 용인 FAB 1기 지원시설 안전보건표준 H-2-03 (일 최고기온 33/35/37℃)
//  · 혹한기: 같은 표준 H-2-04 (아침 최저 -12/-15℃) + 반도체 공사 통합 SHE 매뉴얼 R-6 F-012 동절기 작업기준(-5/-10/-15℃)
//  · 강풍: 표준 S-3-12, S-4-03(SKY), S-4-04/05(크레인), 사다리차·곤돌라 기준, SHE 매뉴얼 F-012 세부작업 기준(타워크레인 10/15, 철골 10, 주행크레인 30)
//  · 법: 산업안전보건기준에 관한 규칙 제37조(강풍), 제559·560조(폭염작업·체감 33℃ 휴식)
export const SITE = { name: "용인 FAB 1기 지원시설 (원삼면)", lat: 37.157, lon: 127.318, from: 7, to: 17 };

// 기상청 여름철 체감온도(Stull 습구온도)
function summerFeel(Ta, RH) {
  const Tw = Ta * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) + Math.atan(Ta + RH) - Math.atan(RH - 1.67633) + 0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) - 4.686035;
  return -0.2442 + 0.55399 * Tw + 0.45535 * Ta - 0.0022 * Tw * Tw + 0.00278 * Tw * Ta + 3.0;
}
function winterFeel(Ta, Vkmh) { if (Ta > 10 || Vkmh < 4.8) return Ta; const v = Math.pow(Vkmh, 0.16); return 13.12 + 0.6215 * Ta - 11.37 * v + 0.3965 * v * Ta; }

// 원문 위치 (문서, 쪽) — 누르면 원청 원문/쉬운 설명이 열림
const SRC = {
  heat: ["안전보건표준 보건 Ch.2 작업환경관리", 16, "H-2-03 혹서기"],
  cold: ["안전보건표준 보건 Ch.2 작업환경관리", 24, "H-2-04 혹한기"],
  she: ["반도체 공사 통합 SHE 매뉴얼 R-6", 404, "SHE 매뉴얼 동절기·세부작업 기준"],
  wind: ["안전보건표준 안전 Ch.3 High Risk 작업", 40, "S-3-12 풍속별 작업기준"],
  sky: ["안전보건표준 안전 Ch.4 건설장비", 34, "S-4-03 SKY 작업중지"],
  crane: ["안전보건표준 안전 Ch.4 건설장비", 37, "크레인 악천후 작업중지"],
  ladder: ["안전보건표준 안전 Ch.4 건설장비", 66, "사다리차 작업기준"],
  gondola: ["안전보건표준 안전 Ch.4 건설장비", 70, "곤돌라 작업기준"],
  tc: ["안전보건표준 안전 Ch.4 건설장비", 86, "T/C 설치·해체 (8m/s)"],
};
// 강풍 작업별 기준: [작업, 중지 풍속, 비교(gt: 초과 / ge: 이상), 출처키, 비고]
const WIND = [
  ["T/C 텔레스코핑·설치·해체 (설·해체팀)", 8, "ge", "tc", "순간최대풍속 8m/s 이상 작업 중단"],
  ["이동식·카고 크레인 양중", 10, "gt", "crane", "순간풍속 10m/s 초과 작업중지"],
  ["고소작업대·SKY 탑승작업", 10, "ge", "sky", "작업위치 순간풍속 10m/s 이상"],
  ["곤돌라 작업", 10, "ge", "gondola", "강풍·돌풍 시 작업 금지 (10m/s)"],
  ["사다리차 작업", 10, "ge", "ladder", "10m/s 미만에서만 작업"],
  ["타워크레인 설치·수리·점검·해체", 10, "gt", "she", "10m/s 초과 중지 (안전보건규칙 제37조와 같음)"],
  ["철골 설치·해체", 10, "ge", "she", "순간풍속 10m/s 이상 중지"],
  ["타워크레인 운전", 15, "gt", "she", "15m/s 초과 작업 중지 (안전보건규칙 제37조)"],
  ["옥외 주행크레인", 30, "gt", "she", "30m/s 초과 이탈방지조치"],
];
// [9,10,11,14] → "9~12시, 14시"
const hrsTxt = a => { const r = []; let s = a[0], p = a[0]; for (const h of a.slice(1).concat(null)) { if (h === p + 1) { p = h; continue; } r.push(s === p ? `${s}시` : `${s}~${p + 1}시`); s = p = h; } return r.join(", "); };
const hit = (v, lim, op) => op === "gt" ? v > lim : v >= lim;
const W = ["일", "월", "화", "수", "목", "금", "토"];
const dname = (d, i) => `${["오늘", "내일", "모레"][i] || ""} ${+d.slice(5, 7)}/${+d.slice(8)}(${W[new Date(d + "T00:00").getDay()]})`;

async function fetchWx() {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${SITE.lat}&longitude=${SITE.lon}&timezone=Asia%2FSeoul&forecast_days=3&wind_speed_unit=ms`
    + `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,snowfall,weather_code`;
  const r = await fetch(u); if (!r.ok) throw new Error("예보를 가져오지 못했습니다 (" + r.status + ")");
  const H = (await r.json()).hourly, hours = H.time.map((t, i) => {
    const T = H.temperature_2m[i], rh = H.relative_humidity_2m[i], ws = H.wind_speed_10m[i];
    return { date: t.slice(0, 10), h: +t.slice(11, 13), t: T, rh, ws, g: H.wind_gusts_10m[i], pr: H.precipitation[i] || 0, sn: H.snowfall[i] || 0, code: H.weather_code[i], feel: T >= 20 ? summerFeel(T, rh) : winterFeel(T, ws * 3.6) };
  });
  return [...new Set(hours.map(h => h.date))].slice(0, 3).map(date => analyze(date, hours.filter(h => h.date === date)));
}

function analyze(date, all) {
  const work = all.filter(h => h.h >= SITE.from && h.h <= SITE.to), morn = all.filter(h => h.h >= 5 && h.h <= 9);
  const mx = (a, k) => a.reduce((m, x) => Math.max(m, x[k]), -99), mn = (a, k) => a.reduce((m, x) => Math.min(m, x[k]), 99);
  const d = { date, all, work, tMax: mx(all, "t"), tMin: mn(all, "t"), morning: mn(morn.length ? morn : all, "t"), wMin: mn(work, "t"), feelMax: mx(work, "feel"), feelMin: mn(work, "feel"),
    gust: mx(work, "g"), gustAt: work.reduce((b, x) => x.g > b.g ? x : b, work[0] || { g: 0, h: 0 }).h, rainH: mx(work, "pr"), snowH: mx(work, "sn"), rainSum: all.reduce((s, x) => s + x.pr, 0), cards: [] };
  let worst = 0; const lv = n => { worst = Math.max(worst, n); return n; };

  // ── 폭염 (H-2-03: 일 최고기온) + 법(체감온도)
  if (d.tMax >= 33 || d.feelMax >= 31) {
    const t = d.tMax, rows = [];
    let L = 1, head;
    if (t >= 37) { L = 3; head = "37℃ 이상 — 14:00까지 휴식 (작업 불가)"; }
    else if (t >= 35) { L = 2; head = "35℃ 이상 폭염경보 — 40분 작업 · 20분 휴식, 옥외작업 지양"; }
    else if (t >= 33) { L = 2; head = "33℃ 이상 — 오전 10시 폭염주의 알림, 50분 작업 · 10분 휴식"; }
    else head = "폭염작업 (체감 31℃ 이상) — 법정 예방조치";
    rows.push(["SKEP 혹서기 기준", `일 최고기온 ${t.toFixed(1)}℃ → ${t >= 33 ? head : "원청 휴식시간제 기준(33℃) 미만"}`, "heat"]);
    if (t >= 35) rows.push(["SKEP", "폭염경보 시 현장 전 근로자 건강상태 확인, 65세 이상·고혈압·유소견자는 혈압·체온 측정 후 투입", "heat"]);
    if (d.feelMax >= 33) rows.push(["산안법", `작업시간 최고 체감 ${d.feelMax.toFixed(1)}℃ → 매 2시간 이내 20분 이상 휴식 의무 (안전보건규칙 제560조③)`, "law560"]);
    else if (d.feelMax >= 31) rows.push(["산안법", `체감 ${d.feelMax.toFixed(1)}℃ 폭염작업 → 냉방·작업시간 조정·휴식 중 하나 이상, 온습도계 비치·체감온도 기록 (제560조②·제562조)`, "law560"]);
    const hrs = work.filter(h => h.feel >= 33).map(h => h.h);
    d.cards.push({ k: "heat", lv: lv(L), icon: "🌡", title: "폭염", head, rows, hrs: hrs.length ? `체감 33℃ 이상 시간: ${hrsTxt(hrs)}` : "" });
  }

  // ── 한파 (H-2-04 아침 최저 + SHE F-012 작업시간 최저)
  if (d.morning <= -5 || d.wMin <= -5) {
    const m = d.morning, w = d.wMin, rows = [];
    let L = 1, head;
    // 휴식 비율은 둘 중 더 엄격한 쪽
    if (m <= -15 || w <= -15) { L = 3; head = "영하 15℃ 이하 — 40분 작업 · 20분 휴식, 현장소장 승인 후 작업"; }
    else if (w <= -10) { L = 2; head = `영하 10℃ 이하 — 옥외작업 지양·연장작업 금지·자체 TBM${m <= -12 ? ", 50분 작업 · 10분 휴식" : ""}`; }
    else if (m <= -12) { L = 2; head = "아침 최저 영하 12℃ 이하 — 오전 9시 한파주의 알림, 50분 작업 · 10분 휴식"; }
    else { L = 1; head = "영하 5℃ 이하 — 50분 작업 · 10분 휴식"; }
    rows.push(["SKEP 혹한기 기준", `아침 최저 ${m.toFixed(1)}℃ → ${m <= -15 ? "40분 작업 / 20분 휴식 (한파경보 단계)" : m <= -12 ? "50분 작업 / 10분 휴식 (한파주의보 단계)" : "휴식시간제 기준(영하 12℃) 미만"}`, "cold"]);
    rows.push(["SHE 매뉴얼 동절기", `작업시간 최저 ${w.toFixed(1)}℃ → ${w <= -15 ? "위험: 현장소장 승인 후 작업" : w <= -10 ? "매우 높음: 옥외작업 지양·연장작업 금지 (자체 TBM)" : w <= -5 ? "높음: 50분 작업 10분 휴식" : "정상작업"}`, "she"]);
    if (m <= -12 || w <= -10) rows.push(["SKEP", "한파주의보 시 전 근로자 건강상태 확인, 고위험군(65세 이상·고혈압·유소견자) 혈압·체온 측정 후 투입, 핫팩·넥워머 지급, 장비 이동로 결빙 점검", "cold"]);
    rows.push(["산안법", "따뜻한 물, 젖은 작업복 즉시 교체, 휴게시설 (안전보건규칙 제563조·제567조)", "law563"]);
    if (d.tMin <= -10) rows.push(["현장", "열풍기 콘크리트 양생: 일산화탄소 30ppm 이상 집중관리 / 50ppm 이상 가동중단, 산소 19.5% 미만 가동중지 (SHE F-012)", "she"]);
    d.cards.push({ k: "cold", lv: lv(L), icon: "🥶", title: "한파", head, rows, hrs: `체감 최저 ${d.feelMin.toFixed(1)}℃` });
  }

  // ── 강풍 (작업별)
  const list = WIND.map(([job, lim, op, src, note]) => {
    const stopH = work.filter(h => hit(h.g, lim, op)).map(h => h.h);
    return { job, lim, op, src, note, stop: stopH.length > 0, hrs: stopH };
  });
  const stops = list.filter(x => x.stop);
  if (d.gust >= 7) {
    const L = stops.some(x => x.lim >= 10) ? 3 : stops.length ? 2 : 1;
    d.cards.push({ k: "wind", lv: lv(L), icon: "🌬", title: "강풍", head: stops.length ? `작업시간 최대 순간풍속 ${d.gust.toFixed(1)}m/s (${d.gustAt}시) — ${stops.length}개 작업 중지` : `최대 순간풍속 ${d.gust.toFixed(1)}m/s — 아직 중지 기준 미만, 대형 자재 양중 주의`, list, rows: [
      ["SKEP", "면적 2㎡ 이상 큰 자재(블루폼 등) 양중은 10m/s 미만에서도 대기할 수 있음 — 안전보건팀 사전 협의", "wind"],
      ["SKEP", "자재·시설물·분전반 문·장비 결속, 비산·전도 방지", "wind"],
    ] });
  }

  // ── 비·눈
  if (d.rainH >= 1 || d.snowH >= 1 || d.rainSum >= 5) {
    const rows = [];
    if (d.rainH >= 1) rows.push(["SHE 매뉴얼", `시간당 최대 강우 ${d.rainH.toFixed(1)}mm → 철골 설치·해체 작업 중지 (강우 1mm/h 이상)`, "she"]);
    if (d.snowH >= 1) rows.push(["SHE 매뉴얼", `시간당 최대 강설 ${d.snowH.toFixed(1)}cm → 철골 설치·해체 작업 중지 (강설 1cm/h 이상)`, "she"]);
    rows.push(["산안법", "비·눈으로 위험하면 작업 중지 (안전보건규칙 제37조①)", "law37"]);
    rows.push(["가설전기", "옥외 분전반·가설전선 방수, 누전차단기 시험버튼 확인, 젖은 손·장갑으로 플러그 취급 금지 (제316·317조)", "law317"]);
    d.cards.push({ k: "rain", lv: lv(d.rainH >= 1 || d.snowH >= 1 ? 2 : 1), icon: d.snowH >= 1 ? "🌨" : "🌧", title: d.snowH >= 1 ? "눈" : "비", head: `${d.snowH >= 1 ? `눈 최대 ${d.snowH.toFixed(1)}cm/h` : ""}${d.snowH >= 1 && d.rainSum >= 1 ? " · " : ""}${d.rainSum >= 1 ? `비 하루 ${d.rainSum.toFixed(0)}mm (최대 ${d.rainH.toFixed(1)}mm/h)` : ""}`, rows });
  }
  d.worst = worst;
  return d;
}

const LVN = ["정상", "주의", "제한", "작업중지"], LVC = ["#15803d", "#ca8a04", "#ea580c", "#dc2626"];
export function mountWeather(box, api) {
  const { esc, el, btn, share, copy, openBpDP, openLawRef, toast } = api;
  let days = null, sel = 0, loading = false;
  async function load(force) {
    if (loading || (days && !force)) return render();
    loading = true; box.innerHTML = `<div class="loading"><div class="spin"></div>현장 예보를 불러오는 중…</div>`;
    try { days = await fetchWx(); render(); } catch (e) { box.innerHTML = `<div class="ph-box"><h4>예보를 불러오지 못했습니다</h4><ul><li>${esc(e.message)}</li></ul></div>`; }
    loading = false;
  }
  function src(key) {
    if (key.startsWith("law")) { const n = +key.slice(3); return btn(`⚖ 안전보건규칙 제${n}조`, () => openLawRef("기준규칙", n), "src"); }
    const s = SRC[key]; return s ? btn(`🏗 ${s[2]}`, () => openBpDP(s[0], s[1]), "src b") : null;
  }
  function render() {
    if (!days) return;
    const d = days[sel];
    box.innerHTML = "";
    box.append(el(`<div class="wx-head"><b>📍 ${esc(SITE.name)}</b><small>작업시간 ${SITE.from}~${SITE.to}시 예보 기준 · 실제 판단은 현장 풍속계·온도계 값 우선</small></div>`));
    const tabs = el(`<div class="wx-days"></div>`);
    days.forEach((x, i) => { const b = btn(`${dname(x.date, i)}<i style="background:${LVC[x.worst]}">${LVN[x.worst]}</i>`, () => { sel = i; render(); }); b.setAttribute("aria-pressed", i === sel); tabs.append(b); });
    box.append(tabs);
    const sum = el(`<div class="wx-sum" style="border-color:${LVC[d.worst]}"><div class="big" style="color:${LVC[d.worst]}">${d.worst ? "⚠ " : "✅ "}${LVN[d.worst]}</div>
      <div class="nums"><span>🌡 ${d.tMin.toFixed(0)}~${d.tMax.toFixed(0)}℃</span><span>체감 ${d.feelMin.toFixed(0)}~${d.feelMax.toFixed(0)}℃</span><span>🌬 최대 ${d.gust.toFixed(1)}m/s</span>${d.rainSum >= 0.5 ? `<span>🌧 ${d.rainSum.toFixed(0)}mm</span>` : ""}${d.snowH > 0 ? `<span>🌨 눈</span>` : ""}</div>
      ${d.worst ? "" : `<div class="ok">오늘은 SKEP 날씨 작업중지·휴식 기준에 걸리는 항목이 없습니다.</div>`}</div>`);
    box.append(sum);
    d.cards.sort((a, b) => b.lv - a.lv).forEach(c => {
      const card = el(`<div class="wx-card" style="border-left-color:${LVC[c.lv]}"><div class="t"><span>${c.icon}</span><b>${esc(c.title)}</b><i style="background:${LVC[c.lv]}">${LVN[c.lv]}</i></div><div class="hd">${esc(c.head)}</div>${c.hrs ? `<div class="hr">${esc(c.hrs)}</div>` : ""}</div>`);
      if (c.list) {
        const t = el(`<div class="wx-jobs"></div>`);
        c.list.forEach(x => {
          const r = el(`<div class="job ${x.stop ? "stop" : "go"}"><span class="st">${x.stop ? "⛔ 중지" : "✅ 가능"}</span><span class="nm">${esc(x.job)}<small>${esc(x.note)}${x.stop ? ` · ${hrsTxt(x.hrs)}` : ""}</small></span></div>`);
          r.onclick = () => openBpDP(SRC[x.src][0], SRC[x.src][1]); t.append(r);
        });
        card.append(t);
      }
      const ul = el(`<ul class="wx-rows"></ul>`);
      c.rows.forEach(([who, txt, s]) => { const li = el(`<li><b>${esc(who)}</b> ${esc(txt)}</li>`); const sb = src(s); if (sb) li.append(sb); ul.append(li); });
      card.append(ul); box.append(card);
    });
    // 시간별
    const hrs = el(`<div class="wx-hours"><h4>시간별 (작업시간)</h4><div class="row"></div></div>`), row = hrs.querySelector(".row");
    d.work.forEach(h => {
      const windBad = h.g > 10, windWarn = h.g >= 8, hot = h.feel >= 33 || h.t >= 33, cold = h.t <= -10;
      row.append(el(`<div class="hc${windBad || hot || cold ? " bad" : windWarn ? " warn" : ""}"><b>${h.h}시</b><span>${h.t.toFixed(0)}℃</span><small>체감 ${h.feel.toFixed(0)}</small><span class="w">${h.g.toFixed(0)}m/s</span>${h.pr >= 0.5 ? `<small>☔${h.pr.toFixed(1)}</small>` : ""}${h.sn > 0 ? `<small>❄${h.sn.toFixed(1)}</small>` : ""}</div>`));
    });
    box.append(hrs);
    const acts = el(`<div class="ph-acts two"></div>`);
    acts.append(btn("TBM 공지 공유", () => share("작업중지 기준", notice(d)), "pri"), btn("복사", () => copy(notice(d))), btn("새로고침", () => load(true)));
    box.append(acts);
    box.append(el(`<p class="foot">예보: Open-Meteo(여러 기상모델 통합, 순간풍속은 지상 10m 돌풍 예보). 기준: 용인 FAB 1기 지원시설 안전보건표준(H-2-03 혹서기, H-2-04 혹한기, S-3-12 풍속, 장비별 기준), 반도체 공사 통합 SHE 매뉴얼 F-012, 산업안전보건기준에 관한 규칙. 원청 기준과 법이 다르면 더 엄격한 쪽을 따르세요. 고소 작업위치의 실제 풍속은 지상보다 강할 수 있습니다.</p>`));
  }
  function notice(d) {
    const i = days.indexOf(d), lines = [`[${dname(d.date, i).trim()} 날씨 작업기준 — ${SITE.name}]`, `기온 ${d.tMin.toFixed(0)}~${d.tMax.toFixed(0)}℃ (체감 ${d.feelMin.toFixed(0)}~${d.feelMax.toFixed(0)}℃), 작업시간 최대 순간풍속 ${d.gust.toFixed(1)}m/s`];
    if (!d.cards.length) lines.push("✅ SKEP 날씨 작업중지·휴식 기준 해당 없음");
    d.cards.forEach(c => {
      lines.push(`\n${c.icon} ${c.title}: ${c.head}`);
      if (c.list) c.list.filter(x => x.stop).forEach(x => lines.push(`⛔ ${x.job} 중지 (${hrsTxt(x.hrs)})`));
      c.rows.filter(r => r[0] !== "산안법").forEach(r => lines.push(`- ${r[1]}`));
    });
    lines.push("\n※ 예보 기준. 현장 풍속계·온도계 값이 우선합니다.");
    return lines.join("\n");
  }
  return { show: () => load(false) };
}
