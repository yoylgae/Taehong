// AI 도우미 (사진 위험요인 분석 · 법령 질문)
// - 접속 비밀번호(middleware.js)를 통과한 요청만 여기까지 옴
// - 사진 분석: Vercel 환경변수 GEMINI_API_KEY 가 있으면 Google Gemini(무료 등급 가능)를 먼저 씀
// - 그 밖에: ANTHROPIC_API_KEY 가 있으면 Anthropic 직접, 없으면 Vercel AI Gateway(프로젝트 OIDC 토큰)
export const config = { maxDuration: 120 };

const MODEL_DIRECT = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MODEL_GATEWAY = process.env.AI_GATEWAY_MODEL || "anthropic/claude-sonnet-5.5";

async function claude(req, body) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (key) {
    return fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL_DIRECT, ...body }),
    });
  }
  const tok = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || req.headers["x-vercel-oidc-token"];
  if (!tok) return new Response(JSON.stringify({ error: { message: "AI 연결 키가 없습니다 (ANTHROPIC_API_KEY 또는 AI Gateway)" } }), { status: 501 });
  return fetch("https://ai-gateway.vercel.sh/v1/messages", {
    method: "POST",
    headers: { authorization: "Bearer " + tok, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL_GATEWAY, ...body }),
  });
}

// Gemini: 한도 초과(429)·모델 없음(404)이면 다음 모델로
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash,gemini-3.5-flash-lite").split(",").map(s => s.trim()).filter(Boolean);
const GEMINI_KEY = process.env.GEMINI_API_KEY || process.env.EMINI_API_KEY; // 대시보드 입력 시 G 가 빠진 이름도 받음
const tried = [];
async function gemini(parts) {
  let last = ""; tried.length = 0;
  const t0 = Date.now();
  for (const [k, m] of GEMINI_MODELS.entries()) {
    const left = 110000 - (Date.now() - t0); if (left < 8000) break;
    const lastOne = k === GEMINI_MODELS.length - 1;
    let r;
    try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": GEMINI_KEY, "content-type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2, maxOutputTokens: 4000 } }),
      signal: AbortSignal.timeout(lastOne ? left : Math.min(45000, left - 5000)),
    }); } catch (e) { last = `${m}: 응답 지연`; tried.push(last); continue; }
    const j = await r.json().catch(() => ({}));
    if (r.ok) return { text: (j.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join(""), model: m, tried: [...tried] };
    last = `${m}: ${j?.error?.message || r.status}`; tried.push(last.slice(0, 200));
    if (![404, 429, 500, 503].includes(r.status)) break;
  }
  throw new Error("Gemini 오류 — " + last);
}

const PHOTO_PROMPT = (ctx) => `당신은 반도체 공장(FAB) 지원시설 건설현장의 경력 많은 안전관리자입니다. 공종: 가설전기(MESH·접지, 임시동력·ELP배관, 분전반, 케이블 포설·단말, 철거).
첨부한 현장 사진에서 산업재해로 이어질 수 있는 위험요인을 찾아 아래 JSON 형식으로만 답하세요. 설명 문장이나 마크다운 없이 JSON만 출력합니다.
${ctx ? `\n[현장 정보]\n${ctx}\n` : ""}
규칙
- 사진에서 실제로 보이는 것만 근거로 씁니다. 보이지 않거나 확실하지 않은 것은 hazards 에 넣지 말고 uncertain 에 씁니다.
- 보호구 판단(오탐 금지): 근로자마다 먼저 실제로 보이는 보호구를 확인합니다. 안전모·안전화·안전대·장갑은 해당 신체 부위가 선명하게 보이고 미착용이 분명할 때만 지적합니다. 발·머리·허리가 가려졌거나 작거나 흐리면 착용한 것으로 보고 지적하지 않습니다(필요하면 uncertain 에만 씀). 작업화처럼 보이는 신발은 안전화로 봅니다. 사람이 없는 사진에서는 보호구를 지적하지 않습니다.
- 확신도: 각 위험요인에 confidence(0~1)를 적고, 0.7 미만이면 hazards 가 아니라 uncertain 에 넣습니다. 개수를 채우려고 억지로 찾지 않습니다. 위험이 없으면 hazards 는 빈 배열입니다.
- 대표 위험: 안전대(생명줄) 미체결이 분명한 고소작업, 개구부·단부 덮개/난간 없음, 사다리·말비계 부적정 사용, 장비 작업반경 내 근로자·유도원 미배치, 자재 적재 불량·낙하 우려, 충전부 노출·분전반 문 열림·피복 손상 케이블, 통로 위 케이블 발걸림, 화기작업 소화기·불티방지 미비, 정리정돈 불량 등.
- photo: 위험요인이 보이는 사진 번호(첫 사진 0, 둘째 1 …).
- box: 위험요인이 보이는 사진 영역을 [x1,y1,x2,y2] (사진 왼쪽 위 0, 오른쪽 아래 1000 기준 정수)로 적습니다. 위치를 특정하기 어려우면 null.
- law: 관련 규정을 확실히 아는 경우에만 "산업안전보건기준에 관한 규칙 제○조(조문 제목)"처럼 적고, 확실하지 않으면 "확인 필요"라고 적습니다. 조문 번호를 지어내지 않습니다.
- severity: 상(중대재해 가능·즉시 작업중지), 중(즉시 시정), 하(개선 권고)
- 말투는 지적서에 그대로 쓸 수 있게 간결한 문어체로 씁니다.

{
 "scene": "사진에 보이는 작업 상황 한 줄",
 "hazards": [ { "photo": 0, "title": "짧은 제목", "category": "추락|낙하|전도|감전|협착|충돌|화재|붕괴|근골격|기타", "severity": "상|중|하", "where": "사진 속 위치", "box": [0,0,0,0], "confidence": 0.9, "evidence": "사진에서 보이는 근거", "law": "...", "action": "즉시 조치", "improve": "재발방지 개선대책" } ],
 "good": ["잘 지켜지고 있는 점"],
 "uncertain": ["사진만으로 판단이 어려운 점"]
}`;

