// 보호구 지급대장 — 휴대폰 손가락 서명 → 원청 양식(A4, 팀명/성명/서명 × 2열, 17줄) PDF
import { sb, esc, toast, today } from "../lib/db.js";
const $ = s => document.querySelector(s);
const ITEMS = [["🔥", "핫팩"], ["🧥", "동복"], ["🦺", "조끼"], ["🪖", "안전모 내피"], ["⚡", "안전모 활선경보기"], ["⌚", "손목형 활선경보기"], ["🧤", "자상방지장갑"], ["🧤", "협착방지장갑"], ["😷", "방진마스크"], ["👟", "방진화"], ["🎧", "귀덮개"], ["🔦", "헤드랜턴"], ["📢", "확성기"], ["📋", "참석자 명단"]];
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem("ppe." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("ppe." + k, JSON.stringify(v)); } catch {} } };
let item = ls.get("item", ""), rows = [];
$("#f-date").value = today();

ITEMS.forEach(([ic, n]) => { const b = document.createElement("button"); b.dataset.n = n; b.innerHTML = `<i>${ic}</i>${n}`; b.onclick = () => pick(n); $("#items").append(b); });
$("#f-custom").onchange = e => { const v = e.target.value.trim(); if (v) pick(v); };
$("#f-date").onchange = load;
function pick(n) { item = n; ls.set("item", n); document.querySelectorAll("#items button").forEach(b => b.setAttribute("aria-pressed", b.dataset.n === n)); load(); }
const title = () => item === "참석자 명단" ? "참석자 명단" : `${item} 지급대장`;

