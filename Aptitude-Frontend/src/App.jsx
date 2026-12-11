import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ui/ProtectedRoute';

import PublicLayout from './components/layout/PublicLayout';
import StudentLayout from './components/layout/StudentLayout';
import AdminLayout from './components/layout/AdminLayout';

import HomePage from './pages/public/HomePage';
import CategoriesPage from './pages/public/CategoriesPage';
import TopicsPage from './pages/public/TopicsPage';
import MockTestsPage from './pages/public/MockTestsPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotPasswordPage from './pages/public/ForgotPasswordPage';
import ResetPasswordPage from './pages/public/ResetPasswordPage';
import VerifyEmailPage from './pages/public/VerifyEmailPage';

import {
  StudentAnalyticsPage,
  StudentHistoryPage,
  StudentMockTestsPage,
  StudentOverviewPage,
  StudentProfilePage,
  StudentRecommendedPage,
  StudentTopicAnalysisPage,
} from './pages/student/StudentPages';
import StudentTestInstructionsPage from './pages/student/StudentTestInstructionsPage';
import StudentTestRunnerPage from './pages/student/StudentTestRunnerPage';
import StudentTestResultPage from './pages/student/StudentTestResultPage';

import {
  AdminCategoriesPage,
  AdminImportQuestionsPage,
  AdminMockTestsPage,
  AdminOverviewPage,
  AdminPlatformAnalyticsPage,
  AdminQuestionBankPage,
  AdminSettingsPage,
  AdminStudentsPage,
  AdminTopicsPage,
} from './pages/admin/AdminPages';

function DocumentTitleSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith('/admin')) {
      document.title = 'Admin Console — KnowU';
    } else if (pathname.startsWith('/student/attempts/')) {
      document.title = pathname.endsWith('/result')
        ? 'Test Result — KnowU'
        : 'Mock Test Runner — KnowU';
    } else if (pathname.startsWith('/student')) {
      document.title = 'Student Portal — KnowU';
    } else if (pathname === '/login') {
      document.title = 'Sign In — KnowU';
    } else if (pathname === '/register') {
      document.title = 'Create Account — KnowU';
    } else if (pathname === '/forgot-password') {
      document.title = 'Reset Password — KnowU';
    } else if (pathname === '/reset-password') {
      document.title = 'Confirm Password Reset — KnowU';
    } else if (pathname === '/verify-email') {
      document.title = 'Verify Email — KnowU';
    } else if (pathname === '/mock-tests') {
      document.title = 'Mock Tests — KnowU';
    } else {
      document.title = 'KnowU — Aptitude & Placement Mock Test Platform';
    }
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <DocumentTitleSync />
        <Routes>
          {/* Public Website */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/topics" element={<TopicsPage />} />
            <Route path="/mock-tests" element={<MockTestsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
          </Route>

          {/* Protected Student Dashboard */}
          <Route
            path="/student"
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <StudentLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<StudentOverviewPage />} />
            <Route path="tests" element={<StudentMockTestsPage />} />
            <Route path="tests/:testId" element={<StudentTestInstructionsPage />} />
            <Route path="attempts/:attemptId/result" element={<StudentTestResultPage />} />
            <Route path="history" element={<StudentHistoryPage />} />
            <Route path="analytics" element={<StudentAnalyticsPage />} />
            <Route path="topics" element={<StudentTopicAnalysisPage />} />
            <Route path="recommended" element={<StudentRecommendedPage />} />
            <Route path="profile" element={<StudentProfilePage />} />
          </Route>

          {/* Distraction-Free Timed Mock Test Runner */}
          <Route
            path="/student/attempts/:attemptId"
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <StudentTestRunnerPage />
              </ProtectedRoute>
            }
          />

          {/* Protected Admin Dashboard */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="questions" element={<AdminQuestionBankPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="topics" element={<AdminTopicsPage />} />
            <Route path="mock-tests" element={<AdminMockTestsPage />} />
            <Route path="students" element={<AdminStudentsPage />} />
            <Route path="analytics" element={<AdminPlatformAnalyticsPage />} />
            <Route path="import" element={<AdminImportQuestionsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
