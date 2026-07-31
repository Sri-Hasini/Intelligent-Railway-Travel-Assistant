import React, { useState } from 'react';
import { loginUser } from '../services/api';

export default function LoginPage({ onLogin, onGoRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginUser({ email, password });
      localStorage.setItem('railmate_token', res.data.access_token);
      localStorage.setItem('railmate_user', JSON.stringify(res.data.user));
      onLogin(res.data.user);
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Background Image */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: 'url(/railway_hero.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        filter: 'brightness(0.3)',
        zIndex: 0,
      }} />

      {/* Overlay gradient */}
      <div style={{
        position: 'absolute', inset: 0,
        background: 'linear-gradient(135deg, rgba(7,13,31,0.9) 0%, rgba(79,70,229,0.2) 100%)',
        zIndex: 1,
      }} />

      {/* Card */}
      <div className="auth-card animate-fade-up" style={{
        position: 'relative', zIndex: 2,
        width: '100%', maxWidth: 440,
        margin: '0 20px',
        padding: '44px 40px',
        background: 'rgba(13,22,53,0.85)',
        border: '1px solid rgba(99,102,241,0.25)',
        borderRadius: 24,
        backdropFilter: 'blur(40px)',
        boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 60px rgba(79,70,229,0.15)',
      }}>
        {/* Logo / Brand */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div className="auth-logo-icon" style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 64, height: 64, borderRadius: 18,
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
            fontSize: 28, marginBottom: 16,
            boxShadow: '0 0 30px rgba(79,70,229,0.5)',
          }}>🚄</div>
          <h1 className="auth-title" style={{
            fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px',
            background: 'linear-gradient(135deg, #a5b4fc, #f59e0b)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>RailMate AI</h1>
          <p style={{ color: '#64748b', fontSize: 13, marginTop: 6 }}>
            Intelligent Railway Travel Assistant
          </p>
        </div>

        <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#f1f5f9' }}>
          Welcome back
        </h2>
        <p style={{ color: '#64748b', fontSize: 14, marginBottom: 28 }}>
          Sign in to your account to continue
        </p>

        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)',
            borderRadius: 10, padding: '12px 16px', color: '#f87171',
            fontSize: 13, marginBottom: 20,
          }}>⚠️ {error}</div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 18 }}>
            <label className="field-label">Email Address</label>
            <input
              className="input-field"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: 28 }}>
            <label className="field-label">Password</label>
            <input
              className="input-field"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? (
              <span>Signing in<span style={{ animation: 'fadeIn 1s infinite' }}>...</span></span>
            ) : 'Sign In →'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 24, color: '#64748b', fontSize: 14 }}>
          Don't have an account?{' '}
          <button
            onClick={onGoRegister}
            style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}
          >
            Create account
          </button>
        </p>
      </div>
    </div>
  );
}
