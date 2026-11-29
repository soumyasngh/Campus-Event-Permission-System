import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login/LoginPage.jsx';
import StudentPage from './pages/Student/StudentPage.jsx';
import NewIndividualApplicationPage from './pages/Student/NewIndividualApplicationPage.jsx';
import ApplicationTypeSelectionPage from './pages/Student/ApplicationTypeSelectionPage.jsx';
import TeacherGuardianPage from './pages/TeacherGuardian/TeacherGuardianPage.jsx';
import HodPage from './pages/HOD/HodPage.jsx';
import SubjectTeacherPage from './pages/SubjectTeacher/SubjectTeacherPage.jsx';
import AdminPage from './pages/Admin/AdminPage.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { getUnknownRouteRedirect, getRoleRoute } from './utils/roleRoutes.js';

function RoleOrLoginRedirect() {
  const { session } = useAuth();
  return <Navigate to={getUnknownRouteRedirect(session)} replace />;
}

function LandingRedirect() {
  const { session } = useAuth();
  return <Navigate to={getRoleRoute(session?.user?.role) ?? '/login'} replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/student" element={<ProtectedRoute allowedRole="STUDENT"><StudentPage /></ProtectedRoute>} />
      <Route path="/student/applications/choose" element={<ProtectedRoute allowedRole="STUDENT"><ApplicationTypeSelectionPage /></ProtectedRoute>} />
      <Route path="/student/applications/new" element={<ProtectedRoute allowedRole="STUDENT"><NewIndividualApplicationPage /></ProtectedRoute>} />
      <Route path="/student/applications/team" element={<ProtectedRoute allowedRole="STUDENT"><NewIndividualApplicationPage teamMode /></ProtectedRoute>} />
      <Route path="/student/applications/drafts/:applicationId" element={<ProtectedRoute allowedRole="STUDENT"><NewIndividualApplicationPage /></ProtectedRoute>} />
      <Route path="/teacher-guardian" element={<ProtectedRoute allowedRole="TEACHER_GUARDIAN"><TeacherGuardianPage /></ProtectedRoute>} />
      <Route path="/teacher-guardian/pending" element={<ProtectedRoute allowedRole="TEACHER_GUARDIAN"><TeacherGuardianPage /></ProtectedRoute>} />
      <Route path="/hod" element={<ProtectedRoute allowedRole="HOD"><HodPage /></ProtectedRoute>} />
      <Route path="/hod/pending" element={<ProtectedRoute allowedRole="HOD"><HodPage /></ProtectedRoute>} />
      <Route path="/subject-teacher" element={<ProtectedRoute allowedRole="SUBJECT_TEACHER"><SubjectTeacherPage /></ProtectedRoute>} />
      <Route path="/subject-teacher/notifications" element={<ProtectedRoute allowedRole="SUBJECT_TEACHER"><SubjectTeacherPage /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute allowedRole="ADMIN"><AdminPage /></ProtectedRoute>} />
      <Route path="*" element={<RoleOrLoginRedirect />} />
    </Routes>
  );
}

export default App;
