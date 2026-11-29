// API 응답 타입 정의

import type { ExternalSource, WebSource } from "./widgetStreamEvents";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// 기존 이메일/패스워드 로그인 (사용하지 않음)
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user?: {
    id: string;
    email: string;
    name?: string;
  };
}

// 백엔드 IDP 로그인 요청/응답
// POST /api/v1/auth/admin/login with { code: "...", redirect_uri: "...", code_verifier: "..." }
// 백엔드가 IDP 토큰 교환을 처리하므로 client_secret은 백엔드에서 관리
export interface AdminLoginRequest {
  code: string;
  redirect_uri: string;
  code_verifier: string;
}

export interface AdminLoginResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  user?: {
    id: string;
    email: string;
    name?: string;
    student_id?: string;
  };
}

export interface VerifyTokenResponse {
  uuid: string;
  email: string;
  name: string;
  role?: string;
}

export type DocumentStatus =
  | "uploading"
  | "queued"
  | "processing"
  | "ready"
  | "failed";

export type OrgEffectiveRole = "SUPER_ADMIN" | "MANAGER" | "MEMBER";
export type OrgMemberRole = "MANAGER" | "MEMBER";
export type OrgMembershipStatus = "PENDING" | "ACCEPTED";
export type DocumentAccessRelation = "OWNER" | "SHARED";

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
}

export interface Organization extends OrganizationSummary {
  isDefault: boolean;
  effectiveRole: OrgEffectiveRole;
  createdAt: string;
}

export interface CreateOrganizationRequest {
  name: string;
  slug: string;
}

export interface InviteOrgMemberRequest {
  inviteeEmail: string;
  role: OrgMemberRole;
}

export interface UpdateOrgMemberRoleRequest {
  role: OrgMemberRole;
}

export interface OrgMembership {
  id: string;
  organizationId: string;
  inviteeEmail: string;
  memberIdpUuid: string | null;
  role: OrgMemberRole;
  status: OrgMembershipStatus;
  memberName: string | null;
  acceptedAt: string | null;
  createdAt: string;
}

export interface OrgInvitation extends OrgMembership {
  organizationName: string;
  organizationSlug: string;
}

export interface DocumentUploader {
  idpUuid: string;
  email: string;
  name: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  resourceName: string;
  status: DocumentStatus;
  summary: string | null;
  gcsPdfPath: string;
  errorMessage: string | null;
  uploadedAt: string;
  processedAt: string | null;
  canReprocess: boolean;
  reprocessAvailableAt: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  ownerOrganization?: OrganizationSummary;
  uploader?: DocumentUploader | null;
  sharedOrganizations?: OrganizationSummary[];
  accessRelation?: DocumentAccessRelation;
  canManage?: boolean;
  canShare?: boolean;
  canTransfer?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export interface ChatRequest {
  widgetKey: string;
  messages: ChatMessage[];
  newMessage: string;
  pageUrl?: string;
}

export interface ChatResponse {
  message: ChatMessage;
  sessionId?: string;
}

// 위젯 채팅 관련 타입
export interface CreateSessionRequest {
  widgetKey: string;
  pageUrl: string;
}

export interface CreateSessionResponse {
  sessionToken: string;
  expiresIn: number;
}

/** 채팅 요청에 함께 보내는 이미지. id는 payload.images[].id, 파일 필드는 image_<id> */
export interface ChatImageUpload {
  id: string;
  file: Blob;
  name?: string;
}

export interface SendChatRequest {
  question: string;
  /** 있으면 multipart(payload JSON + image_<id> 파일)로 전송한다 */
  images?: ChatImageUpload[];
}

export interface SendChatResponse {
  answer: string;
  sources?: Array<{
    type: "url" | "image";
    url: string;
    title?: string;
    resourcePath?: string;
  }>;
  // Ziggle 공지 (SSE sources 이벤트)
  externalSources?: ExternalSource[];
  // 웹 검색 출처 (SSE web_sources 이벤트)
  webSources?: WebSource[];
  // SSE message_metadata 이벤트가 전달한 서버 ID 및 이미지 요약
  userMessageId?: string | null;
  answerMessageId?: string;
  imageSummary?: string | null;
}

/** 질문을 만든 주체. 목록은 ADMIN이 먼저이고, 출처(source)와는 별개다. */
export type SuggestedQuestionGenerationSource = "ADMIN" | "AI";

// 추천 질문 (GET /api/v1/widget/suggested-questions)
export interface SuggestedQuestionResponse {
  id: string;
  /** 버튼·말풍선에 보여줄 질문 */
  question: string;
  /** 눌렀을 때 질문 대신 채팅 요청에 보낼 문장. null이면 question을 그대로 보낸다 */
  prompt: string | null;
  /**
   * 질문이 참고한 출처. ziggle, etc, 그리고 이후에 추가되는 문자열.
   * 화면 분기는 이 값을 두 개로 제한하지 않는다.
   */
  source: string;
  /** ADMIN: 관리자가 등록, AI: 자동 생성 */
  generationSource: SuggestedQuestionGenerationSource;
}

// 답변 피드백 관련 타입
export type FeedbackRating = "GOOD" | "BAD";

export interface MessageFeedbackResponse {
  messageId: string;
  rating: FeedbackRating;
  createdAt: string;
  updatedAt: string;
}

// GET /api/v1/widget/messages 응답 메시지
export interface WidgetMessageResponse {
  id: string;
  role: "user" | "assistant";
  content: string;
  metadata?: Record<string, unknown>;
  feedback: FeedbackRating | null;
  createdAt: string;
}

export interface PaginatedWidgetMessagesResponse {
  messages: WidgetMessageResponse[];
  nextCursor: string | null;
}

// OAuth2/OIDC 타입 정의
export interface OAuth2TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
  scope?: string;
  id_token?: string;
}

