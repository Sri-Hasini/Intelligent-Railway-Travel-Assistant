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

export default function App() {
  const [user, setUser] = useState(null);
  const [authPage, setAuthPage] = useState('login'); // 'login' | 'register'
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    // Clear any stale local storage from previous SQLite sessions to force redirect to login
    localStorage.removeItem('railmate_user');
    localStorage.removeItem('railmate_token');
  }, []);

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

  // Auth screens
  if (!user) {
    if (authPage === 'register') {
      return <RegisterPage onLogin={handleLogin} onGoLogin={() => setAuthPage('login')} />;
    }
    return <LoginPage onLogin={handleLogin} onGoRegister={() => setAuthPage('register')} />;
  }

  const renderPage = () => {
    switch (activeTab) {
      case 'dashboard':     return <Dashboard setActiveTab={setActiveTab} user={user} />;
      case 'ai-agent':      return <AIAgentChat user={user} />;
      case 'reminder':      return <ReminderModule />;
      case 'wl-predict':    return <WLPredictorModule />;
      case 'delay-predict': return <DelayPredictorModule />;
      case 'cancellation':  return <CancellationModule />;
      default:              return <Dashboard setActiveTab={setActiveTab} user={user} />;
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#070d1f' }}>
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} user={user} onLogout={handleLogout} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflowX: 'hidden' }}>
        <Navbar activeTab={activeTab} user={user} />
        <main style={{ flex: 1, overflowY: 'auto' }}>
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
