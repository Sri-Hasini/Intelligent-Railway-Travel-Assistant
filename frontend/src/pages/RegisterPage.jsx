import React, { useState } from 'react';
import { registerUser } from '../services/api';

export default function RegisterPage({ onLogin, onGoLogin }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) { setError('Passwords do not match.'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    setLoading(true);
    try {
      const res = await registerUser({ name: form.name, email: form.email, password: form.password });
      localStorage.setItem('railmate_token', res.data.access_token);
      localStorage.setItem('railmate_user', JSON.stringify(res.data.user));
      onLogin(res.data.user);
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/railway_hero.jpg)', backgroundSize: 'cover', backgroundPosition: 'center', filter: 'brightness(0.25)', zIndex: 0 }} />
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(7,13,31,0.92) 0%, rgba(124,58,237,0.18) 100%)', zIndex: 1 }} />

      <div className="auth-card animate-fade-up" style={{
        position: 'relative', zIndex: 2, width: '100%', maxWidth: 460, margin: '0 20px',
        padding: '40px 40px', background: 'rgba(13,22,53,0.88)',
        border: '1px solid rgba(99,102,241,0.25)', borderRadius: 24,
        backdropFilter: 'blur(40px)', boxShadow: '0 30px 80px rgba(0,0,0,0.6), 0 0 60px rgba(79,70,229,0.15)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div className="auth-logo-icon" style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 60, height: 60, borderRadius: 16,
            background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', fontSize: 26, marginBottom: 14,
            boxShadow: '0 0 30px rgba(79,70,229,0.5)',
          }}>🚄</div>
          <h1 className="auth-title" style={{ fontSize: 24, fontWeight: 800, background: 'linear-gradient(135deg, #a5b4fc, #f59e0b)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            RailMate AI
          </h1>
          <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>Intelligent Railway Travel Assistant</p>
        </div>

        <h2 style={{ fontSize: 19, fontWeight: 700, marginBottom: 6, color: '#f1f5f9' }}>Create your account</h2>
        <p style={{ color: '#64748b', fontSize: 13, marginBottom: 24 }}>Join thousands of smart travellers</p>

        {error && (
          <div style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 10, padding: '12px 16px', color: '#f87171', fontSize: 13, marginBottom: 18 }}>
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label className="field-label">Full Name</label>
            <input className="input-field" name="name" type="text" placeholder="Your full name" value={form.name} onChange={handle} required />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="field-label">Email Address</label>
            <input className="input-field" name="email" type="email" placeholder="you@example.com" value={form.email} onChange={handle} required />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label className="field-label">Password</label>
            <input className="input-field" name="password" type="password" placeholder="Min. 6 characters" value={form.password} onChange={handle} required />
          </div>
          <div style={{ marginBottom: 28 }}>
            <label className="field-label">Confirm Password</label>
            <input className="input-field" name="confirm" type="password" placeholder="Repeat password" value={form.confirm} onChange={handle} required />
          </div>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Creating account...' : 'Create Account →'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 22, color: '#64748b', fontSize: 14 }}>
          Already have an account?{' '}
          <button onClick={onGoLogin} style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
