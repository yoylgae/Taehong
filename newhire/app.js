// 신규채용자 관리 (S-on, 비밀번호 보호) — skeprules 제출본 열람·처리 현황·원청 양식 인쇄·명단 엑셀
import { sb, esc, toast } from "../lib/db.js";
import { PLEDGE, MSDS, PPE } from "../rules/newhire.js";
const $ = s => document.querySelector(s);
const ST = [["edu", "신규교육", "ck"], ["msds", "MSDS", "ck"], ["checkup", "건강검진", ["미정", "예약", "완료", "제외(단기)"]], ["ppe", "보호구", "ck"], ["ansim", "안심앱", "ck"], ["seis", "출입등록", "ck"]];
let rows = [], code = "";

async function loadCode() {
  const { data, error } = await sb.from("newhire_settings").select("code").eq("id", 1).single();
  if (error) { $("#code").textContent = "오류"; return; }
  code = data.code; $("#code").textContent = code;
  try { const q = qrcode(0, "M"); q.addData("https://skeprules.vercel.app/?tab=new"); q.make(); $("#qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2 }); } catch {}
}
$("#b-code").onclick = async () => {
  const n = prompt("새 현장 코드 (숫자 4~8자리)", String(Math.floor(1000 + Math.random() * 9000)));
  if (!n) return; if (!/^\d{4,8}$/.test(n)) return toast("숫자 4~8자리로 넣어 주세요");
  const { error } = await sb.from("newhire_settings").update({ code: n }).eq("id", 1);
  if (error) return toast("저장 실패: " + error.message); code = n; $("#code").textContent = n; toast("코드를 바꿨습니다");
};
$("#b-share").onclick = () => {
  const t = `[신규채용자 서약서·건강문진 작성 안내]\n1. 휴대폰으로 https://skeprules.vercel.app/?tab=new 접속\n2. 현장 코드 ${code} 입력\n3. 인적사항 → 서약 → 동의 → 건강문진 → 근골격계 → 보호구·서명 순서로 작성 후 제출\n※ 작성한 내용은 현장 안전관리자만 봅니다.`;
  navigator.clipboard?.writeText(t).then(() => toast("복사했습니다 — 카톡에 붙여넣으세요"), () => prompt("복사해서 쓰세요", t));
};

async function load() {
  let q = sb.from("newhire").select("id,created_at,name,company,job,birth,phone,data,status,memo").order("created_at", { ascending: false }).limit(1000);
  const days = +$("#f-range").value; if (days) q = q.gte("created_at", new Date(Date.now() - days * 864e5).toISOString());
  const { data, error } = await q;
  if (error) { $("#tbl tbody").innerHTML = `<tr><td colspan="12" class="err">불러오지 못했습니다: ${esc(error.message)}</td></tr>`; return; }
  rows = data; render();
}
function flags(r) {
  const d = r.data || {}, f = [];
  if (d.age >= 65) f.push(["65세↑", ""]); else if (d.age >= 60) f.push(["60세↑", "y"]);
  const hiBp = (+d.bp_sys >= 145) || (+d.bp_dia >= 100) || (d.cardio || []).includes("고혈압");
  if (hiBp) f.push(["고혈압", ""]);
  const cv = (d.cardio || []).filter(x => x !== "없음" && x !== "고혈압"); if (cv.length) f.push([cv.slice(0, 2).join("·"), ""]);
  if (d.pain_yn === "예") f.push(["통증", "y"]);
  if ((d.msk || []).some(x => x !== "없음")) f.push(["근골격", "y"]);
  if (d.foreign === "예") f.push(["외국인", "b"]);
  if (d.avoid === "있음") f.push(["피할작업", "y"]);
  if (d.c_privacy === "동의 안함" || d.c_sensitive === "동의 안함") f.push(["동의거부", "b"]);
  return f;
}
const stVal = (r, k) => { const s = r.status || {}; if (k in s) return s[k]; if (k === "msds") return !!r.data?.msds; if (k === "ppe") return (r.data?.ppe || []).length > 0; return k === "checkup" ? "미정" : false; };
const done = r => ST.every(([k, , t]) => t === "ck" ? stVal(r, k) : stVal(r, k) !== "미정");
function render() {
  const kw = $("#q").value.trim(), todo = $("#f-todo").checked;
  const list = rows.filter(r => (!kw || `${r.name} ${r.company} ${r.job}`.includes(kw)) && (!todo || !done(r)));
  $("#sum").textContent = `${list.length}명 · 처리 끝 ${list.filter(done).length}명`;
  $("#tbl tbody").innerHTML = list.length ? list.map(r => {
    const d = r.data || {}, dt = new Date(r.created_at);
    return `<tr data-id="${r.id}" class="${done(r) ? "done" : ""}"><td>${dt.getMonth() + 1}/${dt.getDate()}</td>
      <td class="nm"><b>${esc(r.name)}</b><small>${esc(r.phone)}</small></td><td>${esc(r.company)}<br><span class="muted small">${esc(r.job)}</span></td><td>${d.age ?? "-"}</td>
      <td>${flags(r).map(([t, c]) => `<span class="flag ${c}">${esc(t)}</span>`).join("") || '<span class="muted small">-</span>'}</td>
      ${ST.map(([k, , t]) => `<td>${t === "ck" ? `<input type="checkbox" data-s="${k}" ${stVal(r, k) ? "checked" : ""}>` : `<select data-s="${k}">${t.map(o => `<option ${stVal(r, k) === o ? "selected" : ""}>${o}</option>`).join("")}</select>`}</td>`).join("")}
      <td><button class="btn sm" data-x="print">🖨 서류</button> <button class="btn sm danger" data-x="del">삭제</button></td></tr>`;
  }).join("") : `<tr><td colspan="12" class="muted" style="text-align:center;padding:30px">아직 제출한 사람이 없습니다. 위 코드와 주소를 신규 근로자에게 알려 주세요.</td></tr>`;
}
$("#tbl").addEventListener("change", async e => {
  const i = e.target.closest("[data-s]"); if (!i) return;
  const r = rows.find(x => x.id == i.closest("tr").dataset.id), v = i.type === "checkbox" ? i.checked : i.value;
  const status = { ...(r.status || {}), [i.dataset.s]: v };
  const { error } = await sb.from("newhire").update({ status }).eq("id", r.id);
  if (error) return toast("저장 실패: " + error.message);
  r.status = status; i.closest("tr").classList.toggle("done", done(r)); $("#sum").textContent = $("#sum").textContent.replace(/처리 끝 \d+/, "처리 끝 " + rows.filter(done).length);
});
$("#tbl").addEventListener("click", async e => {
  const b = e.target.closest("[data-x]"); if (!b) return;
  const r = rows.find(x => x.id == b.closest("tr").dataset.id);
  if (b.dataset.x === "del") {
    if (!confirm(`${r.name}님의 서약서·건강문진 기록을 완전히 지울까요? 되돌릴 수 없습니다.`)) return;
    const { error } = await sb.from("newhire").delete().eq("id", r.id); if (error) return toast("삭제 실패: " + error.message);
    rows = rows.filter(x => x !== r); render(); toast("지웠습니다");
  }
  if (b.dataset.x === "print") printForm(r.id);
});
["#q", "#f-todo"].forEach(s => $(s).oninput = render); $("#f-range").onchange = load;

/* 원청 양식 모양으로 인쇄 (서명 포함) */
async function printForm(id) {
  const { data: r, error } = await sb.from("newhire").select("*").eq("id", id).single(); if (error) return toast(error.message);
  const d = r.data || {}, D = new Date(d.submitted || r.created_at), ymd = `${D.getFullYear()}년 ${D.getMonth() + 1}월 ${D.getDate()}일`;
  const b = r.birth ? r.birth.split("-") : ["", "", ""], sg = `<img src="${r.sign}" alt="서명">`, j = a => (a || []).join(", ") || "-";
  const yn = (v, o) => v === o ? "■" : "□";
  $("#print").innerHTML = `
  <div class="pg"><h2>신규채용자 안전준수서약서 및 건강문진표</h2>
   <h3>1. 인적사항</h3><table><tr><th>성명</th><td>${esc(r.name)}</td><th>생년월일</th><td>${b[0]}년 ${b[1]}월 ${b[2]}일</td><th>나이</th><td>${d.age ?? ""}세</td><th>혈액형</th><td>${esc(d.blood || "")}형</td></tr>
    <tr><th>주소</th><td colspan="5">${esc(d.addr || "")}</td><th>본인 연락처</th><td>${esc(r.phone)}</td></tr>
    <tr><th>가족/연락처</th><td>${esc(d.fam_name || "")}</td><th>가족 연락처</th><td colspan="3">${esc(d.fam_phone || "")}</td><th>관계</th><td>${esc(d.fam_rel || "")}</td></tr>
    <tr><th>기초안전보건교육 이수일</th><td>${esc(d.basic_edu || "")}</td><th>직종</th><td colspan="3">${esc(r.job)}</td><th>과거 산재</th><td>${esc(d.injury || "")}</td></tr></table>
   ${d.foreign === "예" ? `<h3>1-1. 외국인 근로자</h3><table><tr><th>국적</th><td>${esc(d.nation || "")}</td><th>비자</th><td>${esc(d.visa || "")}</td><th>건설업 취업인정증</th><td>${esc(d.permit || "")}</td></tr></table>` : ""}
   <h3>2. 안전보건교육 및 준수서약서</h3><ol>${PLEDGE.map(x => `<li>${esc(x)}</li>`).join("")}</ol><div>※ 위 준수 사항을 위반하여 재해 발생 시, 당사 『사고발생시 제재기준 매뉴얼』에 따라 회사의 조치를 따릅니다. ${d.pledge ? "■ 확인" : "□"}</div>
   <h3>3. 물질안전보건교육 (MSDS)</h3><div>${MSDS.items.map(x => "○ " + esc(x)).join("  ")}<br>해당 물질: ${esc(MSDS.subs)} — 교육 이수 ${d.msds ? "■" : "□"}</div>
   <h3>4. 개인보호구 지급 현황</h3><table><tr><th>보호구</th>${PPE.map(x => `<th>${x}</th>`).join("")}<th>기타</th></tr><tr><th>지급 확인</th>${PPE.map(x => `<td class="sg">${(d.ppe || []).includes(x) ? sg : ""}</td>`).join("")}<td>${esc(d.ppe_etc || "")}</td></tr></table>
   <p>상기 본인은 신규채용자 안전보건교육을 수강하였으며, 현장에서 작업 중 산업안전보건법에 의거한 안전규정 및 당사 안전수칙을 준수할 것을 서약합니다.</p>
   <table><tr><th>일자</th><td>${ymd}</td><th>회사명</th><td>${esc(r.company)}</td><th>성명</th><td>${esc(r.name)}</td><th>서명</th><td class="sg">${sg}</td></tr></table>
   <h3>개인정보 수집·활용 동의</h3><table><tr><th>응급처치(수혈 등) 고지 동의</th><td>${d.c_transfusion ? "■ 동의" : "□"}</td><th>개인정보 수집·활용</th><td>${yn(d.c_privacy, "동의함")} 동의함 ${yn(d.c_privacy, "동의 안함")} 동의 안함</td></tr>
    <tr><th>제3자 제공</th><td>${yn(d.c_third, "동의함")} 동의함 ${yn(d.c_third, "동의 안함")} 동의 안함</td><th>민감정보 수집·이용</th><td>${yn(d.c_sensitive, "동의함")} 동의함 ${yn(d.c_sensitive, "동의 안함")} 동의 안함</td></tr>
    <tr><th>동의자</th><td>${esc(r.name)}</td><th>서명</th><td class="sg">${sg}</td></tr></table></div>
  <div class="pg"><h2>근로자 건강 문진표</h2>
   <table><tr><th>성명</th><td>${esc(r.name)}</td><th>혈액형</th><td>${esc(d.blood || "")}</td><th>혈압(최고/최저)</th><td>${esc(d.bp_sys || "")} / ${esc(d.bp_dia || "")} mmHg</td></tr>
    <tr><th>뇌심혈관계</th><td colspan="3">${j(d.cardio)} ${esc(d.cardio_etc || "")}</td><th>약물</th><td>${esc(d.cardio_med || "")}</td></tr>
    <tr><th>근골격계</th><td colspan="3">${j(d.msk)} ${esc(d.msk_etc || "")}</td><th>약물</th><td>${esc(d.msk_med || "")}</td></tr>
    <tr><th>호흡기·이비인후과</th><td colspan="3">${j(d.resp)} ${esc(d.resp_etc || "")}</td><th>약물</th><td>${esc(d.resp_med || "")}</td></tr>
    <tr><th>그 외 질환</th><td colspan="3">${esc(d.other_dis || "없음")}</td><th>약물</th><td>${esc(d.other_med || "")}</td></tr>
    <tr><th>음주</th><td colspan="5">1주일 평균 ${esc(d.drink || "")} ${d.drink_amt ? " · 1회 " + esc(d.drink_amt) : ""}</td></tr>
    <tr><th>흡연</th><td colspan="5">${esc(d.smoke || "")}${d.smoke === "흡연" ? ` (총 ${esc(d.smoke_y || "")}년, 하루 ${esc(d.smoke_n || "")}개비)` : ""}</td></tr>
    <tr><th>피하고 싶은 작업</th><td colspan="5">${d.avoid === "있음" ? `작업: ${esc(d.avoid_work || "")} / 사유: ${esc(d.avoid_why || "")}` : "없음"}</td></tr></table>
   <p class="right">본인의 문진표 작성이 사실과 틀림없음을 확인합니다. ${ymd} &nbsp; 성명 ${esc(r.name)} <span class="sg">${sg}</span></p>
   <h2 style="margin-top:20px">근골격계질환 증상조사표</h2>
   <table><tr><th>성명</th><td>${esc(r.name)}</td><th>생년월일</th><td>${esc(r.birth || "")}</td><th>나이</th><td>${d.age ?? ""}세</td><th>성별</th><td>${esc(d.gender || "")}</td></tr>
    <tr><th>소속</th><td colspan="3">${esc(r.company)}</td><th>직종</th><td colspan="3">${esc(r.job)}</td></tr>
    <tr><th>현재 작업</th><td colspan="7">${esc(d.work_now || "")}</td></tr>
    <tr><th>건설업 총경력</th><td>${esc(d.career_all || "")}년</td><th>현 사업장</th><td>${esc(d.career_site || "")}년</td><th>1일 근무</th><td>${esc(d.work_h || "")}시간</td><th>휴식</th><td>${esc(d.rest || "")}</td></tr>
    <tr><th>1) 여가·취미</th><td colspan="7">${j(d.hobby)} ${esc(d.hobby_etc || "")}</td></tr>
    <tr><th>2) 가사노동</th><td colspan="7">${esc(d.housework || "")}</td></tr>
    <tr><th>3) 진단 질병</th><td colspan="7">${esc(d.diag_yn || "")}${d.diag_yn === "예" ? ` — ${j(d.diag)} (${esc(d.diag_state || "")})` : ""}</td></tr>
    <tr><th>4) 과거 상해</th><td colspan="7">${esc(d.hurt_yn || "")}${d.hurt_yn === "예" ? " — " + j(d.hurt) : ""}</td></tr>
    <tr><th>5) 육체적 부담</th><td colspan="7">${esc(d.burden || "")}</td></tr>
    <tr><th>6) 1년 내 통증</th><td colspan="7">${esc(d.pain_yn || "")}${d.pain_yn === "예" ? " — " + j(d.pain) : ""}</td></tr>
    <tr><th>7) 피하고 싶은 작업</th><td colspan="7">${d.avoid === "있음" ? `${esc(d.avoid_work || "")} / 사유: ${esc(d.avoid_why || "")}` : "아니오"}</td></tr></table>
   <p class="right">본인의 문진표 작성이 사실과 틀림없음을 확인합니다. ${ymd} &nbsp; 성명 ${esc(r.name)} <span class="sg">${sg}</span></p></div>`;
  await Promise.all([...document.querySelectorAll("#print img")].map(i => i.complete ? 0 : new Promise(ok => { i.onload = i.onerror = ok; })));
  window.print();
}

/* 명단 엑셀 (신규교육 신청서·출입인원 관리용) */
$("#b-xlsx").onclick = () => {
  if (!window.XLSX) return toast("엑셀 도구를 불러오지 못했습니다");
  const out = rows.map(r => { const d = r.data || {}; return { 제출일: r.created_at.slice(0, 10), 성명: r.name, 회사: r.company, 직종: r.job, 생년월일: r.birth || "", 나이: d.age ?? "", 연락처: r.phone, 혈액형: d.blood || "", 국적: d.foreign === "예" ? d.nation || "외국인" : "한국", 기초교육이수일: d.basic_edu || "", 확인필요: flags(r).map(x => x[0]).join(", "), 신규교육: stVal(r, "edu") ? "O" : "", MSDS교육: stVal(r, "msds") ? "O" : "", 건강검진: stVal(r, "checkup"), 보호구: stVal(r, "ppe") ? "O" : "", 안심앱: stVal(r, "ansim") ? "O" : "", 출입등록: stVal(r, "seis") ? "O" : "" }; });
  const ws = XLSX.utils.json_to_sheet(out), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "신규채용자");
  XLSX.writeFile(wb, `신규채용자_명단_${new Date().toISOString().slice(2, 10).replace(/-/g, "")}.xlsx`);
};

loadCode(); load();
