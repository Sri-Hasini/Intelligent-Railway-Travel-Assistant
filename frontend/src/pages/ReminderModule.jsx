import React, { useState, useEffect, useRef } from 'react';
import { calculateARP } from '../services/api';
import { showToast } from '../components/ToastNotification';

// Returns the localStorage key scoped to the current user
function getUserId() {
  try {
    const u = JSON.parse(localStorage.getItem('railmate_user'));
    return u?.id ? String(u.id) : 'guest';
  } catch { return 'guest'; }
}
function getUserName() {
  try {
    const u = JSON.parse(localStorage.getItem('railmate_user'));
    return u?.name || u?.email || 'Guest';
  } catch { return 'Guest'; }
}
function storageKey() { return `railmate_reminders_${getUserId()}`; }
function notifiedKey() { return `railmate_notified_${getUserId()}`; }
function loadReminders() {
  try { return JSON.parse(localStorage.getItem(storageKey())) || []; } catch { return []; }
}
function saveReminders(list) { localStorage.setItem(storageKey(), JSON.stringify(list)); }
function loadNotifiedIds() {
  try { return JSON.parse(localStorage.getItem(notifiedKey())) || []; } catch { return []; }
}
function saveNotifiedIds(ids) { localStorage.setItem(notifiedKey(), JSON.stringify(ids)); }

