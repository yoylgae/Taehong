// 날씨 예보 → 현장 경보 판단 (홈 화면과 날씨 경보 화면이 같이 씀)
// 예보: Open-Meteo (무료·키 없음, 여러 기상모델 통합). 체감온도는 기상청 산출식으로 다시 계산.
export const DEF = {
  name: "용인 FAB 1기 지원시설 (원삼면 독성리)", lat: 37.157, lon: 127.318,
  workFrom: 7, workTo: 17,
  heat: [31, 33, 35, 38],     // 관심 · 주의 · 경고 · 위험 (체감온도)
  cold: [-5, -10, -15],       // 1·2·3단계 (체감온도, 현장 동절기 옥외작업 기준)
  coldPlan: -10,              // 이 기온 이하 예보 → 전날 동절기 옥외작업계획서 제출
  wind: 10, wind2: 20,        // 순간풍속 m/s
};
export function loadCfg() { try { return { ...DEF, ...JSON.parse(localStorage.getItem("wx.cfg") || "{}") }; } catch { return { ...DEF }; } }
export function saveCfg(c) { try { localStorage.setItem("wx.cfg", JSON.stringify(c)); } catch {} }

// 기상청 여름철 체감온도 (기온 Ta ℃, 상대습도 RH %) — Stull 습구온도 이용
export function summerFeel(Ta, RH) {
  const Tw = Ta * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) + Math.atan(Ta + RH) - Math.atan(RH - 1.67633) + 0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) - 4.686035;
  return -0.2442 + 0.55399 * Tw + 0.45535 * Ta - 0.0022 * Tw * Tw + 0.00278 * Tw * Ta + 3.0;
}
// 기상청 겨울철 체감온도 (기온 ℃, 풍속 km/h) — 10℃ 이하·1.3m/s 이상에서만
export function winterFeel(Ta, Vkmh) {
  if (Ta > 10 || Vkmh < 4.8) return Ta;
  const v = Math.pow(Vkmh, 0.16); return 13.12 + 0.6215 * Ta - 11.37 * v + 0.3965 * v * Ta;
}

