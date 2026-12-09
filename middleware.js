// 사이트 접속 비밀번호 (Vercel Routing Middleware)
// - 비밀번호는 코드가 아니라 Vercel 환경변수 SITE_PASSWORD 에만 저장
// - 맞게 입력하면 30일 동안 기억(쿠키), 사이드바의 '로그아웃'으로 해제

import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const COOKIE = "pms_gate";
const GCOOKIE = "pms_guest";   // 카카오 게스트 (관리자 승인된 사람만)
const DAYS = 30;

const next = () => new Response(null, { headers: { "x-middleware-next": "1" } });

async function token(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw + "|pms-gate-v1"));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : "";
}

// skeprules.vercel.app: 비밀번호 없이 공개. 단, 법령·원청기준 찾기에 필요한 파일만 열고 S-on 의 다른 화면·API 는 막음
const RULES_OPEN = [/^\/api\/ai$/, /^\/rules\//, /^\/law\/(laws|easy)\.json$/, /^\/lib\/db\.js$/, /^\/config\.js$/, /^\/(logo|logo-mark|favicon)\.png$/];
function rulesHost(request, url) {
  if (url.pathname === "/" || url.pathname === "/index.html")
    return new Response(null, { headers: { "x-middleware-rewrite": new URL("/rules/index.html" + url.search, url).toString() } });
  if (RULES_OPEN.some(r => r.test(url.pathname))) return next();
  const isPage = (request.headers.get("accept") || "").includes("text/html");
  return isPage ? new Response(null, { status: 307, headers: { location: "/" } }) : new Response("Not found", { status: 404 });
}

/* ================= 카카오 게스트 =================
   - Vercel 환경변수 KAKAO_REST_KEY (카카오 REST API 키), 선택 KAKAO_CLIENT_SECRET
   - 게스트 명단은 Supabase site_guests (함수 guest_* 로만 접근, 키 GUEST_GATE_TOKEN)
   - 처음 로그인하면 '승인 대기' → 관리자가 게스트 관리(/guests/)에서 승인              */
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function guestCookie(pw, g) { const body = b64u(JSON.stringify(g)); return body + "." + await hmac(pw + "|guest-v1", body); }
async function readGuest(request, pw) {
  const v = readCookie(request, GCOOKIE); const i = v.lastIndexOf("."); if (i < 1) return null;
  const body = v.slice(0, i); if (await hmac(pw + "|guest-v1", body) !== v.slice(i + 1)) return null;
  try { const g = JSON.parse(unb64u(body)); return g.exp > Date.now() ? g : null; } catch { return null; }
}
async function rpc(fn, args) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST",
    headers: { apikey: SUPABASE_KEY, authorization: "Bearer " + SUPABASE_KEY, "content-type": "application/json" },
    body: JSON.stringify({ p_key: process.env.GUEST_GATE_TOKEN || "", ...args }) });
  if (!r.ok) throw new Error("guest db " + r.status);
  return r.status === 204 ? null : r.json();
}
const json = (o, st = 200, h = {}) => new Response(JSON.stringify(o), { status: st, headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
const kakaoOn = () => !!(process.env.KAKAO_REST_KEY && process.env.GUEST_GATE_TOKEN);
function noticePage(title, msg, st = 200) {
  return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>S-on - ${title}</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font:15px/1.6 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;background:#f5f6fa;color:#1a1d26}.c{max-width:380px;background:#fff;border:1px solid #e6e8ee;border-radius:20px;padding:32px;text-align:center}h1{font-size:20px;margin:0 0 10px;color:#e8650f}a{display:inline-block;margin-top:18px;color:#2563eb}</style></head>
<body><div class="c"><h1>${title}</h1><p>${msg}</p><a href="/">처음 화면으로</a></div></body></html>`, { status: st, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
async function kakaoRoutes(request, url, pw) {
  const back = url.origin + "/__kakao/cb";
  if (url.pathname === "/__kakao") {
    const st = crypto.randomUUID();
    const to = new URL("https://kauth.kakao.com/oauth/authorize");
    to.search = new URLSearchParams({ client_id: process.env.KAKAO_REST_KEY, redirect_uri: back, response_type: "code", state: st }).toString();
    return new Response(null, { status: 302, headers: { location: to.toString(), "set-cookie": `kstate=${st}; Path=/__kakao; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
  }
  // /__kakao/cb
  const code = url.searchParams.get("code"), st = url.searchParams.get("state");
  if (!code || !st || st !== readCookie(request, "kstate")) return noticePage("로그인 실패", "카카오 로그인이 취소되었거나 시간이 지났습니다. 다시 시도해 주세요.", 400);
  const form = new URLSearchParams({ grant_type: "authorization_code", client_id: process.env.KAKAO_REST_KEY, redirect_uri: back, code });
  if (process.env.KAKAO_CLIENT_SECRET) form.set("client_secret", process.env.KAKAO_CLIENT_SECRET);
  const tr = await fetch("https://kauth.kakao.com/oauth/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded;charset=utf-8" }, body: form });
  const tk = await tr.json().catch(() => ({}));
  if (!tr.ok || !tk.access_token) return noticePage("로그인 실패", "카카오 인증을 확인하지 못했습니다. 관리자에게 알려 주세요.", 502);
  const me = await (await fetch("https://kapi.kakao.com/v2/user/me", { headers: { authorization: "Bearer " + tk.access_token } })).json().catch(() => ({}));
  if (!me.id) return noticePage("로그인 실패", "카카오 사용자 정보를 받지 못했습니다.", 502);
  const nick = me.kakao_account?.profile?.nickname || me.properties?.nickname || "";
  const status = await rpc("guest_login", { p_provider: "kakao", p_id: String(me.id), p_nick: nick });
  const clear = "kstate=; Path=/__kakao; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  if (status !== "approved") {
    const r = noticePage(status === "blocked" ? "접속이 막혀 있습니다" : "승인 대기 중", status === "blocked"
      ? "이 카카오 계정은 접속이 허용되지 않았습니다. 관리자에게 문의하세요."
      : `<b>${esc(nick || "카카오 사용자")}</b> 님의 접속 요청을 받았습니다.<br>관리자가 승인하면 같은 방법으로 다시 들어오시면 됩니다.`);
    r.headers.append("set-cookie", clear); return r;
  }
  const g = { p: "kakao", id: String(me.id), n: nick, exp: Date.now() + DAYS * 86400000 };
  const h = new Headers({ location: "/" });
  h.append("set-cookie", clear);
  h.append("set-cookie", `${GCOOKIE}=${await guestCookie(pw, g)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: 303, headers: h });
}
// 관리자 전용: 게스트 명단
async function guestAdmin(request, url) {
  if (request.method === "GET") return json(await rpc("guest_list", {}));
  if (request.method === "POST") {
    const b = await request.json().catch(() => ({}));
    if (!/^[0-9a-f-]{36}$/.test(String(b.id || "")) || !["approved", "blocked", "pending", "delete", ""].includes(String(b.status ?? ""))) return json({ error: "잘못된 요청" }, 400);
    await rpc("guest_set", { p_guest: b.id, p_status: String(b.status ?? ""), p_memo: b.memo == null ? null : String(b.memo).slice(0, 100) });
    return json({ ok: true });
  }
  return json({ error: "POST/GET only" }, 405);
}
const ADMIN_ONLY = [/^\/guests\//, /^\/__guests$/];

export default async function middleware(request) {
  if (new URL(request.url).hostname.startsWith("skeprules")) return rulesHost(request, new URL(request.url));
  const pw = process.env.SITE_PASSWORD;
  if (!pw) return next();                       // 비밀번호를 설정하지 않았으면 그냥 통과
  const url = new URL(request.url);
  const good = await token(pw);
  const rules = url.hostname.startsWith("skeprules");   // skeprules.vercel.app → 모바일 법령·기준 사이트

  if (url.pathname === "/__logout") {
    const h = new Headers({ location: "/" });
    h.append("set-cookie", `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    h.append("set-cookie", `${GCOOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
    return new Response(null, { status: 303, headers: h });
  }
  if (!rules && kakaoOn() && (url.pathname === "/__kakao" || url.pathname === "/__kakao/cb")) return kakaoRoutes(request, url, pw);

  if (url.pathname === "/__login" && request.method === "POST") {
    const form = await request.formData();
    const back = String(form.get("back") || "/");
    const to = back.startsWith("/") && !back.startsWith("//") ? back : "/";
    if (String(form.get("password") || "") === pw) {
      return new Response(null, { status: 303, headers: {
        location: to, "set-cookie": `${COOKIE}=${good}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
    }
    return loginPage(to, true, rules);
  }

  const admin = readCookie(request, COOKIE) === good;
  if (admin && url.pathname === "/__whoami") return json({ role: "admin" });
  if (admin && url.pathname === "/__guests") return guestAdmin(request, url);
  if (!admin && !rules && kakaoOn()) {
    const g = await readGuest(request, pw);
    if (g) {
      const isPage = (request.headers.get("accept") || "").includes("text/html");
      if (isPage && await rpc("guest_status", { p_provider: g.p, p_id: g.id }).catch(() => "approved") !== "approved")
        return new Response(null, { status: 303, headers: { location: "/", "set-cookie": `${GCOOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
      if (url.pathname === "/__whoami") return json({ role: "guest", name: g.n || "" });
      if (ADMIN_ONLY.some(r => r.test(url.pathname))) return isPage ? noticePage("관리자 전용", "이 화면은 관리자만 쓸 수 있습니다.", 403) : json({ error: "관리자 전용" }, 403);
      if (url.pathname === "/__dbtoken") return json({ t: process.env.DB_TOKEN || "" });
      return next();
    }
  }
  if (admin) {
    // 직영실행 등 민감 자료용 DB 토큰: 비밀번호를 통과한 사람에게만 내려줌
    if (url.pathname === "/__dbtoken") {
      return new Response(JSON.stringify({ t: process.env.DB_TOKEN || "" }), {
        headers: { "content-type": "application/json", "cache-control": "no-store" } });
    }
    if (rules) {
      // 첫 화면은 /rules/ 를 보여 주고, 다른 화면(S-on 메뉴)으로는 가지 않게 함
      if (url.pathname === "/" || url.pathname === "/index.html")
        return new Response(null, { headers: { "x-middleware-rewrite": new URL("/rules/index.html" + url.search, url).toString() } });
      const isPage = (request.headers.get("accept") || "").includes("text/html");
      if (isPage && !url.pathname.startsWith("/rules/")) return new Response(null, { status: 307, headers: { location: "/" } });
    }
    return next();
  }

  // 페이지가 아닌 파일(스크립트·그림 등) 요청은 401 만 돌려줌
  const wantsHtml = (request.headers.get("accept") || "").includes("text/html");
  if (!wantsHtml) return new Response("Unauthorized", { status: 401 });
  return loginPage(url.pathname + url.search, false, rules);
}

function loginPage(back, wrong, rules = false) {
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${rules ? "SKEP Rules - 접속" : "S-on - 접속"}</title>
<link rel="icon" type="image/png" href="data:image/png;base64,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">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;display:flex;align-items:center;justify-content:center;padding:24px;
  font:14px/1.5 "Pretendard Variable",Pretendard,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#1a1d26;
  background:radial-gradient(1200px 600px at 50% -10%,#e6eeff 0%,#f5f6fa 55%) fixed;-webkit-font-smoothing:antialiased}
.card{width:100%;max-width:380px;background:#fff;border:1px solid #e6e8ee;border-radius:20px;padding:36px 32px 30px;
  box-shadow:0 1px 2px rgba(16,24,40,.04),0 18px 48px rgba(16,24,40,.08);text-align:center}
.mark{width:52px;height:52px;margin:0 auto 18px;border-radius:15px;background:linear-gradient(135deg,#3b82f6,#1d4ed8);
  color:#fff;font-weight:800;font-size:24px;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 20px rgba(37,99,235,.3)}
h1{margin:0;font-size:24px;font-weight:800;letter-spacing:-.3px;color:#e8650f}
.logo{display:block;height:54px;width:auto;margin:0 auto 14px}
p.sub{margin:6px 0 26px;color:#6b7280;font-size:13.5px}
.field{position:relative;text-align:left}
input{width:100%;height:48px;padding:0 46px 0 16px;font:inherit;font-size:15px;border:1px solid #dde1e8;border-radius:12px;background:#fafbfc;transition:.15s;outline:none}
input:focus{border-color:#2563eb;background:#fff;box-shadow:0 0 0 4px #dbe7ff}
.err input{border-color:#ef4444;background:#fff}
.err input:focus{box-shadow:0 0 0 4px #fde2e2}
.eye{position:absolute;right:8px;top:8px;width:32px;height:32px;border:0;background:none;border-radius:8px;color:#9aa1ad;cursor:pointer;font-size:15px}
.eye:hover{background:#f1f3f6;color:#374151}
.msg{min-height:20px;margin:8px 2px 0;font-size:12.5px;color:#dc2626;text-align:left}
button.go{width:100%;height:48px;margin-top:10px;border:0;border-radius:12px;background:#2563eb;color:#fff;font:inherit;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 6px 16px rgba(37,99,235,.28);transition:.15s}
button.go:hover{background:#1d4ed8}
.foot{margin-top:22px;font-size:12px;color:#9aa1ad}
@keyframes shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.err{animation:shake .35s}
.or{display:flex;align-items:center;gap:10px;margin:22px 0 12px;color:#9aa1ad;font-size:12px}.or::before,.or::after{content:"";flex:1;height:1px;background:#e6e8ee}
a.kakao{display:flex;align-items:center;justify-content:center;gap:8px;height:48px;border-radius:12px;background:#FEE500;color:#191919;font-weight:700;font-size:15px;text-decoration:none}
a.kakao:hover{filter:brightness(.97)}
</style></head><body>
<form class="card" method="post" action="/__login" autocomplete="off">
  <img class="logo" src="data:image/png;base64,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" alt="SHINBO">
  <h1>${rules ? "SKEP Rules" : "S-on"}</h1>
  <p class="sub">${rules ? "법령·원청 안전기준 찾기" : "신보 현장관리"} · 접속 비밀번호를 입력해주세요</p>
  <div class="field${wrong ? " err" : ""}">
    <input type="password" name="password" id="pw" placeholder="비밀번호" required autofocus aria-label="비밀번호">
    <button type="button" class="eye" id="eye" title="비밀번호 보기" aria-label="비밀번호 보기">👁</button>
  </div>
  <div class="msg">${wrong ? "비밀번호가 맞지 않습니다." : ""}</div>
  <input type="hidden" name="back" value="${esc(back)}">
  <button class="go" type="submit">들어가기</button>
  <div class="foot">한 번 들어가면 이 기기에서 30일 동안 다시 묻지 않습니다</div>
  ${!rules && kakaoOn() ? `<div class="or"><span>게스트</span></div>
  <a class="kakao" href="/__kakao"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#191919" d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"/></svg>카카오로 들어가기</a>
  <div class="foot">관리자가 승인한 카카오 계정만 들어올 수 있습니다</div>` : ""}
</form>
<script>
  const pw=document.getElementById('pw');
  document.getElementById('eye').onclick=()=>{pw.type=pw.type==='password'?'text':'password';pw.focus();};
</script>
</body></html>`;
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
