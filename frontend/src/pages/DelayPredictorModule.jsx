import React, { useState } from 'react';
import { predictDelay } from '../services/api';

export default function DelayPredictorModule() {
  const [form, setForm] = useState({ train_number: '', from_station: '', to_station: '', travel_date: '' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault(); setError(''); setResult(null); setLoading(true);
    try {
      const payload = {
        leg1_train: parseInt(form.train_number) || 0,
        leg2_train: parseInt(form.train_number) || 0,
        source: form.from_station,
        transfer_station: form.to_station,
        destination: form.to_station,
        journey_date: form.travel_date,
        layover_minutes: 60
      };
      const res = await predictDelay(payload);
      setResult({
        verdict: res.data.risk_level,
        live_status: res.data.live_status,
        history_stats: res.data.history_stats,
        message: res.data.recommendation
      });
    } catch { setError('Prediction failed. Ensure backend is running.'); }
    setLoading(false);
  };

  const riskColor = result ? (result.verdict?.includes('SAFE') || result.verdict?.includes('LOW') ? '#22c55e' : result.verdict?.includes('MEDIUM') || result.verdict?.includes('MODERATE') ? '#f59e0b' : '#ef4444') : '#6366f1';
  const pct = result ? Math.round(result.delay_probability) : 0;

  return (
    <div className="page-container" style={{ padding: 32, maxWidth: 620, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#f1f5f9', marginBottom: 8 }}>⏱️ Delay Forecast</h2>
        <p style={{ color: '#64748b', fontSize: 14 }}>Predict the delay risk for your train journey.</p>
      </div>

      <div className="glass-card" style={{ padding: 28 }}>
        <form onSubmit={handleSubmit}>
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div>
              <label className="field-label">Train Number</label>
              <input className="input-field" name="train_number" placeholder="e.g. 12302" value={form.train_number} onChange={handle} required />
            </div>
            <div>
              <label className="field-label">Travel Date</label>
              <input className="input-field" name="travel_date" type="date" value={form.travel_date} onChange={handle} required />
            </div>
          </div>
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22 }}>
            <div>
              <label className="field-label">From Station</label>
              <input className="input-field" name="from_station" placeholder="e.g. NDLS" value={form.from_station} onChange={handle} required />
            </div>
            <div>
              <label className="field-label">To Station</label>
              <input className="input-field" name="to_station" placeholder="e.g. MAS" value={form.to_station} onChange={handle} required />
            </div>
          </div>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Analyzing...' : '🔍 Assess Delay Risk'}
          </button>
        </form>

        {error && <div style={{ marginTop: 20, color: '#f87171', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13 }}>⚠️ {error}</div>}

        {result && (
          <div style={{ marginTop: 28 }}>
            
            {/* Live Data Badge */}
            <div style={{ marginBottom: 24, padding: '12px 16px', background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.3)', borderRadius: 10, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, background: '#22c55e', borderRadius: '50%', boxShadow: '0 0 8px #22c55e' }}></span>
                <span style={{ fontSize: 13, color: '#22c55e', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Live-Enhanced Prediction</span>
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
                Generated using real-time data from RailKit + historical ML model
              </div>
              <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, display: 'flex', gap: 16 }}>
                <span>Data Source: RailKit Live API</span>
                <span>Last updated: {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>

            {/* Live Status Section */}
            {result.live_status && (
              <div style={{ marginBottom: 20, padding: '16px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', borderRadius: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 13, color: '#38bdf8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>🔴 LIVE NOW</div>
                
                {result.live_status.is_running ? (
                  <>
                    {result.live_status.train_name && <div style={{ fontSize: 16, color: '#94a3b8', fontWeight: 600, marginBottom: 4 }}>{result.live_status.train_name}</div>}
                    <div style={{ fontSize: 18, color: '#f8fafc', fontWeight: 600 }}>Currently at {result.live_status.current_station}</div>
                    <div style={{ fontSize: 15, color: result.live_status.current_delay_minutes > 0 ? '#f87171' : '#22c55e', marginTop: 4, fontWeight: 700 }}>
                      {result.live_status.current_delay_minutes > 0 ? `Running ${result.live_status.current_delay_minutes} mins late` : 'Running On Time'}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: 16, color: '#f8fafc', fontWeight: 600 }}>Currently Not Running</div>
                )}
                
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>{result.live_status.status_note}</div>
              </div>
            )}
            
            {/* 20-Day Analysis Section */}
            <div style={{ fontSize: 13, color: '#64748b', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, textAlign: 'center' }}>
              📊 Past {result.history_stats?.days_analyzed || 20} Days Analysis
            </div>
            
            <div className="result-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
              <div style={{ padding: '20px', background: `${riskColor}12`, border: `1px solid ${riskColor}30`, borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: riskColor }}>{result.history_stats?.delay_percentage}%</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Delay Frequency</div>
              </div>
              <div style={{ padding: '20px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: '#f1f5f9' }}>{result.history_stats?.average_delay_minutes}<span style={{ fontSize: 16, color: '#64748b' }}>m</span></div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Average Delay</div>
              </div>
            </div>
            
            <div style={{ textAlign: 'center', marginBottom: 16 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: riskColor, padding: '6px 18px', background: `${riskColor}15`, border: `1px solid ${riskColor}30`, borderRadius: 20 }}>
                {result.verdict}
              </span>
            </div>
            <div style={{ padding: '16px 20px', background: 'rgba(255,255,255,0.04)', borderRadius: 12, color: '#94a3b8', fontSize: 14 }}>
              {result.message}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
