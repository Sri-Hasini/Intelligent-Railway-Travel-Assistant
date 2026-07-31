import React from 'react';

const NAV_ITEMS = [
  { id: 'dashboard',    label: 'Dashboard',       icon: '🏠' },
  { id: 'ai-agent',     label: 'RailMate AI',     icon: '🤖' },
  { id: 'reminder',     label: 'Book Reminder',   icon: '🔔' },
  { id: 'wl-predict',   label: 'WL Predictor',    icon: '📊' },
  { id: 'delay-predict',label: 'Delay Forecast',  icon: '⏱️' },
  { id: 'cancellation', label: 'Refund Calc',     icon: '💰' },
];

export default function Sidebar({ activeTab, setActiveTab, user, onLogout, sidebarOpen, onCloseSidebar }) {
  return (
    <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`} style={{
      width: 240, minHeight: '100vh', flexShrink: 0,
      background: 'rgba(7,13,31,0.95)',
      borderRight: '1px solid rgba(255,255,255,0.06)',
      display: 'flex', flexDirection: 'column',
      backdropFilter: 'blur(20px)',
    }}>
      {/* Brand */}
      <div style={{ padding: '28px 20px 20px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 42, height: 42, borderRadius: 12,
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 20, boxShadow: '0 0 20px rgba(79,70,229,0.4)',
          }}>🚄</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: '-0.3px', color: '#f1f5f9' }}>RailMate</div>
            <div style={{ fontSize: 11, color: '#4f46e5', fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase' }}>AI Assistant</div>
          </div>
          {/* Close button (visible only on mobile via CSS) */}
          <button
            className="hamburger-btn"
            onClick={onCloseSidebar}
            aria-label="Close sidebar"
            style={{ marginLeft: 'auto' }}
          >
            <span style={{ fontSize: 20, color: '#94a3b8', lineHeight: 1 }}>✕</span>
          </button>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '16px 12px', overflowY: 'auto' }}>
        <div style={{ fontSize: 11, color: '#334155', fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', padding: '4px 8px', marginBottom: 8 }}>
          Navigation
        </div>
        {NAV_ITEMS.map(item => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                padding: '11px 12px', borderRadius: 12, marginBottom: 4,
                border: 'none', cursor: 'pointer', textAlign: 'left',
                background: active ? 'linear-gradient(135deg, rgba(79,70,229,0.25), rgba(124,58,237,0.15))' : 'transparent',
                color: active ? '#a5b4fc' : '#64748b',
                fontWeight: active ? 600 : 400,
                fontSize: 14,
                transition: 'all 0.2s ease',
                borderLeft: active ? '3px solid #6366f1' : '3px solid transparent',
              }}
              onMouseEnter={e => { if (!active) { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = '#94a3b8'; }}}
              onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b'; }}}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>{item.icon}</span>
              <span>{item.label}</span>
              {active && <span style={{ marginLeft: 'auto', width: 6, height: 6, borderRadius: '50%', background: '#6366f1' }} />}
            </button>
          );
        })}
      </nav>

      {/* User */}
      {user && (
        <div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.04)' }}>
            <div style={{
              width: 34, height: 34, borderRadius: '50%',
              background: 'linear-gradient(135deg, #4f46e5, #f59e0b)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 700, color: 'white',
            }}>
              {user.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
              <div style={{ fontSize: 11, color: '#475569', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
            </div>
            <button onClick={onLogout} title="Logout" style={{ 
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', 
              cursor: 'pointer', color: '#f87171', fontSize: 12, fontWeight: 600, 
              padding: '6px 10px', borderRadius: 6, transition: 'all 0.2s'
            }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; e.currentTarget.style.color = '#fca5a5'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#f87171'; }}
            >
              Logout
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
