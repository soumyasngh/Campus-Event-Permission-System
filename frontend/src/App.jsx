import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login/LoginPage.jsx';
import StudentPage from './pages/Student/StudentPage.jsx';
import TeacherGuardianPage from './pages/TeacherGuardian/TeacherGuardianPage.jsx';
import HodPage from './pages/HOD/HodPage.jsx';
import SubjectTeacherPage from './pages/SubjectTeacher/SubjectTeacherPage.jsx';
import AdminPage from './pages/Admin/AdminPage.jsx';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/student" element={<StudentPage />} />
      <Route path="/teacher-guardian" element={<TeacherGuardianPage />} />
      <Route path="/hod" element={<HodPage />} />
      <Route path="/subject-teacher" element={<SubjectTeacherPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<main className="page-shell"><h1>Page not found</h1></main>} />
    </Routes>
  );
}

export default App;
