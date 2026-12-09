# S-on · 신보 현장관리 (shinbo-on.vercel.app)

- `index.html`, `shell.js`, `shell.css` : 메인 화면(사이드바·홈)
- `remind.js` : 홈의 중요 일정 알리미 (`site_reminders`)
- `config.js` : Supabase 연결 정보
- `tools/pdf/` : PDF 편집·분할 (메뉴에서는 내림, 필요하면 MENUS에 다시 추가)

`main` 브랜치에 푸시하면 Vercel(equip-work-plan)에 배포됩니다.

## 메뉴
- `shell.js` 의 `MENUS` 에 한 줄씩 추가. `newWindow: true` 면 새 창으로 열림.
- 현재: 바로가기 › 안심(SK 안전관리), 신보 ERP
- 2026.12 신보(용인 FAB 1기 지원시설 가설전기)로 현장 변경 — 지디건설용 메뉴(작업일보·직영실행·지적도·작업계획서·PTW·위험성평가·교육일지)와 DB 기록은 삭제함. 테이블 구조만 남아 있음.

## 접속 비밀번호
- `middleware.js` 가 모든 요청 앞에서 비밀번호를 확인합니다.
- 비밀번호는 코드에 없고 Vercel 프로젝트 환경변수 `SITE_PASSWORD` 에만 있습니다. 바꾸려면 Vercel 설정에서 값을 고치고 다시 배포하세요.
- 맞게 입력하면 30일 동안 기억합니다. 사이드바 '로그아웃'으로 해제됩니다.

## DB 토큰
- 민감 자료 테이블은 **접속 비밀번호를 통과한 사람만** 읽고 쓸 수 있음:
  미들웨어가 `/__dbtoken` 으로 Vercel 환경변수 `DB_TOKEN` 을 내려 주고, 화면은 이를 `x-pms-token` 헤더로 보냄.
  DB 쪽은 `public.pms_ok()` 가 `private.gate.token` 과 비교(RLS·저장소 정책 모두).
  토큰을 바꾸려면 `DB_TOKEN` 과 `private.gate` 값을 같이 바꾸고 재배포.

## 카카오 게스트 로그인
- 접속 비밀번호를 아는 사람 = **관리자**. 그 밖의 사람은 로그인 화면의 "카카오로 들어가기"로 요청 → 관리자가 메뉴 **관리 › 게스트 승인**(`guests/`)에서 승인해야 들어옴.
- 게스트는 모든 메뉴를 쓰지만 현장 설정·게스트 승인은 못 씀 (`/__whoami` 로 역할 확인).
- Vercel 환경변수: `KAKAO_REST_KEY`(카카오 REST API 키, 필수), `KAKAO_CLIENT_SECRET`(쓰는 경우), `GUEST_GATE_TOKEN`(Supabase `private.guest_gate.token` 과 같은 값).
  `KAKAO_REST_KEY` 가 없으면 카카오 버튼은 숨겨지고 예전처럼 비밀번호만 씀.
- 카카오 개발자 콘솔 Redirect URI: `https://shinbo-on.vercel.app/__kakao/cb`
- 명단: Supabase `site_guests` (직접 접근 불가, `guest_*` 함수로만).
