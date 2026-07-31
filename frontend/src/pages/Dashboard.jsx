import React, { useState, useEffect } from 'react';

const STATS = [
  { label: 'Trains Tracked',    value: '12,849', icon: '🚄', color: '#6366f1', delta: '+2.4%' },
  { label: 'WL Predictions',   value: '3,210',  icon: '📊', color: '#f59e0b', delta: '+8.1%' },
  { label: 'Reminders Set',    value: '980',    icon: '🔔', color: '#14b8a6', delta: '+5.3%' },
  { label: 'AI Queries Today', value: '4,502',  icon: '🤖', color: '#8b5cf6', delta: '+12.7%' },
];

const QUICK_ACTIONS = [
  { id: 'reminder',     label: 'Set Reminder',    icon: '🔔', desc: 'Never miss booking window' },
  { id: 'wl-predict',  label: 'WL Predictor',    icon: '📊', desc: 'Check confirmation odds' },
  { id: 'delay-predict',label: 'Delay Forecast', icon: '⏱️', desc: 'Track delay risk' },
  { id: 'cancellation', label: 'Refund Calc',    icon: '💰', desc: 'Calculate refund amount' },
];

const TIPS = [
  '🚆 Book tickets exactly 60 days in advance at 8:00 AM for best availability.',
  '🎟️ Tatkal quota opens 1 day before journey — great for last-minute plans.',
  '📱 Use RailMate AI to predict WL confirmation before booking.',
  '🌙 Night trains often have better WL confirmation rates.',
  '💡 Premium Tatkal charges apply from 10 AM on journey-1 day.',
];