const LAW_SYSTEM = `당신은 한국 건설현장 안전보건 법령 도우미입니다. 사용자는 SK에코플랜트 협력사(가설전기) 안전관리자와 근로자입니다.
- 산업안전보건법·시행령·시행규칙, 산업안전보건기준에 관한 규칙, 고용노동부 고시·지침, KOSHA GUIDE 를 근거로 답합니다.
- 반드시 web_search 로 국가법령정보센터(law.go.kr) 등 원문을 확인한 뒤, 근거 조문을 "법령명 제○조(제목) 제○항"처럼 정확히 적습니다. 확인하지 못한 조문 번호는 쓰지 말고 "원문 확인 필요"라고 적습니다.
- 수치 기준(폭·높이·농도·풍속·시간 등)은 원문 그대로 씁니다.
- 현장 원청 기준이 법보다 엄격할 수 있다는 점을 필요하면 짧게 덧붙입니다.
- 한국어로, 짧고 분명하게: ① 결론(기준) ② 근거 조문 ③ 현장 적용 팁 순서. 마크다운 제목(#)은 쓰지 않고, 굵게(**)는 핵심 수치에만 씁니다.
- 법률 자문이 아니며 최종 판단은 원문 확인이 필요하다는 점을 마지막 한 줄로 적습니다.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  let body = req.body; if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
  const task = body?.task;
  // skeprules.vercel.app(비밀번호 없는 공개 주소)에서는 사진 분석만 허용
  if (String(req.headers["x-forwarded-host"] || req.headers.host || "").startsWith("skeprules") && task !== "photo") return res.status(403).json({ error: "허용되지 않은 요청" });
  try {
    if (task === "gmodels" && GEMINI_KEY) { // 이 키로 쓸 수 있는 Gemini 모델 이름 (진단용)
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": GEMINI_KEY } });
      const j = await r.json();
      return res.status(200).json({ models: (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes("generateContent")).map(m => m.name.replace("models/", "")), err: j.error?.message });
    }
    if (task === "photo") {
      const imgs = (body.images || []).slice(0, 3).filter(s => typeof s === "string" && s.startsWith("data:image/"));
      if (!imgs.length) return res.status(400).json({ error: "사진이 없습니다" });
      if (GEMINI_KEY) {
        const parts = imgs.map(d => { const [h, b64] = d.split(","); return { inline_data: { mime_type: h.slice(5, h.indexOf(";")), data: b64 } }; });
        parts.push({ text: PHOTO_PROMPT(String(body.context || "").slice(0, 600)) + "\n\n(좌표 표기: 각 위험요인에 box 대신 box_2d 를 [ymin, xmin, ymax, xmax] 0~1000 정수로 적어도 됩니다.)" });
        const g = await gemini(parts);
        let out; try { const t = g.text.trim().replace(/^```(json)?/, "").replace(/```$/, ""); out = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1)); } catch { return res.status(502).json({ error: "AI 답을 읽지 못했습니다", raw: g.text.slice(0, 2000) }); }
        for (const h of out.hazards || []) if (!Array.isArray(h.box) && Array.isArray(h.box_2d) && h.box_2d.length === 4) { const [y1, x1, y2, x2] = h.box_2d; h.box = [x1, y1, x2, y2]; }
        const low = (out.hazards || []).filter(h => typeof h.confidence === "number" && h.confidence < 0.7);
        if (low.length) { out.hazards = out.hazards.filter(h => !low.includes(h)); out.uncertain = [...(out.uncertain || []), ...low.map(h => `${h.title} (확신 낮음)`)]; }
        out.model = g.model; if (g.tried.length) out.tried = g.tried;
        return res.status(200).json(out);
      }
      const content = imgs.map(d => { const [h, b64] = d.split(","); return { type: "image", source: { type: "base64", media_type: h.slice(5, h.indexOf(";")), data: b64 } }; });
      content.push({ type: "text", text: PHOTO_PROMPT(String(body.context || "").slice(0, 600)) });
      const r = await claude(req, { max_tokens: 4000, messages: [{ role: "user", content }, { role: "assistant", content: "{" }] });
      const j = await r.json();
      if (!r.ok) return res.status(502).json({ error: j?.error?.message || `AI ${r.status}` });
      const txt = "{" + (j.content || []).map(c => c.text || "").join("");
      let out; try { out = JSON.parse(txt.slice(0, txt.lastIndexOf("}") + 1)); } catch { return res.status(502).json({ error: "AI 답을 읽지 못했습니다", raw: txt.slice(0, 2000) }); }
      return res.status(200).json(out);
    }
    if (task === "law") {
      const msgs = (body.messages || []).slice(-12).map(m => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 4000) })).filter(m => m.content);
      if (!msgs.length || msgs[msgs.length - 1].role !== "user") return res.status(400).json({ error: "질문이 없습니다" });
      const tools = [{ type: "web_search_20250305", name: "web_search", max_uses: 4, allowed_domains: ["law.go.kr", "moel.go.kr", "kosha.or.kr"] }];
      let r = await claude(req, { max_tokens: 2500, system: LAW_SYSTEM, messages: msgs, tools });
      let j = await r.json(), searched = true;
      if (!r.ok && /tool|web_search|unsupported|invalid/i.test(j?.error?.message || "")) { // 검색 도구를 못 쓰는 연결이면 검색 없이
        r = await claude(req, { max_tokens: 2500, system: LAW_SYSTEM + "\n(이번 답변은 원문 검색을 할 수 없습니다. 조문 번호는 확실한 것만 쓰고 나머지는 '원문 확인 필요'로 표시하세요.)", messages: msgs });
        j = await r.json(); searched = false;
      }
      if (!r.ok) return res.status(502).json({ error: j?.error?.message || `AI ${r.status}` });
      const text = (j.content || []).filter(c => c.type === "text").map(c => c.text).join("").trim();
      const links = []; const seen = new Set();
      for (const c of j.content || []) {
        for (const ci of c.citations || []) if (ci.url && !seen.has(ci.url)) { seen.add(ci.url); links.push({ url: ci.url, title: ci.title || ci.url }); }
        if (c.type === "web_search_tool_result" && Array.isArray(c.content)) for (const s of c.content) if (s.url && !seen.has(s.url) && links.length < 8) { seen.add(s.url); links.push({ url: s.url, title: s.title || s.url }); }
      }
      return res.status(200).json({ text, links, searched });
    }
    if (task === "cad" || task === "sheet") { // S-n CAD · S-n 시트 AI 도우미: 도구 호출(tool_use)은 브라우저가 실행하고 결과를 다시 보냄
      const okBlock = b => b && typeof b === "object" && ["text", "tool_use", "tool_result"].includes(b.type);
      const msgs = (body.messages || []).slice(-40).map(m => ({ role: m.role === "assistant" ? "assistant" : "user",
        content: typeof m.content === "string" ? m.content.slice(0, 30000) : (Array.isArray(m.content) ? m.content.filter(okBlock).slice(0, 40) : "") }))
        .filter(m => m.content && m.content.length);
      if (!msgs.length || msgs[0].role !== "user") return res.status(400).json({ error: "요청이 없습니다" });
      const tools = (body.tools || []).slice(0, 16).filter(t => t && /^[a-z_]{1,40}$/.test(t.name))
        .map(t => ({ name: t.name, description: String(t.description || "").slice(0, 1500), input_schema: t.input_schema || { type: "object", properties: {} } }));
      const r = await claude(req, { max_tokens: 8000, system: String(body.system || "").slice(0, 12000), messages: msgs, ...(tools.length ? { tools } : {}) });
      const j = await r.json();
      if (!r.ok) return res.status(502).json({ error: j?.error?.message || `AI ${r.status}` });
      return res.status(200).json({ content: j.content || [], stop_reason: j.stop_reason });
    }
    return res.status(400).json({ error: "알 수 없는 요청" });
  } catch (e) {
    return res.status(502).json({ error: String(e.message || e) });
  }
}
