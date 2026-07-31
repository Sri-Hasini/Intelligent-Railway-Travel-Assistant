import React, { useState, useEffect } from 'react';

const TAB_TITLES = {
  'dashboard':     'Dashboard',
  'ai-agent':      'RailMate AI',
  'reminder':      'Reservation Reminder',
  'wl-predict':    'WL Predictor',
  'delay-predict': 'Delay Forecast',
  'cancellation':  'Refund Calculator',
};

export default function Navbar({ activeTab, user, onToggleSidebar }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000); // update every second
    return () => clearInterval(timer);
  }, []);

  const timeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <header className="app-navbar" style={{
      height: 64, display: 'flex', alignItems: 'center',
      padding: '0 28px', justifyContent: 'space-between',
      background: 'rgba(7,13,31,0.8)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
      backdropFilter: 'blur(20px)',
      position: 'sticky', top: 0, zIndex: 50,
    }}>
      {/* Left: Hamburger + Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {/* Hamburger (visible only on mobile via CSS) */}
        <button
          className="hamburger-btn"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
        >
          <span className="hamburger-bar" />
          <span className="hamburger-bar" />
          <span className="hamburger-bar" />
        </button>
        <div style={{ width: 3, height: 20, borderRadius: 2, background: 'linear-gradient(to bottom, #6366f1, #f59e0b)' }} />
        <h2 style={{ fontSize: 16, fontWeight: 700, color: '#f1f5f9', letterSpacing: '-0.2px' }}>
          {TAB_TITLES[activeTab] || 'RailMate AI'}
        </h2>
      </div>

      {/* Right side */}
      <div className="navbar-right" style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        {/* Live indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 20, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)' }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e', display: 'inline-block', boxShadow: '0 0 8px #22c55e', animation: 'pulse 2s infinite' }} />
          <span style={{ fontSize: 12, color: '#4ade80', fontWeight: 600 }}>Live</span>
        </div>

        {/* Date/time (hidden on mobile via CSS) */}
        <div className="navbar-datetime" style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{timeStr}</div>
          <div style={{ fontSize: 11, color: '#475569' }}>{dateStr}</div>
        </div>

        {/* Avatar */}
        {user && (
          <div style={{
            width: 36, height: 36, borderRadius: '50%',
            background: 'linear-gradient(135deg, #4f46e5, #f59e0b)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: 'white',
            border: '2px solid rgba(99,102,241,0.4)',
          }}>
            {user.name?.[0]?.toUpperCase() || 'U'}
          </div>
        )}
      </div>
    </header>
  );
}
