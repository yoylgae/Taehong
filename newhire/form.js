// 원청 양식 '11. 신규채용자 안전보건교육(안전준수 서약서, 근골격계 조사표).xlsx' 에 제출 내용을 그대로 채움
// - fillWorkbook(wb, rec, signImageId?) : ExcelJS 통합문서의 칸에 값·체크(□→■)를 넣고 서명 그림 위치 목록을 돌려줌
// - renderSheet(wb, ws, signs, signUrl) : 같은 통합문서를 화면용 HTML 표(양식 모양 그대로)로 그림
const pad2 = n => String(n).padStart(2, "0");
const ymdK = s => { if (!s) return ""; const [y, m, d] = String(s).slice(0, 10).split("-"); return `${y}년  ${m}월  ${d}일`; };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function txt(c) { const v = c.value; if (v == null) return ""; if (typeof v === "object" && v.richText) return v.richText.map(t => t.text).join(""); return String(v); }
function set(ws, a, v) { ws.getCell(a).value = v; }
// "□ 옵션" → "■ 옵션"
function tick(ws, a, opt) { const c = ws.getCell(a), t = txt(c), n = t.replace(new RegExp("□(\\s*)" + reEsc(opt)), "■$1" + opt); if (n !== t) c.value = n; return n !== t; }
function tickAny(ws, cells, opt) { for (const a of cells) if (tick(ws, a, opt)) return true; return false; }

