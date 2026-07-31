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
        delay_probability: res.data.miss_probability,
        estimated_delay_minutes: res.data.expected_delay_minutes,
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
            <div className="result-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
              <div style={{ padding: '20px', background: `${riskColor}12`, border: `1px solid ${riskColor}30`, borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: riskColor }}>{pct}%</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Delay Probability</div>
              </div>
              <div style={{ padding: '20px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 32, fontWeight: 800, color: '#f1f5f9' }}>{result.estimated_delay_minutes}<span style={{ fontSize: 16, color: '#64748b' }}>m</span></div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>Est. Delay</div>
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
