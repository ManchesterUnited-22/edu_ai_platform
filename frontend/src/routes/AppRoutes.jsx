import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import Sidebar from '../components/layout/Sidebar.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

import AskPage from '../pages/student/AskPage.jsx';
import MaterialsPage from '../pages/student/MaterialsPage.jsx';
import MyProgressPage from '../pages/student/MyProgressPage.jsx';
import PracticeQuizPage from '../pages/student/PracticeQuizPage.jsx';
import ReviewSuggestionsPage from '../pages/student/ReviewSuggestionsPage.jsx';
import SocraticPage from '../pages/student/SocraticPage.jsx';
import StudentDashboard from '../pages/student/StudentDashboard.jsx';
import LearningMapPage from '../pages/student/LearningMapPage.jsx';

import { useAuthStore } from '../store/authStore.js';
import ProtectedRoute from './ProtectedRoute.jsx';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.jsx';
export default function AppRoutes() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();

    if (
    pathname === '/' ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password')
  ) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register/:role" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<Navigate to="/register" replace />} />
      </Routes>
    );
  }

  return (
    <>
      <Header />
      <div className={user ? 'shell' : ''}>
        {user && <Sidebar />}
        <main className={user ? 'container' : 'container-wide'}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute role="student" />}>
              <Route path="/student" element={<StudentDashboard />} />
              <Route path="/student/materials" element={<MaterialsPage />} />
              <Route path="/student/ask" element={<AskPage />} />
              <Route path="/student/socratic" element={<SocraticPage />} />
              <Route path="/student/practice" element={<PracticeQuizPage />} />
              <Route path="/student/progress" element={<MyProgressPage />} />
              <Route path="/student/review" element={<ReviewSuggestionsPage />} />
              <Route path="/student/learning" element={<LearningMapPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
      </div>
    </>
  );
}