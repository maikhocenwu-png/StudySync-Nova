import { Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ChatBox from './components/ChatBox';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import Home from './pages/Home';
import Courses from './pages/Courses';
import Progress from './pages/Progress';
import TopicHistory from './pages/TopicHistory';
import CourseTopics from './pages/CourseTopics';
import Quiz from './pages/Quiz';
import Settings from './pages/Settings';

export default function App() {
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <main id="main" className="container">
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
          <Route path="/courses" element={<ProtectedRoute><Courses /></ProtectedRoute>} />
          <Route path="/courses/:id" element={<ProtectedRoute><CourseTopics /></ProtectedRoute>} />
          <Route path="/progress" element={<ProtectedRoute><Progress /></ProtectedRoute>} />
          <Route path="/progress/topics/:topicId" element={<ProtectedRoute><TopicHistory /></ProtectedRoute>} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/quiz" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer">
        <p>Questions on StudySync Nova are written by AI (Google Gemini) and can contain mistakes. Check them against your class notes.</p>
      </footer>
      <ChatBox />
    </>
  );
}
