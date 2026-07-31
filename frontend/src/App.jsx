import React, { useState, useEffect } from 'react';
import './index.css';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import Dashboard from './pages/Dashboard';
import AIAgentChat from './pages/AIAgentChat';
import ReminderModule from './pages/ReminderModule';
import WLPredictorModule from './pages/WLPredictorModule';
import DelayPredictorModule from './pages/DelayPredictorModule';
import CancellationModule from './pages/CancellationModule';
import ToastContainer from './components/ToastNotification';

export default function App() {
  const [user, setUser] = useState(() => {
    // Restore user session from localStorage on mount
    try {
      const saved = localStorage.getItem('railmate_user');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [authPage, setAuthPage] = useState('login'); // 'login' | 'register'
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogin = (userData) => {
    setUser(userData);
    setActiveTab('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('railmate_token');
    localStorage.removeItem('railmate_user');
    setUser(null);
    setAuthPage('login');
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false); // Close sidebar on mobile when navigating
  };

  // Auth screens
  if (!user) {
    if (authPage === 'register') {
      return <RegisterPage onLogin={handleLogin} onGoLogin={() => setAuthPage('login')} />;
    }
    return <LoginPage onLogin={handleLogin} onGoRegister={() => setAuthPage('register')} />;
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':     return <Dashboard setActiveTab={handleTabChange} user={user} />;
      case 'ai-agent':      return <AIAgentChat user={user} />;
      case 'reminder':      return <ReminderModule />;
      case 'wl-predict':    return <WLPredictorModule />;
      case 'delay-predict': return <DelayPredictorModule />;
      case 'cancellation':  return <CancellationModule />;
      default:              return <Dashboard setActiveTab={handleTabChange} user={user} />;
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#070d1f' }}>
      <ToastContainer />
      {/* Mobile overlay */}
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />
      <Sidebar activeTab={activeTab} setActiveTab={handleTabChange} user={user} onLogout={handleLogout} sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />
      <div className="app-main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflowX: 'hidden' }}>
        <Navbar activeTab={activeTab} user={user} onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
        <main style={{ flex: 1, overflowY: 'auto' }}>
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