export interface OAuth2CallbackParams {
  code?: string;
  state?: string;
  error?: string;
  error_description?: string;
}

export interface TokenExchangeRequest {
  grant_type: "authorization_code" | "refresh_token";
  code?: string;
  redirect_uri?: string;
  refresh_token?: string;
}

export interface TokenRevocationRequest {
  token: string;
  token_type_hint?: "access_token" | "refresh_token";
}

// 위젯 키 관련 타입
export interface CreateWidgetKeyRequest {
  name: string;
}

export interface AddDomainRequest {
  domain: string;
}

export interface AddAppIdRequest {
  appId: string;
}

export interface AppIdsResponse {
  appIds: string[];
}

export interface QuestionLimit {
  maxQuestions: number;
  windowSeconds: number;
}

export interface WidgetKeyResponse {
  id: string;
  name: string;
  secretKey: string;
  status: "ACTIVE" | "REVOKED";
  allowedDomains: string[];
  /** 웹 도메인 + 모바일 앱 ID(허용 출처). 미제공 시 빈 배열로 처리 */
  allowedAppIds?: string[];
  /** 사용자별 질문 한도. null은 무제한, 미제공은 구버전 서버입니다. */
  questionLimit?: QuestionLimit | null;
  createdAt: string;
}

// 협업자 관련 타입
export interface CollaboratorResponse {
  id: string;
  inviteeEmail: string;
  role: "VIEWER";
  status: "PENDING" | "ACCEPTED";
  createdAt: string;
}

export interface InviteCollaboratorRequest {
  inviteeEmail: string;
}

export interface InviteCollaboratorResponse {
  id: string;
  inviteeEmail: string;
  role: "VIEWER";
  status: "PENDING" | "ACCEPTED";
  createdAt: string;
}

export interface RemoveCollaboratorResponse {
  message: string;
}

// 대시보드 사용량 API 타입
export interface UsageData {
  date: string;
  tokens: number;
  requests: number;
  domain?: string;
}

export interface DomainStat {
  domain: string;
  tokens: number;
  requests: number;
}

export interface WidgetKeyStats {
  widgetKeyId: string;
  widgetKeyName: string;
  widgetKey: string;
  totalTokens: number;
  totalRequests: number;
  /** 문제 해결률 (%) */
  resolutionRate?: number;
  usageData: UsageData[];
  domainStats: DomainStat[];
}