export async function fetchWx(cfg = loadCfg()) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}&timezone=Asia%2FSeoul&forecast_days=4&wind_speed_unit=ms`
    + `&hourly=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,snowfall,weather_code`;
  const r = await fetch(u); if (!r.ok) throw new Error("예보를 가져오지 못했습니다 (" + r.status + ")");
  const j = await r.json(), H = j.hourly, hours = [];
  for (let i = 0; i < H.time.length; i++) {
    const t = H.temperature_2m[i], rh = H.relative_humidity_2m[i], ws = H.wind_speed_10m[i], g = H.wind_gusts_10m[i];
    hours.push({ time: H.time[i], date: H.time[i].slice(0, 10), h: +H.time[i].slice(11, 13), t, rh, ws, gust: g, pr: H.precipitation[i], sn: H.snowfall[i], code: H.weather_code[i],
      feel: t >= 20 ? summerFeel(t, rh) : winterFeel(t, ws * 3.6) });
  }
  return analyze(hours, cfg);
}

const LV_HEAT = ["관심", "주의", "경고", "위험"], LV_COLD = ["1단계", "2단계", "3단계"];
export function analyze(hours, cfg) {
  const days = [...new Set(hours.map(h => h.date))].map(date => {
    const all = hours.filter(h => h.date === date), work = all.filter(h => h.h >= cfg.workFrom && h.h <= cfg.workTo);
    const max = a => a.reduce((m, x) => Math.max(m, x), -99), min = a => a.reduce((m, x) => Math.min(m, x), 99);
    const d = { date, all, work, tMax: max(all.map(h => h.t)), tMin: min(all.map(h => h.t)), feelMax: max(work.map(h => h.feel)), feelMin: min(work.map(h => h.feel)),
      gustMax: max(work.map(h => h.gust)), rain: all.reduce((s, h) => s + (h.pr || 0), 0), snow: all.reduce((s, h) => s + (h.sn || 0), 0), alerts: [] };
    // 폭염
    let hl = -1; cfg.heat.forEach((v, i) => { if (d.feelMax >= v) hl = i; });
    if (hl >= 0) {
      const th = cfg.heat[Math.min(hl, 1)], hrs = work.filter(h => h.feel >= th).map(h => h.h);
      d.alerts.push({ kind: "heat", level: LV_HEAT[hl], sev: hl >= 2 ? "danger" : hl === 1 ? "warn" : "info",
        title: `폭염 ${LV_HEAT[hl]} — 작업시간 최고 체감온도 ${d.feelMax.toFixed(1)}℃`,
        text: [hl >= 1 ? "체감온도 33℃ 이상: 2시간마다 20분 이상 휴식 부여 (산업안전보건기준에 관한 규칙, 2025.7.17 시행)" : "물·그늘·휴식 준비, 온열질환 민감군 확인",
          hl >= 2 ? "14~17시 옥외작업 시간 조정·단축 검토 (고용노동부 온열질환 예방 가이드)" : "", hl >= 3 ? "14~17시 옥외작업 중지 검토, 취약근로자 옥외작업 배제" : ""].filter(Boolean),
        hours: hrs });
    }
    // 한파
    let cl = -1; cfg.cold.forEach((v, i) => { if (d.feelMin <= v) cl = i; });
    if (cl >= 0) d.alerts.push({ kind: "cold", level: LV_COLD[cl], sev: cl >= 1 ? "danger" : "warn",
      title: `한파 ${LV_COLD[cl]} — 작업시간 최저 체감온도 ${d.feelMin.toFixed(1)}℃`,
      text: [cl === 0 ? "50분 작업 / 10분 휴식, 핫팩 지급" : cl === 1 ? "30분 작업 / 10분 휴식, 자체 TBM, 옥외작업 중지 (현장 동절기 기준 2단계)" : "30분 작업 / 10분 휴식, 전면작업 중지 (현장 동절기 기준 3단계)",
        "한랭질환 증상·응급처치 교육, 쉼터·따뜻한 물·방한용품, 민감군 혈압 측정"] });
    if (d.tMin <= cfg.coldPlan) d.alerts.push({ kind: "coldplan", sev: "warn", title: `최저기온 ${d.tMin.toFixed(1)}℃ — 전날까지 동절기 옥외작업계획서 제출`, text: ["영하 10℃ 이하 예보: 작업 전날 동절기 옥외작업계획서 결재·제출 (인수인계 기준)"] });
    // 강풍
    if (d.gustMax >= cfg.wind) {
      const hrs = work.filter(h => h.gust >= cfg.wind).map(h => h.h);
      d.alerts.push({ kind: "wind", sev: d.gustMax >= cfg.wind2 ? "danger" : "warn", title: `강풍 — 작업시간 최대 순간풍속 ${d.gustMax.toFixed(1)}m/s`,
        text: [`순간풍속 ${cfg.wind}m/s 이상: 이동식크레인·고소작업대(스카이·렌탈)·양중작업 중지 (현장 건설기계 작업계획서 작업중지 기준)`,
          "순간풍속 10m/s 초과: 타워크레인 설치·수리·점검·해체 작업 중지 / 15m/s 초과: 타워크레인 운전 중지 (산업안전보건기준에 관한 규칙 제37조)",
          "자재·가설물·분전반 문 결속, 날림 우려 자재 정리"], hours: hrs });
    }
    // 비·눈
    if (d.rain >= 5 || d.snow >= 1) d.alerts.push({ kind: "rain", sev: "info", title: `${d.snow >= 1 ? `눈 ${d.snow.toFixed(1)}cm` : ""}${d.snow >= 1 && d.rain >= 5 ? " · " : ""}${d.rain >= 5 ? `비 ${d.rain.toFixed(0)}mm` : ""} 예보`,
      text: ["옥외 분전반·가설전선 방수·누전차단기 점검, 젖은 손·장갑으로 충전부 작업 금지", "미끄럼·굴착면 붕괴 주의, 강우 후 작업 전 점검"] });
    return d;
  });
  return { days, at: new Date() };
}
export const W = ["일", "월", "화", "수", "목", "금", "토"];
export const dayName = (date, i) => `${i === 0 ? "오늘" : i === 1 ? "내일" : i === 2 ? "모레" : ""} ${+date.slice(5, 7)}/${+date.slice(8)}(${W[new Date(date + "T00:00").getDay()]})`.trim();