async function load() {
  if (!item) return;
  $("#t-item").textContent = `${title()} · ${$("#f-date").value}`;
  $("#b-sign").disabled = $("#b-pdf").disabled = false;
  const { data, error } = await sb.from("ppe_issue").select("*").eq("item", item).eq("issue_date", $("#f-date").value).order("id");
  if (error) return toast("불러오지 못했습니다: " + error.message);
  rows = data; renderRows(); loadHist();
}
function renderRows() {
  $("#t-cnt").textContent = rows.length ? `${rows.length}명` : "";
  $("#empty").hidden = rows.length > 0;
  $("#tbl tbody").innerHTML = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.team)}</td><td>${esc(r.name)}${r.qty > 1 ? ` ×${r.qty}` : ""}</td><td><img src="${r.sign}" alt="서명"></td><td class="muted small">${new Date(r.created_at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}</td><td><button class="btn sm danger" data-rm="${r.id}">삭제</button></td></tr>`).join("");
}
$("#tbl").onclick = async e => {
  const b = e.target.closest("[data-rm]"); if (!b) return;
  if (!confirm("이 서명을 지울까요?")) return;
  const { error } = await sb.from("ppe_issue").delete().eq("id", b.dataset.rm);
  if (error) return toast("삭제 실패: " + error.message);
  rows = rows.filter(r => r.id != b.dataset.rm); renderRows(); toast("지웠습니다");
};
async function loadHist() {
  const { data } = await sb.from("ppe_issue").select("item,issue_date").order("issue_date", { ascending: false }).limit(2000);
  const m = new Map(); (data || []).forEach(r => { const k = r.issue_date + "|" + r.item; m.set(k, (m.get(k) || 0) + 1); });
  $("#hist").innerHTML = m.size ? `<div class="hist">${[...m].slice(0, 60).map(([k, n]) => { const [d, it] = k.split("|"); return `<button data-d="${d}" data-i="${esc(it)}">${d.slice(2)} ${esc(it)} · ${n}명</button>`; }).join("")}</div>` : "아직 없습니다.";
  $("#hist").querySelectorAll("button").forEach(b => b.onclick = () => { $("#f-date").value = b.dataset.d; pick(b.dataset.i); window.scrollTo({ top: 0, behavior: "smooth" }); });
}

/* ── 서명 화면 ── */
const pad = $("#pad"), g = pad.getContext("2d"); let drawing = false, inked = false, last = null;
function sizePad() {
  const r = pad.getBoundingClientRect(), k = devicePixelRatio || 1;
  pad.width = Math.round(r.width * k); pad.height = Math.round(r.height * k);
  g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = "round"; g.strokeStyle = "#111"; g.lineWidth = 3.2;
  inked = false; $("#ph").hidden = false;
}
const pos = e => { const r = pad.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
pad.addEventListener("pointerdown", e => { e.preventDefault(); pad.setPointerCapture(e.pointerId); drawing = true; last = pos(e); g.beginPath(); g.arc(last[0], last[1], 1.4, 0, 7); g.fillStyle = "#111"; g.fill(); inked = true; $("#ph").hidden = true; });
pad.addEventListener("pointermove", e => { if (!drawing) return; e.preventDefault(); const p = pos(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; });
["pointerup", "pointercancel", "pointerleave"].forEach(t => pad.addEventListener(t, () => drawing = false));
// 서명 영역만 잘라서 작은 PNG 로
function signPng() {
  const W = pad.width, H = pad.height, d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0 || y1 <= y0) return null;
  const m = 8; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
  const w = x1 - x0, h = y1 - y0, s = Math.min(1, 420 / w, 170 / h), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext("2d").drawImage(pad, x0, y0, w, h, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}
function teamsList() { const t = ls.get("teams", []); $("#teams").innerHTML = t.map(x => `<option value="${esc(x)}">`).join(""); }
$("#b-sign").onclick = () => {
  $("#signer").hidden = false; document.body.style.overflow = "hidden";
  $("#s-title").textContent = title(); $("#s-cnt").textContent = `${rows.length}명 서명`;
  $("#s-team").value = ls.get("lastTeam", ""); $("#s-name").value = ""; $("#s-qty").value = 1; teamsList();
  requestAnimationFrame(() => { sizePad(); ($("#s-team").value ? $("#s-name") : $("#s-team")).focus(); });
  history.pushState({ sign: 1 }, "");
};
function closeSigner() { $("#signer").hidden = true; document.body.style.overflow = ""; }
$("#s-close").onclick = () => history.back();
addEventListener("popstate", () => { if (!$("#signer").hidden) closeSigner(); });
addEventListener("resize", () => { if (!$("#signer").hidden && !inked) sizePad(); });
$("#s-clear").onclick = sizePad;
$("#s-ok").onclick = async () => {
  const team = $("#s-team").value.trim(), name = $("#s-name").value.trim(), qty = Math.max(1, +$("#s-qty").value || 1);
  if (!name) { toast("성명을 적어 주세요"); return $("#s-name").focus(); }
  const sign = inked && signPng(); if (!sign) return toast("서명을 해 주세요");
  const b = $("#s-ok"); b.disabled = true;
  const { data, error } = await sb.from("ppe_issue").insert({ item, issue_date: $("#f-date").value, team, name, qty, sign }).select().single();
  b.disabled = false;
  if (error) return toast("저장 실패: " + error.message);
  rows.push(data); renderRows();
  ls.set("lastTeam", team); if (team) ls.set("teams", [team, ...ls.get("teams", []).filter(x => x !== team)].slice(0, 12));
  toast(`${name} 서명 완료 (${rows.length}명)`); $("#s-cnt").textContent = `${rows.length}명 서명`;
  $("#s-name").value = ""; $("#s-qty").value = 1; sizePad(); $("#s-name").focus();
};

/* ── PDF: 원청 양식 그대로 (A4 세로, 위 날짜, 제목 줄, 팀명/성명/서명 × 2, 17줄) ── */
const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
async function pagePng(list, pno, total) {
  const W = 1240, H = 1754, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = "#000"; x.strokeStyle = "#000";
  const F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', L = 92, R = W - 92, top = 170;
  const [y, m, d] = $("#f-date").value.split("-");
  x.font = `500 30px ${F}`; x.textAlign = "right"; x.textBaseline = "middle"; x.fillText(`${y}년  ${m}월  ${d}일`, R, 120);
  const rowsN = 17, titleH = 110, headH = 66, rowH = Math.floor((H - top - 110 - titleH - headH) / rowsN);
  const half = (R - L) / 2, cw = [half * .3, half * .3, half * .4], xs = [L, L + cw[0], L + cw[0] + cw[1], L + half, L + half + cw[0], L + half + cw[0] + cw[1], R];
  const yT = top, yH = yT + titleH, y0 = yH + headH, yE = y0 + rowH * rowsN;
  x.lineWidth = 3; x.strokeRect(L, yT, R - L, yE - yT); x.lineWidth = 1.6;
  x.beginPath(); x.moveTo(L, yH); x.lineTo(R, yH); x.moveTo(L, y0); x.lineTo(R, y0);
  for (let i = 1; i <= rowsN; i++) { x.moveTo(L, y0 + rowH * i); x.lineTo(R, y0 + rowH * i); }
  xs.slice(1, 6).forEach((cx, i) => { x.moveTo(cx, yH); x.lineTo(cx, yE); }); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.moveTo(L + half, yH); x.lineTo(L + half, yE); x.stroke();
  x.textAlign = "center"; x.font = `800 46px ${F}`; x.fillText(title(), (L + R) / 2, yT + titleH / 2);
  x.font = `700 28px ${F}`; ["팀명", "성명", "서명", "팀명", "성명", "서명"].forEach((t, i) => x.fillText(t, (xs[i] + xs[i + 1]) / 2, yH + headH / 2));
  for (let k = 0; k < list.length; k++) {
    const r = list[k], col = k < rowsN ? 0 : 1, ri = k % rowsN, cy = y0 + rowH * ri + rowH / 2, b = col * 3;
    const fit = (t, w, size) => { x.font = `500 ${size}px ${F}`; while (x.measureText(t).width > w - 14 && size > 14) { size -= 1; x.font = `500 ${size}px ${F}`; } x.fillText(t, 0, 0); };
    x.save(); x.translate((xs[b] + xs[b + 1]) / 2, cy); fit(r.team || "", cw[0], 26); x.restore();
    x.save(); x.translate((xs[b + 1] + xs[b + 2]) / 2, cy); fit(r.name + (r.qty > 1 ? ` (${r.qty})` : ""), cw[1], 28); x.restore();
    const im = await loadImg(r.sign);
    if (im) { const bw = cw[2] - 16, bh = rowH - 10, s = Math.min(bw / im.width, bh / im.height); x.drawImage(im, xs[b + 2] + (cw[2] - im.width * s) / 2, cy - im.height * s / 2, im.width * s, im.height * s); }
  }
  if (total > 1) { x.font = `400 22px ${F}`; x.fillStyle = "#555"; x.fillText(`${pno} / ${total}`, W / 2, H - 60); }
  return c.toDataURL("image/jpeg", 0.92);
}
$("#b-pdf").onclick = async () => {
  if (!window.jspdf) return toast("PDF 도구를 불러오지 못했습니다. 새로고침 해 보세요.");
  const list = rows.length ? rows : [];
  const b = $("#b-pdf"); b.disabled = true; b.textContent = "만드는 중…";
  try {
    const pdf = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), per = 34, pages = Math.max(1, Math.ceil(list.length / per));
    for (let p = 0; p < pages; p++) { if (p) pdf.addPage(); pdf.addImage(await pagePng(list.slice(p * per, p * per + per), p + 1, pages), "JPEG", 0, 0, 210, 297); }
    const name = `${title()}_${$("#f-date").value.replace(/-/g, "").slice(2)}.pdf`;
    const blob = pdf.output("blob"), file = new File([blob], name, { type: "application/pdf" });
    if (/Mobi|Android|iPhone/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`PDF ${pages}장을 만들었습니다`);
  } catch (e) { toast("PDF 실패: " + e.message); }
  finally { b.disabled = false; b.textContent = "📄 PDF 만들기"; }
};

if (item) pick(item); else loadHist();
