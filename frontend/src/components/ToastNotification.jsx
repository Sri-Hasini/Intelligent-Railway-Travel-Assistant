import React, { useState, useEffect, useCallback, useRef } from 'react';

let globalAddToast = null;

/**
 * Call this from anywhere to show a toast popup.
 * type: 'success' | 'warning' | 'info' | 'error'
 */
export function showToast({ title, message, type = 'info', duration = 8000 }) {
  if (globalAddToast) {
    globalAddToast({ title, message, type, duration });
  }
}

const TYPE_CONFIG = {
  success: {
    icon: '✅',
    gradient: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(16,185,129,0.12))',
    border: 'rgba(34,197,94,0.4)',
    titleColor: '#4ade80',
    glow: 'rgba(34,197,94,0.3)',
  },
  warning: {
    icon: '⚠️',
    gradient: 'linear-gradient(135deg, rgba(245,158,11,0.2), rgba(251,146,60,0.12))',
    border: 'rgba(245,158,11,0.4)',
    titleColor: '#fbbf24',
    glow: 'rgba(245,158,11,0.3)',
  },
  info: {
    icon: '🔔',
    gradient: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(124,58,237,0.12))',
    border: 'rgba(99,102,241,0.4)',
    titleColor: '#a5b4fc',
    glow: 'rgba(99,102,241,0.3)',
  },
  error: {
    icon: '❌',
    gradient: 'linear-gradient(135deg, rgba(239,68,68,0.2), rgba(220,38,38,0.12))',
    border: 'rgba(239,68,68,0.4)',
    titleColor: '#f87171',
    glow: 'rgba(239,68,68,0.3)',
  },
};

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  const addToast = useCallback((toast) => {
    const id = ++toastId.current;
    setToasts(prev => [...prev, { ...toast, id, entering: true }]);

    // Mark as entered after animation
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, entering: false } : t));
    }, 50);

    // Auto-dismiss
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== id));
      }, 400);
    }, toast.duration || 8000);
  }, []);

  useEffect(() => {
    globalAddToast = addToast;
    return () => { globalAddToast = null; };
  }, [addToast]);

  const dismissToast = (id) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 400);
  };

  if (toasts.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 16,
      right: 16,
      zIndex: 10000,
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      maxWidth: 400,
      width: 'calc(100vw - 32px)',
      pointerEvents: 'none',
    }}>
      {toasts.map(toast => {
        const config = TYPE_CONFIG[toast.type] || TYPE_CONFIG.info;
        return (
          <div
            key={toast.id}
            style={{
              pointerEvents: 'auto',
              background: config.gradient,
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              border: `1px solid ${config.border}`,
              borderRadius: 16,
              padding: '16px 18px',
              boxShadow: `0 12px 40px rgba(0,0,0,0.5), 0 0 30px ${config.glow}`,
              transform: toast.entering
                ? 'translateX(120%) scale(0.9)'
                : toast.exiting
                ? 'translateX(120%) scale(0.9)'
                : 'translateX(0) scale(1)',
              opacity: toast.entering ? 0 : toast.exiting ? 0 : 1,
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              display: 'flex',
              gap: 12,
              alignItems: 'flex-start',
              cursor: 'pointer',
            }}
            onClick={() => dismissToast(toast.id)}
          >
            {/* Icon */}
            <div style={{
              width: 42, height: 42, borderRadius: 12,
              background: 'rgba(0,0,0,0.25)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 20, flexShrink: 0,
              border: `1px solid ${config.border}`,
            }}>
              {config.icon}
            </div>

            {/* Content */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                fontSize: 14, fontWeight: 700, color: config.titleColor,
                marginBottom: 4, letterSpacing: '-0.2px',
              }}>
                {toast.title}
              </div>
              <div style={{
                fontSize: 13, color: '#cbd5e1', lineHeight: 1.5,
                wordBreak: 'break-word',
              }}>
                {toast.message}
              </div>
            </div>

            {/* Close button */}
            <button
              onClick={(e) => { e.stopPropagation(); dismissToast(toast.id); }}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#94a3b8',
                width: 24, height: 24, borderRadius: 6,
                cursor: 'pointer', fontSize: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, transition: 'all 0.2s',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.15)'; e.currentTarget.style.color = '#e2e8f0'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#94a3b8'; }}
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