export default function ReminderModule() {
  const [date, setDate] = useState('');
  const [currentUser] = useState(getUserName);
  const [reminders, setReminders] = useState(loadReminders);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const hasCheckedOnLoad = useRef(false);

  // ── On-load: check all saved reminders for any that are due ──
  useEffect(() => {
    if (hasCheckedOnLoad.current) return;
    hasCheckedOnLoad.current = true;

    const today = new Date().toISOString().split('T')[0];
    const notifiedIds = loadNotifiedIds();
    const saved = loadReminders();
    let newNotifiedIds = [...notifiedIds];
    let toastCount = 0;

    saved.forEach((r) => {
      // Skip if already notified for this reminder
      if (notifiedIds.includes(r.id)) return;

      // Case 1: Booking is already open
      if (r.booking_open_date <= today) {
        setTimeout(() => {
          showToast({
            title: '🟢 Booking is OPEN!',
            message: `Booking for your journey on ${formatDateStatic(r.journey_date)} opened on ${formatDateStatic(r.booking_open_date)} at 8:00 AM. Book now on IRCTC!`,
            type: 'success',
            duration: 12000,
          });
        }, toastCount * 1200);
        toastCount++;
        newNotifiedIds.push(r.id);
      }
      // Case 2: Reminder date has arrived (1 day before booking opens)
      else if (r.reminder_date <= today) {
        setTimeout(() => {
          showToast({
            title: '🔔 Booking Opens Tomorrow!',
            message: `Reminder: Booking for journey on ${formatDateStatic(r.journey_date)} opens TOMORROW (${formatDateStatic(r.booking_open_date)}) at 8:00 AM. Get ready!`,
            type: 'warning',
            duration: 12000,
          });
        }, toastCount * 1200);
        toastCount++;
        newNotifiedIds.push(r.id);
      }
      // Case 3: Booking opens within 3 days
      else if (r.days_until_booking <= 3 && r.days_until_booking > 0) {
        setTimeout(() => {
          showToast({
            title: '🔥 Booking Opens Soon!',
            message: `Only ${r.days_until_booking} day(s) until booking opens for your journey on ${formatDateStatic(r.journey_date)}!`,
            type: 'warning',
            duration: 10000,
          });
        }, toastCount * 1200);
        toastCount++;
        newNotifiedIds.push(r.id);
      }
    });

    if (newNotifiedIds.length > notifiedIds.length) {
      saveNotifiedIds(newNotifiedIds);
    }

    // Also try browser notification API
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Helper to format a date string (static version for use outside JSX)
  function formatDateStatic(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // ── Background checker: fires every 30s to check if any reminder is now due ──
  useEffect(() => {
    const interval = setInterval(() => {
      const today = new Date().toISOString().split('T')[0];
      const notifiedIds = loadNotifiedIds();
      const saved = loadReminders();
      let newNotifiedIds = [...notifiedIds];
      let didNotify = false;

      saved.forEach((r) => {
        if (notifiedIds.includes(r.id)) return;

        if (r.booking_open_date <= today) {
          showToast({
            title: '🟢 Booking is OPEN!',
            message: `Booking for journey on ${formatDateStatic(r.journey_date)} is now open! Book at IRCTC now.`,
            type: 'success',
            duration: 15000,
          });
          // Also try browser notification
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification('🚄 Booking Open!', { body: `Booking for journey on ${formatDateStatic(r.journey_date)} is now open!`, icon: '/favicon.ico' });
          }
          newNotifiedIds.push(r.id);
          didNotify = true;
        } else if (r.reminder_date <= today) {
          showToast({
            title: '🔔 Booking Opens Tomorrow!',
            message: `Booking for journey on ${formatDateStatic(r.journey_date)} opens tomorrow at 8:00 AM!`,
            type: 'warning',
            duration: 15000,
          });
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification('🔔 Reminder!', { body: `Booking opens tomorrow for journey on ${formatDateStatic(r.journey_date)}!`, icon: '/favicon.ico' });
          }
          newNotifiedIds.push(r.id);
          didNotify = true;
        }
      });

      if (didNotify) {
        saveNotifiedIds(newNotifiedIds);
      }
    }, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const testNotification = () => {
    showToast({
      title: '🔔 Test Reminder',
      message: 'Your notifications are working perfectly! You\'ll get popups like this when booking windows open.',
      type: 'info',
      duration: 6000,
    });
    // Also test browser notification
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification('Test Reminder', { body: 'Your browser notifications are also working!', icon: '/favicon.ico' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setResult(null); setLoading(true);
    try {
      const res = await calculateARP(date);
      if (res.data.error) {
        setError(res.data.error);
      } else {
        const data = res.data;
        setResult(data);
        // Persist reminder to localStorage
        const entry = {
          id: Date.now(),
          journey_date: data.journey_date,
          journey_date_formatted: data.journey_date_formatted,
          booking_open_date: data.booking_open_date,
          reminder_date: data.reminder_date,
          days_until_booking: data.days_until_booking,
          days_until_reminder: data.days_until_reminder,
          status: data.status,
          tatkal_ac_opening: data.tatkal_ac_opening,
          tatkal_sleeper_opening: data.tatkal_sleeper_opening,
          saved_at: new Date().toISOString(),
        };
        const updated = [entry, ...reminders.filter(r => r.journey_date !== data.journey_date)];
        saveReminders(updated);
        setReminders(updated);

        // ── Show immediate popup based on status ──
        if (data.status === 'OPEN_NOW') {
          showToast({
            title: '🟢 Booking is Already OPEN!',
            message: `Booking for ${formatDateStatic(data.journey_date)} opened on ${formatDateStatic(data.booking_open_date)} at 8:00 AM. Go book now!`,
            type: 'success',
            duration: 10000,
          });
        } else if (data.days_until_booking <= 1) {
          showToast({
            title: '🔥 Booking Opens Tomorrow!',
            message: `Booking for ${formatDateStatic(data.journey_date)} opens TOMORROW at 8:00 AM. Set your alarm!`,
            type: 'warning',
            duration: 10000,
          });
        } else if (data.days_until_booking <= 3) {
          showToast({
            title: '⚡ Booking Opens Very Soon!',
            message: `Only ${data.days_until_booking} days until booking opens for ${formatDateStatic(data.journey_date)}. Reminder saved!`,
            type: 'warning',
            duration: 8000,
          });
        } else {
          showToast({
            title: '✅ Reminder Saved!',
            message: `We'll notify you when booking opens for ${formatDateStatic(data.journey_date)}. Booking opens on ${formatDateStatic(data.booking_open_date)}.`,
            type: 'info',
            duration: 6000,
          });
        }
      }
    } catch (err) {
      setError('Failed to calculate. Please try again.');
      showToast({
        title: '❌ Calculation Failed',
        message: 'Could not connect to the server. Please ensure the backend is running.',
        type: 'error',
        duration: 6000,
      });
    }
    setLoading(false);
  };

  const minDate = new Date();
  minDate.setDate(minDate.getDate() + 1);
  const minStr = minDate.toISOString().split('T')[0];

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const cardStyle = {
    background: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: '16px 18px',
    border: '1px solid rgba(255,255,255,0.06)',
  };

  const labelStyle = { fontSize: 11, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 };
  const valueStyle = { fontSize: 16, fontWeight: 700, color: '#e2e8f0' };

  return (
    <div className="page-container" style={{ padding: 32, maxWidth: 680, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#f1f5f9', marginBottom: 8 }}>🔔 Reservation Reminder</h2>
        <p style={{ color: '#64748b', fontSize: 14 }}>Enter your journey date — we'll calculate when IRCTC booking opens &amp; save a reminder for you.</p>
        {/* Per-user scope indicator */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginTop: 10, background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.25)', borderRadius: 20, padding: '4px 14px' }}>
          <span style={{ fontSize: 13 }}>👤</span>
          <span style={{ fontSize: 12, color: '#a5b4fc', fontWeight: 600 }}>Reminders for: {currentUser}</span>
        </div>
      </div>

      <div className="glass-card" style={{ padding: 28 }}>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 22 }}>
            <label className="field-label">Journey Date</label>
            <input className="input-field" type="date" value={date} min={minStr} onChange={e => setDate(e.target.value)} required />
          </div>
          <div className="reminder-btn-row" style={{ display: 'flex', gap: 12 }}>
            <button className="btn-primary" type="submit" disabled={loading} style={{ flex: 1 }}>
              {loading ? 'Calculating...' : '🔍 Calculate Booking & Reminder Dates'}
            </button>
            <button 
              type="button" 
              onClick={testNotification}
              style={{
                background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)',
                color: '#60a5fa', padding: '12px 20px', borderRadius: 8, fontWeight: 600,
                cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              🔔 Test Popup
            </button>
          </div>
        </form>

        {error && <div style={{ marginTop: 20, color: '#f87171', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13 }}>⚠️ {error}</div>}

        {result && (
          <div style={{ marginTop: 28 }}>
            {/* Main Message */}
            <div style={{
              padding: '18px 22px', borderRadius: 14, marginBottom: 20,
              background: result.status === 'OPEN_NOW'
                ? 'linear-gradient(135deg, rgba(34,197,94,0.15), rgba(16,185,129,0.08))'
                : 'linear-gradient(135deg, rgba(79,70,229,0.15), rgba(124,58,237,0.08))',
              border: `1px solid ${result.status === 'OPEN_NOW' ? 'rgba(34,197,94,0.3)' : 'rgba(99,102,241,0.25)'}`,
            }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: result.status === 'OPEN_NOW' ? '#4ade80' : '#a5b4fc', lineHeight: 1.5 }}>
                {result.message}
              </div>
            </div>

            {/* Date Calculation Breakdown */}
            <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
              <div style={cardStyle}>
                <div style={labelStyle}>🚆 Journey Date</div>
                <div style={valueStyle}>{formatDate(result.journey_date)}</div>
              </div>
              <div style={cardStyle}>
                <div style={labelStyle}>📅 Booking Opens</div>
                <div style={{ ...valueStyle, color: '#a5b4fc' }}>{formatDate(result.booking_open_date)}</div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>at 08:00 AM IST</div>
              </div>
            </div>

            {/* Days Countdown Row */}
            <div className="reminder-countdown-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
              <div style={{
                ...cardStyle,
                background: 'rgba(245,158,11,0.08)',
                border: '1px solid rgba(245,158,11,0.2)',
                textAlign: 'center', padding: '20px 18px',
              }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: '#fbbf24', lineHeight: 1 }}>{result.days_until_booking}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6, fontWeight: 500 }}>days until booking opens</div>
              </div>
              <div style={{
                ...cardStyle,
                background: 'rgba(168,85,247,0.08)',
                border: '1px solid rgba(168,85,247,0.2)',
                textAlign: 'center', padding: '20px 18px',
              }}>
                <div style={{ fontSize: 36, fontWeight: 900, color: '#c084fc', lineHeight: 1 }}>{result.days_until_reminder}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 6, fontWeight: 500 }}>days until reminder fires</div>
              </div>
            </div>

            {/* Reminder Info */}
            <div style={{
              ...cardStyle,
              background: 'rgba(34,211,238,0.06)',
              border: '1px solid rgba(34,211,238,0.2)',
              marginBottom: 16,
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <span style={{ fontSize: 24 }}>⏰</span>
                <div>
                  <div style={{ ...labelStyle, color: '#67e8f9' }}>Reminder Date</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#e2e8f0', marginBottom: 4 }}>{formatDate(result.reminder_date)}</div>
                  <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>{result.reminder_message}</div>
                </div>
              </div>
            </div>

            {/* Calculation Breakdown */}
            <div style={{
              ...cardStyle,
              background: 'rgba(255,255,255,0.02)',
              marginBottom: 16,
            }}>
              <div style={{ ...labelStyle, marginBottom: 12, color: '#94a3b8' }}>📐 How it's calculated</div>
              <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span>Journey Date</span>
                  <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{result.journey_date_formatted}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span>ARP (Advance Reservation Period)</span>
                  <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{result.arp_days} days</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span>Booking Opens (Journey − {result.arp_days} days)</span>
                  <span style={{ color: '#a5b4fc', fontWeight: 600 }}>{formatDate(result.booking_open_date)} at 8 AM</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 6, marginBottom: 6 }}>
                  <span>Reminder (1 day before booking)</span>
                  <span style={{ color: '#67e8f9', fontWeight: 600 }}>{formatDate(result.reminder_date)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Today's Date</span>
                  <span style={{ color: '#e2e8f0', fontWeight: 600 }}>{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
              </div>
            </div>

            {/* Tatkal Info */}
            <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div style={{ ...cardStyle, background: 'rgba(251,146,60,0.06)', border: '1px solid rgba(251,146,60,0.15)' }}>
                <div style={labelStyle}>⚡ Tatkal AC Opens</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fdba74' }}>{result.tatkal_ac_opening}</div>
              </div>
              <div style={{ ...cardStyle, background: 'rgba(251,146,60,0.06)', border: '1px solid rgba(251,146,60,0.15)' }}>
                <div style={labelStyle}>⚡ Tatkal Non-AC Opens</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fdba74' }}>{result.tatkal_sleeper_opening}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── MY REMINDERS LIST ── */}
      <div style={{ marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, color: '#f1f5f9', margin: 0 }}>
            📋 My Reminders
            <span style={{ marginLeft: 10, fontSize: 13, fontWeight: 600, background: 'rgba(99,102,241,0.2)', color: '#a5b4fc', padding: '2px 10px', borderRadius: 20, border: '1px solid rgba(99,102,241,0.3)' }}>
              {reminders.length}
            </span>
          </h3>
          {reminders.length > 0 && (
            <button
              onClick={() => { saveReminders([]); setReminders([]); }}
              style={{ fontSize: 12, color: '#f87171', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', padding: '5px 14px', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}
            >
              Clear All
            </button>
          )}
        </div>

        {reminders.length === 0 ? (
          <div className="glass-card" style={{ padding: 40, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🗓️</div>
            <div style={{ color: '#64748b', fontSize: 14 }}>No reminders saved yet. Calculate a journey date above to add one!</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {reminders.map((r) => {
              const today = new Date().toISOString().split('T')[0];
              let badge;
              if (r.booking_open_date <= today) badge = { label: '🟢 Booking Open', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', border: 'rgba(34,197,94,0.3)' };
              else if (r.days_until_booking <= 3) badge = { label: '🔥 Opens Soon', color: '#f97316', bg: 'rgba(249,115,22,0.12)', border: 'rgba(249,115,22,0.3)' };
              else if (r.reminder_date <= today) badge = { label: '🔔 Reminder Fired', color: '#a78bfa', bg: 'rgba(167,139,250,0.12)', border: 'rgba(167,139,250,0.3)' };
              else badge = { label: '⏳ Upcoming', color: '#60a5fa', bg: 'rgba(96,165,250,0.1)', border: 'rgba(96,165,250,0.25)' };

              const fmt = (ds) => { if (!ds) return '—'; const d = new Date(ds + 'T00:00:00'); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

              return (
                <div key={r.id} className="glass-card" style={{ padding: '20px 24px', borderRadius: 14 }}>
                  {/* Status + delete */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 20, color: badge.color, background: badge.bg, border: `1px solid ${badge.border}` }}>
                      {badge.label}
                    </span>
                    <button
                      onClick={() => { const u = reminders.filter(x => x.id !== r.id); saveReminders(u); setReminders(u); }}
                      style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', width: 30, height: 30, borderRadius: 8, cursor: 'pointer', fontSize: 14 }}
                      title="Delete reminder"
                    >✕</button>
                  </div>

                  {/* Dates grid */}
                  <div className="reminder-dates-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>🚆 Journey Date</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#f1f5f9' }}>{fmt(r.journey_date)}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>📅 Booking Opens</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#a5b4fc' }}>{fmt(r.booking_open_date)}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>at 08:00 AM</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>⏰ Reminder On</div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: '#67e8f9' }}>{fmt(r.reminder_date)}</div>
                      <div style={{ fontSize: 11, color: '#64748b' }}>at 07:45 AM</div>
                    </div>
                  </div>

                  {/* Pills */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, background: 'rgba(251,191,36,0.1)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.2)', fontWeight: 600 }}>
                      {r.days_until_booking > 0 ? `${r.days_until_booking}d to booking` : 'Booking open!'}
                    </span>
                    <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, background: 'rgba(192,132,252,0.1)', color: '#c084fc', border: '1px solid rgba(192,132,252,0.2)', fontWeight: 600 }}>
                      {r.days_until_reminder > 0 ? `${r.days_until_reminder}d to reminder` : 'Reminder fired!'}
                    </span>
                    <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, background: 'rgba(251,146,60,0.1)', color: '#fdba74', border: '1px solid rgba(251,146,60,0.2)', fontWeight: 600 }}>
                      ⚡ Tatkal AC: {r.tatkal_ac_opening?.split(' at ')[0]}
                    </span>
                    <span style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, background: 'rgba(251,146,60,0.08)', color: '#fdba74', border: '1px solid rgba(251,146,60,0.15)', fontWeight: 600 }}>
                      ⚡ Non-AC: {r.tatkal_sleeper_opening?.split(' at ')[0]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