export default function Dashboard({ setActiveTab, user }) {
  const [tipIdx, setTipIdx] = useState(0);
  const [animKey, setAnimKey] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setTipIdx(i => (i + 1) % TIPS.length);
      setAnimKey(k => k + 1);
    }, 5000);
    return () => clearInterval(t);
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#070d1f' }}>
      {/* Hero Banner */}
      <div className="dash-hero" style={{
        position: 'relative', height: 320, overflow: 'hidden',
      }}>
        <img
          src="/railway_dash.jpg"
          alt="Railway"
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
        />
        {/* Gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to bottom, rgba(7,13,31,0.4) 0%, rgba(7,13,31,0.7) 60%, rgba(7,13,31,1) 100%)',
        }} />
        {/* Hero text */}
        <div className="dash-hero-text" style={{ position: 'absolute', bottom: 36, left: 36, right: 36 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ padding: '4px 12px', borderRadius: 20, background: 'rgba(99,102,241,0.25)', border: '1px solid rgba(99,102,241,0.4)', color: '#a5b4fc', fontSize: 12, fontWeight: 600 }}>
              🚄 Intelligent Travel
            </span>
          </div>
          <h1 className="dash-hero-title" style={{ fontSize: 36, fontWeight: 800, color: '#fff', letterSpacing: '-1px', lineHeight: 1.1, marginBottom: 10 }}>
            Good {new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening'},{' '}
            <span style={{ background: 'linear-gradient(135deg, #a5b4fc, #fbbf24)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              {user?.name?.split(' ')[0] || 'Traveller'}
            </span>
          </h1>
          <p className="dash-hero-subtitle" style={{ color: '#94a3b8', fontSize: 15 }}>
            Your AI-powered railway companion — smarter journeys, every day.
          </p>
        </div>
      </div>

      <div className="dash-content-pad" style={{ padding: '0 32px 40px' }}>
        {/* Stats Grid */}
        <div className="dash-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 18, marginTop: -40, position: 'relative', zIndex: 10 }}>
          {STATS.map((s, i) => (
            <div key={s.label} className="animate-fade-up" style={{ animationDelay: `${i * 0.08}s`,
              background: 'rgba(13,22,53,0.85)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 18, padding: '22px 22px', backdropFilter: 'blur(20px)',
              transition: 'all 0.3s ease', cursor: 'default',
            }}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = `0 12px 40px ${s.color}25`; e.currentTarget.style.borderColor = s.color + '50'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: s.color + '20', border: `1px solid ${s.color}40`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                  {s.icon}
                </div>
                <span style={{ fontSize: 12, fontWeight: 600, color: '#22c55e', background: 'rgba(34,197,94,0.1)', padding: '3px 8px', borderRadius: 6 }}>
                  {s.delta}
                </span>
              </div>
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9', letterSpacing: '-0.5px' }}>{s.value}</div>
                <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Tip Banner */}
        <div key={animKey} className="animate-fade-up" style={{
          marginTop: 28, padding: '18px 24px',
          background: 'linear-gradient(135deg, rgba(79,70,229,0.15), rgba(245,158,11,0.08))',
          border: '1px solid rgba(99,102,241,0.25)', borderRadius: 14,
          display: 'flex', alignItems: 'center', gap: 14,
        }}>
          <span style={{ fontSize: 22 }}>💡</span>
          <p style={{ color: '#c7d2fe', fontSize: 14, flex: 1 }}>{TIPS[tipIdx]}</p>
        </div>

        {/* Quick Actions */}
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontSize: 16, fontWeight: 700, color: '#e2e8f0', marginBottom: 16, letterSpacing: '-0.2px' }}>
            Quick Actions
          </h3>
          <div className="dash-actions-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {QUICK_ACTIONS.map((a, i) => (
              <button key={a.id} onClick={() => setActiveTab(a.id)}
                className="animate-fade-up"
                style={{
                  animationDelay: `${0.1 + i * 0.07}s`,
                  background: 'rgba(13,22,53,0.7)', border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 16, padding: '22px 18px', cursor: 'pointer', textAlign: 'left',
                  transition: 'all 0.25s ease',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(79,70,229,0.15)'; e.currentTarget.style.borderColor = 'rgba(99,102,241,0.4)'; e.currentTarget.style.transform = 'translateY(-3px)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = 'rgba(13,22,53,0.7)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.transform = 'translateY(0)'; }}
              >
                <div style={{ fontSize: 28, marginBottom: 12 }}>{a.icon}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#f1f5f9', marginBottom: 6 }}>{a.label}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{a.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom grid: Hero image feature + AI CTA */}
        <div className="dash-bottom-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 28 }}>
          {/* Indian Railways Feature */}
          <div style={{
            position: 'relative', borderRadius: 18, overflow: 'hidden', minHeight: 200,
            border: '1px solid rgba(255,255,255,0.07)',
          }}>
            <img src="/railway_hero.jpg" alt="Railway" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.5)' }} />
            <div style={{ position: 'absolute', inset: 0, padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: 'linear-gradient(to top, rgba(7,13,31,0.9) 0%, transparent 60%)' }}>
              <span className="badge badge-info" style={{ width: 'fit-content', marginBottom: 10 }}>🇮🇳 Indian Railways</span>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#fff', marginBottom: 6 }}>60-Day ARP Booking</h3>
              <p style={{ fontSize: 13, color: '#94a3b8' }}>Advance Reservation Period opens 60 days before journey at 8:00 AM</p>
            </div>
          </div>

          {/* AI Chat CTA */}
          <div style={{
            background: 'linear-gradient(135deg, rgba(79,70,229,0.2), rgba(124,58,237,0.15))',
            border: '1px solid rgba(99,102,241,0.3)', borderRadius: 18, padding: 28,
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ fontSize: 36, marginBottom: 14 }}>🤖</div>
              <h3 style={{ fontSize: 20, fontWeight: 800, color: '#f1f5f9', marginBottom: 8 }}>RailMate AI</h3>
              <p style={{ fontSize: 14, color: '#94a3b8', lineHeight: 1.6 }}>
                Ask me anything about your journey — delays, bookings, refunds, or travel tips.
              </p>
            </div>
            <button onClick={() => setActiveTab('ai-agent')}
              style={{
                marginTop: 24, padding: '12px 20px', borderRadius: 12,
                background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                color: 'white', border: 'none', fontWeight: 700, fontSize: 14,
                cursor: 'pointer', transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              Chat with AI →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
