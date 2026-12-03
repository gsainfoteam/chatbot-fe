// 메인 App 컴포넌트 - 라우팅 관리

import { Routes, Route, Navigate } from "react-router-dom";
import { ChatWidget } from "@/features/widget";
import { ChatShell } from "@/features/chat";
import LoginPage from "./pages/login/LoginPage.tsx";
import DashboardPage from "./pages/dashboard/DashboardPage.tsx";
import KeysPage from "./pages/keys/KeysPage.tsx";
import UploadPage from "./pages/upload/UploadPage.tsx";
import { ProtectedRoute } from "@/features/auth";
import HomePage from "./pages/home/HomePage.tsx";
import ThreadPage from "./pages/thread/ThreadPage.tsx";
import DocsPage from "./pages/docs/DocsPage.tsx";
import UnansweredQuestionsPage from "./features/console/UnansweredQuestionsPage";
import WidgetLimitsPage from "./features/widget-limits/WidgetLimitsPage";
import SuggestedQuestionsPage from "./features/suggested-questions/SuggestedQuestionsPage";
import AdminUsersPage from "./features/admin-users/AdminUsersPage";
import SuperAdminRoute from "./features/auth/SuperAdminRoute";
import ConsoleLayout from "./features/console/ConsoleLayout";

export default function App() {
  return (
    <Routes>
      {/* 채팅 위젯 */}
      <Route path="/widget/*" element={<ChatWidget />} />

      {/* 홈(새 채팅) + 대화 */}
      <Route element={<ChatShell />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/c/:threadId" element={<ThreadPage />} />
      </Route>

      <Route element={<ConsoleLayout />}>
        <Route path="/console" element={<Navigate to="/dashboard" replace />} />
        {/* 문서 페이지 */}
        <Route path="/docs/*" element={<DocsPage />} />

        <Route
          path="/unanswered"
          element={
            <ProtectedRoute>
              <UnansweredQuestionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/limits"
          element={
            <ProtectedRoute>
              <WidgetLimitsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/suggested-questions"
          element={
            <ProtectedRoute>
              <SuperAdminRoute key="suggested-questions">
                <SuggestedQuestionsPage />
              </SuperAdminRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute>
              <SuperAdminRoute key="users">
                <AdminUsersPage />
              </SuperAdminRoute>
            </ProtectedRoute>
          }
        />
        {/* 관리자 영역 */}
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/keys"
          element={
            <ProtectedRoute>
              <KeysPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/upload"
          element={
            <ProtectedRoute>
              <UploadPage />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  );
}
