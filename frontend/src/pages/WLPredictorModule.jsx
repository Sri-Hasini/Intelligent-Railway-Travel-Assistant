import React, { useState } from 'react';
import { predictWL } from '../services/api';

export default function WLPredictorModule() {
  const [form, setForm] = useState({ train_number: '', travel_date: '', wl_position: '', quota: 'GN' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault(); setError(''); setResult(null); setLoading(true);
    try {
      const payload = {
        train_number: parseInt(form.train_number),
        journey_date: form.travel_date,
        waiting_number: parseInt(form.wl_position),
        quota: form.quota,
        class_type: "3A", // Default
        intent_tag: "CONFIRMED"
      };
      const res = await predictWL(payload);
      setResult(res.data);
    } catch { setError('Prediction failed. Ensure backend is running.'); }
    setLoading(false);
  };

  const verdictColor = result ? (result.verdict?.includes('LIKELY') ? '#22c55e' : result.verdict?.includes('UNCERTAIN') ? '#f59e0b' : '#ef4444') : '#6366f1';
  const pct = result ? Math.round(result.confirmation_probability) : 0;

  return (
    <div className="page-container" style={{ padding: 32, maxWidth: 620, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#f1f5f9', marginBottom: 8 }}>📊 WL Confirmation Predictor</h2>
        <p style={{ color: '#64748b', fontSize: 14 }}>Predict your waiting list ticket's chances of confirmation.</p>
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
              <label className="field-label">WL Position</label>
              <input className="input-field" name="wl_position" type="number" placeholder="e.g. 15" min="1" value={form.wl_position} onChange={handle} required />
            </div>
            <div>
              <label className="field-label">Quota</label>
              <select className="input-field" name="quota" value={form.quota} onChange={handle} style={{ cursor: 'pointer' }}>
                <option value="GN">General (GN)</option>
                <option value="TQ">Tatkal (TQ)</option>
                <option value="LD">Ladies (LD)</option>
                <option value="SS">Senior Citizen</option>
              </select>
            </div>
          </div>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Predicting...' : '🔮 Predict Confirmation'}
          </button>
        </form>

        {error && <div style={{ marginTop: 20, color: '#f87171', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13 }}>⚠️ {error}</div>}

        {result && (
          <div style={{ marginTop: 28 }}>
            {/* Probability ring visual */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <div style={{
                display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                width: 140, height: 140, borderRadius: '50%',
                background: `conic-gradient(${verdictColor} ${pct * 3.6}deg, rgba(255,255,255,0.06) 0deg)`,
                boxShadow: `0 0 40px ${verdictColor}40`,
              }}>
                <div style={{ width: 110, height: 110, borderRadius: '50%', background: '#0d1635', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ fontSize: 30, fontWeight: 800, color: verdictColor }}>{pct}%</div>
                  <div style={{ fontSize: 10, color: '#64748b', fontWeight: 600 }}>CHANCE</div>
                </div>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <span style={{ fontSize: 15, fontWeight: 700, color: verdictColor, padding: '6px 18px', background: `${verdictColor}15`, border: `1px solid ${verdictColor}30`, borderRadius: 20 }}>
                {result.verdict}
              </span>
            </div>
            <div style={{ padding: '16px 20px', background: 'rgba(255,255,255,0.04)', borderRadius: 12, color: '#94a3b8', fontSize: 14, lineHeight: 1.6 }}>
              {result.message}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
