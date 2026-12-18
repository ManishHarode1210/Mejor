import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CreateRtiPage from './pages/CreateRtiPage';
import ChatbotPage from './pages/ChatbotPage';
import ReplyAnalyzerPage from './pages/ReplyAnalyzerPage';
import FirstAppealPage from './pages/FirstAppealPage';
import DashboardPage from './pages/DashboardPage';
import DepartmentsPage from './pages/DepartmentsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import HelpPage from './pages/HelpPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/create" element={<CreateRtiPage />} />
        <Route path="/chatbot" element={<ChatbotPage />} />
        <Route path="/reply-analyzer" element={<ReplyAnalyzerPage />} />
        <Route path="/first-appeal" element={<FirstAppealPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
