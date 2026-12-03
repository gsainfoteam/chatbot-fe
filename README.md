# Chatbot Widget (Embed SDK)

<div align="center">

**여러 웹 서비스에 스크립트 한 줄로 설치할 수 있는 iframe 기반 챗봇 위젯**

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[문서](#) · [예제](#) · [문제 신고](#)

</div>

---

## 📖 소개

Chatbot Widget은 웹사이트에 **간단하게 통합할 수 있는 임베디드 챗봇 위젯**입니다. iframe 기반의 격리된 구조로 호스트 페이지와 CSS/JS 충돌 없이 안정적으로 동작하며, 다양한 커스터마이징 옵션을 제공합니다.

Flutter 앱에서는 [gist_chatbot_flutter](https://pub.dev/packages/gist_chatbot_flutter) 패키지로 동일한 챗봇 경험을 제공할 수 있습니다.

### 주요 특징

- 🚀 **원라이너 설치**: 스크립트 태그 하나로 즉시 사용 가능
- 🎨 **완전한 커스터마이징**: 색상, 레이아웃, 위치 등 자유롭게 설정
- 🔒 **격리된 구조**: iframe 기반으로 호스트 페이지와 완전 분리
- 📱 **반응형 디자인**: 모바일과 데스크톱 모두 지원
- 🔌 **이벤트 API**: 위젯 상태와 메시지 이벤트를 실시간으로 감지
- ⚡ **가벼움**: 최소한의 리소스로 빠른 로딩

---

## 🚀 빠른 시작

### 설치

웹사이트의 `<body>` 태그 하단에 아래 스크립트를 추가하세요:

```html
<script
  src="https://chatbot.gistory.me/loader.js"
  data-widget-key="YOUR_WIDGET_KEY"
></script>
```

설치 즉시 화면 우하단에 챗봇 런처 버튼이 표시됩니다.

- React / Next.js 앱은 `index.html` 또는 `next/script`에 같은 스크립트를 넣으면 됩니다. 사이트에 이미 있는 버튼으로 열려면 `data-launcher="none"`으로 기본 런처를 끄고, 그 버튼에 `data-chatbot-toggle` 속성만 붙이세요.

### 기본 예제

```html
<!DOCTYPE html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <title>내 웹사이트</title>
  </head>
  <body>
    <h1>환영합니다!</h1>

    <!-- 챗봇 위젯 설치 -->
    <script
      src="https://chatbot.gistory.me/loader.js"
      data-widget-key="wk_live_abc123"
    ></script>
  </body>
</html>
```

### 커스터마이징 예제

```html
<script
  src="https://chatbot.gistory.me/loader.js"
  data-widget-key="wk_live_abc123"
  data-position="right"
  data-primary-color="df3326"
  data-button-color="df3326"
  data-width="380"
  data-height="560"
></script>
```

더 자세한 사용법은 [문서](#)를 참고하세요.

---

## 🛠 기술 스택

- **React** + **TypeScript** - 위젯 UI 개발
- **Vite** - 빌드 도구
- **Tailwind CSS** - 스타일링
- **React Query** - 상태 관리
- **OAuth2/OIDC** - 인증 시스템

---

## 📦 설치 및 개발

### 사전 요구사항

- Node.js 18 이상
- npm 또는 yarn

### 설치

```bash
# 저장소 클론
git clone https://github.com/yourusername/chatbot-fe.git
cd chatbot-fe

# 의존성 설치
npm install
```

### 환경 변수 설정

```bash
cp .env.example .env
```

`.env.example` 파일을 복사한 후 필요한 값을 설정하세요.

### 개발 서버 실행

```bash
npm run dev
```

개발 서버가 `http://localhost:5173`에서 실행됩니다.

### 빌드

```bash
npm run build
```

빌드 결과물은 `dist/` 디렉토리에 생성됩니다.

### Staging 위젯 테스트

위젯 iframe은 `loader.js`를 불러온 서버의 `/widget/`에서 실행됩니다.
API 주소는 해당 프런트엔드를 빌드할 때 설정한 `VITE_API_BASE_URL`을 사용합니다.
Staging 빌드에는 `VITE_API_BASE_URL=https://api.stg.chatbot.gistory.me`를 설정하세요
(백엔드가 경로 접두사를 사용한다면 해당 경로도 포함).

외부 사이트에서 테스트할 때도 staging 프런트엔드의 `loader.js`와 staging에서
발급한 위젯 키를 사용하세요. 키 관리 화면의 설치 코드는 현재 접속한 환경의
로더 주소로 생성됩니다. 위젯 키의 허용 도메인에 테스트 사이트도 등록해야 합니다.
이 앱에 기본으로 삽입된 위젯을 테스트한다면 `index.html`의 `data-widget-key`도
staging에서 유효한 키인지 확인하세요.

API 주소의 origin이 `https://api.stg.chatbot.gistory.me`인 경우에만 5회 제한 안내에
`새 세션 시작` 버튼이 표시됩니다. 버튼은 `widgetSessionToken`과
`widgetSessionTokenExpiresAt`을 삭제하고 화면의 대화 및 제한 상태를 초기화합니다.
다음 질문을 보내면 새 세션이 발급되어 테스트를 계속할 수 있습니다.
답변 처리나 피드백 저장 중에는 재시작할 수 없습니다.

---

## 사용자 전역 권한 관리

서비스 운영의 `사용자 권한 관리`(`/users`)는 `SUPER_ADMIN` 전용입니다. 이름·이메일 검색, 전역 권한 필터, 20명 단위 페이지 이동을 지원합니다. 권한 선택 후 확인 모달에서 변경하며, 처리 중에는 중복 요청을 막습니다. 마지막 최고 관리자 강등은 서버의 `409` 응답으로 안내합니다.

현재 역할은 JWT 대신 `/api/v1/auth/admin/verify` 응답을 사용합니다. 최고 관리자 전용 화면 진입 시와 사용자 관리 API의 `403` 발생 시 다시 조회합니다. 권한 변경 API에는 목록의 DB `id`를 보내고, 자기 계정 여부는 `idpUuid`와 인증 정보의 `uuid`로 판단합니다. 자기 강등 성공 시 목록 재요청 없이 현재 사용자 정보를 갱신하고 대시보드로 이동합니다. 재로그인은 필요하지 않습니다.

## 공지 기반 추천 질문 생성

추천 질문 관리의 `공지 기반 질문 생성`은 `SUPER_ADMIN`에게만 표시되며 확인 모달에서 실행합니다. 최신 공지 10건 중 미처리 공지를 대상으로 생성하고, 완료 후 AI 생성·검수 대기 목록을 갱신합니다. 생성된 질문은 승인 전까지 위젯에 노출되지 않습니다.

`POST /api/v1/admin/suggested-questions/generate`는 본문 없이 호출하며 작업 완료까지 응답을 기다립니다. 이 요청에만 클라이언트 타임아웃 10분을 적용하고, 자동 재시도와 인증 갱신 후 재전송을 끕니다. HTTP 200 응답도 `failed`가 있으면 부분 실패로 안내합니다.

배포 환경의 API 프록시·로드밸런서에도 이 경로의 응답 대기/유휴 타임아웃을 10분 이상으로 설정해야 합니다(예: Nginx `proxy_read_timeout 600s`). 해당 인프라 설정은 이 저장소에서 관리하지 않습니다. 프록시 제한이나 연결 끊김으로 응답을 받지 못해도 서버 작업이 계속될 수 있으므로, 다시 실행하기 전에 `검수 대기 목록 확인`으로 결과를 확인합니다.

## 홈 채팅의 재접속 가능한 답변 생성

홈과 `/c/:threadId` 화면은 `/api/v1/widget/generations`를 사용합니다. 임베디드 위젯의 기존 스트리밍 API는 유지합니다. 신규 API 오류 시 기존 API로 질문을 자동 재전송하지 않습니다. 이 프런트엔드를 서비스에 반영하기 전에 백엔드 `0023_durable_chat_generations` 마이그레이션과 신규 API를 배포해야 합니다.

- 접수 전에 요청 UUID·말풍선·세션 fingerprint를 localStorage에 저장합니다. 이미지 원본은 IndexedDB 커밋 후 전송합니다.
- 새로고침 시 작업 ID(접수 응답 유실 시 요청 UUID)로 스냅샷을 조회하고, 해당 커서 이후 SSE만 이어받습니다. 빈 생성 중 말풍선도 복구하며 EOF는 완료로 취급하지 않습니다.
- 복구는 동일한 유효 위젯 세션에서만 가능합니다. 401 또는 세션 변경 시 자동 연결을 멈추고 부분 답변을 유지합니다. 세션 유효기간 30분과 작업 보관기간 24시간은 서로 다른 제한입니다.
- 웹 채팅은 대화방마다 고정 `conversationId`를 저장하고 새 질문·재시도에 전달합니다. 재생성은 원본 요청의 대화 ID를 유지하며, 기존 ID 없는 요청은 그대로 복구합니다. 서버는 같은 세션 안에서 대화방별 맥락을 분리해야 합니다. 기존 대화방에 ID를 처음 부여하기 전의 기록과 세션 만료 전 기록은 새 요청의 맥락으로 이전되지 않습니다.
- 중지는 cancel API로 처리합니다. 연결 해제·새로고침 자체는 생성을 중지하지 않습니다. 재생성 실패·취소 시 원래 답변과 이미 사용한 재생성 제한을 유지합니다.
- 429는 Retry-After를 따릅니다. 이벤트 만료는 스냅샷으로 복구하고, 작업 만료는 정확한 답변 ID로 기록을 조회합니다. 서버가 확정한 실패에는 자동으로 새 작업을 만들지 않습니다.
- 출처의 `/api/v1/widget/messages/resources/...` 경로는 동일 세션의 Authorization으로 가져옵니다. 외부 웹 링크에는 인증 정보를 붙이지 않습니다.

### 스트리밍 화면 지연 측정

화면 갱신은 40ms 단위로 모으며, 이전 답변의 Markdown 재파싱을 피합니다. 스테이징 DevTools에서 아래처럼 진단을 켠 뒤 질문을 보내세요.

```js
sessionStorage.setItem("gist-chatbot:stream-timing", "1");
// 답변을 받는 동안 또는 완료 후
console.table(window.gistChatStreamTiming());
// 이후 새 표본 수집 끄기
sessionStorage.removeItem("gist-chatbot:stream-timing");
```

최근 200개 배치의 이벤트 수, 수신 간격(`maxReceiveGapMs`), 첫 이벤트 수신→상태 반영(`receiveToStateMs`), React DOM 커밋(`receiveToCommitMs`), 다음 프레임(`receiveToNextFrameMs`)을 구분해 기록합니다. 다음 프레임 시각은 실제 픽셀 표시 시각의 보장이 아닙니다. 화면에 열려 있지 않은 대화에는 커밋/프레임 값이 없을 수 있고, 백그라운드 탭은 브라우저 타이머 제한을 받습니다. 질문·답변·토큰은 기록하지 않으며 자료는 탭 메모리에만 남습니다.

로컬 단위 검증은 `npm test`, 타입·프로덕션 빌드 검증은 `npm run build`로 실행합니다. 신규 프로토콜 테스트는 SSE 분할/중복/누락, 접수 응답 유실, EOF 복구, 401/409/410/429/503, 중지 및 이미지 원본 누락을 다룹니다. 실제 스테이징에서는 텍스트·이미지·재생성의 첫 출력 전/생성 중/완료 직전 새로고침과 명시적 중지를 확인하고, 위 FE 진단과 서버 `generation-timing` 로그를 함께 비교해야 합니다. 로컬 모킹 결과는 Traefik/CDN 경유 수신 지연 검증을 대체하지 않습니다.

---

## 🏗 프로젝트 구조

```
chatbot-fe/
├── src/
│   ├── components/     # 공통 컴포넌트
│   ├── pages/          # 페이지 컴포넌트
│   ├── widget/         # 위젯 UI
│   ├── api/            # API 클라이언트
│   └── ...
├── public/
│   └── loader.js       # 위젯 로더 스크립트
└── ...
```

---

## 🤝 기여하기

기여는 언제나 환영합니다!

1. 이 저장소를 Fork 하세요
2. 새로운 기능 브랜치를 생성하세요 (`git checkout -b feature/amazing-feature`)
3. 변경사항을 커밋하세요 (`git commit -m 'Add some amazing feature'`)
4. 브랜치에 Push 하세요 (`git push origin feature/amazing-feature`)
5. Pull Request를 열어주세요

---

## 📝 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참고하세요.

---

## 📚 추가 자료

- [상세 문서](#) - API 레퍼런스, 가이드 등
- [예제 모음](#) - 다양한 사용 예제
- [문제 신고](#) - 버그 리포트 및 기능 제안

---

## ⚠️ 주의사항

- `loader.js`는 반드시 HTTPS 환경에서 사용하세요
- 이 레포는 **위젯 UI + 로더 스크립트**만 포함합니다
- AI 서버 및 실제 응답 로직은 별도의 서버에서 처리됩니다

---

<div align="center">

**Made with ❤️ by Infoteam**

[문서](#) · [GitHub](#) · [이슈](#)

</div>
