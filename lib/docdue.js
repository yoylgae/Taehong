// 월간 서류 마감일 계산 (월간 서류 화면 + 홈 카드가 같이 씀)
const pad = n => String(n).padStart(2, "0");
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKST = () => { const d = new Date(Date.now() + 9 * 3600e3); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
const lastDay = (y, m) => new Date(y, m, 0).getDate(); // m: 1~12
// ISO 주차 "2026-W49"
export function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${pad(w)}`;
}
export const CYCLE = { O: "한 번", W: "매주", M: "매월", Q: "분기", H: "반기", Y: "연간" };

// 해당 달(y, m)에 마감이 있는 회차 목록 [{rule, period, due(Date)}]
export function occurrences(rules, y, m) {
  const out = [];
  for (const r of rules) {
    if (!r.active) continue;
    if (r.cycle === "O") { // 한 번만: 그 날짜
      if (!r.once_date) continue; const [yy, mm, dd] = r.once_date.split("-").map(Number);
      if (yy === y && mm === m) out.push({ rule: r, period: r.once_date, due: new Date(yy, mm - 1, dd) });
      continue;
    }
    if (r.cycle === "W") {
      const wd = r.weekday ?? 5;
      for (let d = 1; d <= lastDay(y, m); d++) { const dt = new Date(y, m - 1, d); if (dt.getDay() === wd) out.push({ rule: r, period: isoWeek(dt), due: dt }); }
      continue;
    }
    if (r.cycle !== "M" && !(r.months || []).includes(m)) continue;
    const L = lastDay(y, m), day = r.due_day > 0 ? Math.min(r.due_day, L) : L + (r.due_day || 0);
    out.push({ rule: r, period: `${y}-${pad(m)}`, due: new Date(y, m - 1, Math.max(1, day)) });
  }
  return out.sort((a, b) => a.due - b.due || a.rule.ord - b.rule.ord);
}
// 상태: skip(이번 회차 뺌) / done(제출·승인) / late(지남) / soon(알림 기간) / wait
export function state(occ, rec, today = todayKST()) {
  if (rec && rec.status === "제외") return "skip";
  if (rec && (rec.status === "제출" || rec.status === "승인")) return "done";
  const days = Math.round((occ.due - today) / 864e5);
  if (days < 0) return "late";
  if (days <= (occ.rule.lead ?? 5)) return "soon";
  return "wait";
}
export const dday = (due, today = todayKST()) => { const n = Math.round((due - today) / 864e5); return n === 0 ? "D-day" : n > 0 ? `D-${n}` : `D+${-n}`; };