export function fillWorkbook(wb, r) {
  const d = r.data || {}, signs = [];
  const D = new Date(d.submitted || r.created_at), today = `${D.getFullYear()}-${pad2(D.getMonth() + 1)}-${pad2(D.getDate())}`;
  const s1 = wb.worksheets[0], s2 = wb.worksheets[1];
  const list = (a, none) => (a || []).filter(x => x !== none);

  /* ── 1장: 안전준수서약서 및 건강문진표 ── */
  set(s1, "B6", r.name); set(s1, "D6", ymdK(r.birth)); set(s1, "G6", d.age != null ? `${d.age}세` : "세"); set(s1, "I6", d.blood && d.blood !== "모름" ? `${d.blood}형` : "형");
  set(s1, "B7", d.addr || ""); set(s1, "H7", r.phone || "");
  set(s1, "C9", d.fam_name || ""); set(s1, "E9", d.fam_phone || ""); set(s1, "I9", d.fam_rel || "");
  set(s1, "D10", d.basic_edu ? ymdK(d.basic_edu) : "년        월       일"); set(s1, "G10", r.job || "");
  set(s1, "I10", d.injury === "유" ? "■유 / □무" : d.injury === "무" ? "□유 / ■무" : "유 / 무");
  if (d.foreign === "예") { set(s1, "B13", d.nation || ""); set(s1, "D13", d.visa || ""); set(s1, "I13", d.permit === "O" ? "■O / □X" : d.permit === "X" ? "□O / ■X" : "O / X"); }
  // 4. 보호구 지급 (받은 칸에 서명)
  const ppeCol = { 안전모: "C", 안전화: "D", 안전대: "E", 보안경: "F", 분진마스크: "G", 절연보호구: "H" };
  (d.ppe || []).forEach(p => { if (ppeCol[p]) signs.push({ ws: 0, cell: ppeCol[p] + "45", rows: 2 }); });
  if (d.ppe_etc) { set(s1, "I44", `기타(${d.ppe_etc})`); signs.push({ ws: 0, cell: "I45", rows: 2 }); }
  // 서약 일자·서약인
  set(s1, "A49", ymdK(today)); set(s1, "D50", r.company || ""); set(s1, "H50", r.name); signs.push({ ws: 0, cell: "I50" });
  // 응급처치 동의자
  set(s1, "H57", d.c_transfusion ? r.name : ""); if (d.c_transfusion) signs.push({ ws: 0, cell: "I57" });
  { const c = s1.getCell("A69"); c.value = txt(c).replace(/상기 동의자 :\s{0,12}/, m => "상기 동의자 : " + r.name + " ".repeat(Math.max(1, m.length - 14 - r.name.length * 2))); signs.push({ ws: 0, cell: "H69", dx: 0.75, oy: 24 }); }
  // 개인정보 / 제3자·민감정보 동의
  if (d.c_privacy) tick(s1, d.c_privacy === "동의함" ? "A62" : "F62", d.c_privacy === "동의함" ? "동의함" : "동의 안함");
  if (d.c_third || d.c_sensitive) { const ok = d.c_third === "동의함" && d.c_sensitive === "동의함"; tick(s1, ok ? "A68" : "F68", ok ? "동의함" : "동의 안함"); }
  // 5. 건강 문진표
  if (d.blood && d.blood !== "모름") { const c = s1.getCell("B77"); c.value = txt(c).replace(new RegExp("(^|\\s)" + reEsc(d.blood) + "(?=\\s)"), "$1■" + d.blood); }
  set(s1, "H77", `${d.bp_sys || "      "} / ${d.bp_dia || "      "} mmHg`);
  const disease = (none, cells, items, etcCell, etcTxt) => {
    const a = list(items, none);
    if (!a.length && !etcTxt) tick(s1, cells[0], none);
    a.forEach(o => tickAny(s1, cells, o));
    if (etcTxt && etcCell) { const c = s1.getCell(etcCell); c.value = txt(c).replace("□", "■").replace(/\(\s*\)/, `( ${etcTxt} )`); }
  };
  disease("없음", ["A80", "B80", "C80", "D80", "E80", "F80", "G80", "H80", "I80", "B81"], d.cardio, "C81", d.cardio_etc);
  if (d.cardio_med) tick(s1, "H81", d.cardio_med === "복용" ? "복용" : "미 복용");
  disease("없음", ["A83", "B83", "D83", "F83", "H83"], d.msk, "B84", d.msk_etc);
  if (d.msk_med) tick(s1, "H84", d.msk_med === "복용" ? "복용" : "미 복용");
  disease("없음", ["A86", "B86", "C86", "D86", "E86", "G86", "H86", "B87", "C87", "D87"], d.resp, "E87", d.resp_etc);
  if (d.resp_med) tick(s1, "H87", d.resp_med === "복용" ? "복용" : "미 복용");
  if (d.other_dis) set(s1, "B89", `( ${d.other_dis} )`); else tick(s1, "A89", "없음");
  if (d.other_med) tick(s1, "H89", d.other_med === "복용" ? "복용" : "미 복용");
  if (d.drink === "안함") tick(s1, "A91", "안함");
  else if (d.drink) { tick(s1, "B91", d.drink === "매일" ? "7일" : d.drink); if (d.drink_amt) set(s1, "B92", `1회 평균 음주량 : ${d.drink_amt}`); }
  if (d.smoke === "없음") tick(s1, "A94", "없음");
  if (d.smoke === "과거 흡연(현재 안함)") tick(s1, "B94", "과거 흡연");
  if (d.smoke === "흡연") set(s1, "D94", `■ 흡연 (총 ${d.smoke_y || "    "}년, 하루 ${d.smoke_n || "    "}개피)`);
  if (d.avoid === "있음") { set(s1, "C96", d.avoid_work || ""); set(s1, "C97", d.avoid_why || ""); } else if (d.avoid === "없음") tick(s1, "A96", "안함");
  set(s1, "F99", ymdK(today));

  /* ── 2장: 근골격계질환 증상조사표 ── */
  set(s2, "B5", "용인 FAB 1기 지원시설"); set(s2, "H5", today.replace(/-/g, ".  "));
  set(s2, "B7", r.name); set(s2, "D7", ymdK(r.birth)); set(s2, "G7", d.age != null ? `${d.age}세` : "세"); set(s2, "I7", d.gender || "");
  set(s2, "B8", `  업체명 : ${r.company || ""}`); set(s2, "F8", `직종명 : ${r.job || ""}`);
  set(s2, "D10", d.work_now || "");
  set(s2, "B11", `${d.career_all || "   "}년`); set(s2, "D11", `${d.career_site || "   "}년`);
  set(s2, "F11", `${d.work_h || "   "}시간 근무 중 휴식(식사 제외) ${d.rest || ""}`);
  if (d.foreign === "예") { set(s2, "B14", d.nation || ""); set(s2, "D14", d.visa || ""); set(s2, "I14", d.permit === "O" ? "■O / □X" : d.permit === "X" ? "□O / ■X" : "O / X"); }
  const hb = list(d.hobby, "없음"); if (!hb.length && !d.hobby_etc) tick(s2, "A18", "없음"); hb.forEach(o => tickAny(s2, ["B18", "D18", "F18", "H18"], o));
  if (d.hobby_etc) { tick(s2, "A19", "기타"); set(s2, "B19", d.hobby_etc); }
  if (d.housework) tickAny(s2, ["A22", "B22", "D22", "F22", "H22"], d.housework);
  if (d.diag_yn) tick(s2, d.diag_yn === "예" ? "B26" : "A26", d.diag_yn);
  if (d.diag_yn === "예") { if (d.diag_state) tick(s2, "C26", d.diag_state === "완치" ? "완치" : "치료나 관찰 중"); list(d.diag, "해당 없음").forEach(o => tickAny(s2, ["A27", "C27", "D27", "F27", "G27"], o)); }
  if (d.hurt_yn) tick(s2, d.hurt_yn === "예" ? "B30" : "A30", d.hurt_yn);
  const partMap = { "다리/발": "다리/팔" };
  if (d.hurt_yn === "예") { const extra = []; list(d.hurt, "해당 없음").forEach(o => { if (!tickAny(s2, ["A31", "C31", "E31", "F31", "G31"], partMap[o] || o)) extra.push(o); }); if (extra.length) { const c = s2.getCell("G31"); c.value = txt(c) + "  ■ 기타(" + extra.join(", ") + ")"; } }
  if (d.burden) tickAny(s2, ["A34", "C34", "E34", "G34"], d.burden);
  if (d.pain_yn) tick(s2, d.pain_yn === "예" ? "B37" : "A37", d.pain_yn);
  if (d.pain_yn === "예") set(s2, "A38", "통증 부위 : " + list(d.pain, "해당 없음").join(", "));
  if (d.avoid === "있음") { tick(s2, "A42", "예"); set(s2, "B43", `( ${d.avoid_work || ""} )`); set(s2, "B44", `( ${d.avoid_why || ""} )`); } else if (d.avoid === "없음") tick(s2, "A41", "아니오");
  set(s2, "F46", ymdK(today));
  return signs;
}

// 서명 그림을 엑셀에 넣기 (dx: 칸 너비 비율, oy: 위에서 px)
const SIGN_W = 78;
export function addSigns(wb, signs, imageId) {
  for (const s of signs) {
    const ws = wb.worksheets[s.ws], c = ws.getCell(s.cell), two = (s.rows || 1) > 1;
    const colPxW = colPx(ws.getColumn(c.col).width), rowPxH = rowPx(ws.getRow(c.row).height);
    const ox = colPxW * (s.dx ?? 0.08), oy = s.oy ?? rowPxH * (two ? 0.25 : 0.05);
    ws.addImage(imageId, { tl: { nativeCol: c.col - 1, nativeColOff: Math.round(ox * 9525), nativeRow: c.row - 1, nativeRowOff: Math.round(oy * 9525) }, ext: { width: SIGN_W, height: two ? 30 : 26 }, editAs: "oneCell" });
  }
}

/* ── 화면용: 엑셀 모양 그대로 HTML 표 ── */
function toB64(buf) { const u = new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const colPx = w => Math.round((w || 8.43) * 7 + 5), rowPx = h => Math.round((h || 16.5) * 4 / 3);
function bcss(b) { if (!b || !b.style) return "none"; const w = { thin: 1, hair: 1, dotted: 1, dashed: 1, medium: 2, double: 3, thick: 3, mediumDashed: 2 }[b.style] || 1; const st = { dotted: "dotted", dashed: "dashed", mediumDashed: "dashed", double: "double", hair: "dotted" }[b.style] || "solid"; return `${w}px ${st} #000`; }
export function renderSheet(wb, ws, signs, signUrl, rowFrom = 1, rowTo) {
  const maxC = 9; rowTo = rowTo || ws.rowCount;
  const widths = [...Array(maxC)].map((_, i) => colPx(ws.getColumn(i + 1).width)), heights = {};
  for (let r = rowFrom; r <= rowTo; r++) { const row = ws.getRow(r); let hh = rowPx(row.height || ws.properties.defaultRowHeight); if (!row.height) { let n = 1; row.eachCell(c => { n = Math.max(n, txt(c).split("\n").length); }); hh = Math.max(hh, n * 19 + 4); } heights[r] = hh; }
  const merges = Object.values(ws._merges || {}).map(m => m.model || m), cover = new Map(), master = new Map();
  for (const m of merges) { master.set(`${m.top},${m.left}`, m); for (let r = m.top; r <= m.bottom; r++) for (let c = m.left; c <= m.right; c++) if (r !== m.top || c !== m.left) cover.set(`${r},${c}`, 1); }
  let h = `<table class="xf" style="width:${widths.reduce((a, b) => a + b, 0)}px"><colgroup>${widths.map(w => `<col style="width:${w}px">`).join("")}</colgroup>`;
  for (let r = rowFrom; r <= rowTo; r++) {
    h += `<tr style="height:${heights[r]}px">`;
    for (let c = 1; c <= maxC; c++) {
      if (cover.has(`${r},${c}`)) continue;
      const m = master.get(`${r},${c}`), r2 = m ? Math.min(m.bottom, rowTo) : r, c2 = m ? m.right : c, cell = ws.getCell(r, c), st = cell.style || {};
      const bl = ws.getCell(r2, c2).style?.border || {}, b = st.border || {};
      const f = st.font || {}, al = st.alignment || {};
      const css = [`border-top:${bcss(b.top)}`, `border-left:${bcss(b.left)}`, `border-bottom:${bcss(bl.bottom || b.bottom)}`, `border-right:${bcss(bl.right || b.right)}`,
        `font-size:${(f.size || 11) * 4 / 3 * .82}px`, f.bold ? "font-weight:700" : "", f.underline ? "text-decoration:underline" : "", f.color?.argb && f.color.argb !== "FF000000" ? `color:#${f.color.argb.slice(2)}` : "",
        st.fill?.fgColor?.argb && st.fill.pattern === "solid" ? `background:#${st.fill.fgColor.argb.slice(2)}` : "",
        `text-align:${al.horizontal === "centerContinuous" ? "center" : al.horizontal || "left"}`, `vertical-align:${al.vertical === "top" ? "top" : al.vertical === "bottom" ? "bottom" : "middle"}`,
        al.wrapText ? "white-space:pre-wrap" : "white-space:pre;overflow:visible"].filter(Boolean).join(";");
      const t = esc(txt(cell)).replace(/■/g, '<b class="on">■</b>');
      h += `<td${r2 > r ? ` rowspan="${r2 - r + 1}"` : ""}${c2 > c ? ` colspan="${c2 - c + 1}"` : ""} style="${css}">${t}</td>`;
    }
    h += "</tr>";
  }
  h += "</table>";
  // 그림(경고표지 그림문자 등)
  const imgs = ws.getImages ? ws.getImages() : [];
  const xs = [0]; widths.forEach(w => xs.push(xs.at(-1) + w)); const ys = { [rowFrom]: 0 }; for (let r = rowFrom; r <= rowTo; r++) ys[r + 1] = ys[r] + heights[r];
  const pics = imgs.map(im => {
    const tl = im.range.tl, br = im.range.br, r0 = Math.floor(tl.nativeRow ?? tl.row) + 1, c0 = Math.floor(tl.nativeCol ?? tl.col);
    if (r0 < rowFrom || r0 > rowTo) return "";
    const x = xs[c0] + (tl.nativeColOff || 0) / 9525, y = ys[r0] + (tl.nativeRowOff || 0) / 9525;
    let w = 60, hh = 60;
    if (br) { const c1 = Math.floor(br.nativeCol ?? br.col), r1 = Math.floor(br.nativeRow ?? br.row) + 1; w = xs[c1] + (br.nativeColOff || 0) / 9525 - x; hh = (ys[r1] ?? ys[rowTo + 1]) + (br.nativeRowOff || 0) / 9525 - y; }
    else if (im.range.ext) { w = im.range.ext.width; hh = im.range.ext.height; }
    const med = wb.getImage(im.imageId); if (!med || !(med.buffer || med.base64)) return "";
    const b64 = med.base64 || (typeof med.buffer === "string" ? med.buffer : toB64(med.buffer));
    return `<img class="pic" src="data:image/${med.extension || "png"};base64,${b64}" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px">`;
  }).join("");
  const sg = !signUrl ? "" : signs.filter(s => wb.worksheets[s.ws] === ws).map(s => {
    const c = ws.getCell(s.cell); if (c.row < rowFrom || c.row > rowTo) return "";
    const two = (s.rows || 1) > 1, x = xs[c.col - 1] + widths[c.col - 1] * (s.dx ?? 0.08), y = ys[c.row] + (s.oy ?? heights[c.row] * (two ? 0.25 : 0.05));
    return `<img class="sg" src="${signUrl}" alt="서명" style="left:${x}px;top:${y}px;width:${SIGN_W}px;height:${two ? 30 : 26}px">`;
  }).join("");
  return `<div class="xw">${h}${pics}${sg}</div>`;
}
