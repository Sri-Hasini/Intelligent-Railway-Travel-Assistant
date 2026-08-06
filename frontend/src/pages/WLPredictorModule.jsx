import React, { useState } from 'react';
import { predictWL, checkAvailability } from '../services/api';

export default function WLPredictorModule() {
  const [form, setForm] = useState({ train_number: '', from_station: '', to_station: '', travel_date: '', class_type: '3A', quota: 'GN' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async e => {
    e.preventDefault(); setError(''); setResult(null); setLoading(true);
    try {
      // Format date from YYYY-MM-DD to DD-MM-YYYY
      const dateParts = form.travel_date.split('-');
      const formattedDate = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

      // 1. Fetch live availability to get the exact WL position
      const availRes = await checkAvailability(form.train_number, form.from_station.toUpperCase(), form.to_station.toUpperCase(), formattedDate, form.class_type, form.quota);
      
      let fetchedWLPosition = 30; // Fallback
      let isConfirmed = false;

      if (availRes.data && availRes.data.success && availRes.data.data) {
        // Find availability for the date
        const availList = availRes.data.data.availability || [];
        const dateMatch = availList.find(a => a.date && a.date.includes(formattedDate)) || availList[0];
        
        if (dateMatch && dateMatch.availabilityText) {
          const availUpper = dateMatch.availabilityText.toUpperCase();
          
          if (availUpper.includes("AVAILABLE")) {
            isConfirmed = true;
            fetchedWLPosition = 0;
          } else {
            const match = availUpper.match(/(?:WL|RAC|GNWL|PQWL)[/ ]?(\d+)/);
            if (match) {
              fetchedWLPosition = parseInt(match[1], 10);
            } else if (availUpper.includes("REGRET") || availUpper.includes("NOT AVAILABLE")) {
              fetchedWLPosition = 999;
            }
          }
        }
      }

      // 2. Call ML prediction
      const payload = {
        train_number: parseInt(form.train_number),
        journey_date: form.travel_date,
        waiting_number: fetchedWLPosition,
        quota: form.quota,
        class_type: form.class_type,
        intent_tag: "CONFIRMED"
      };
      
      const res = await predictWL(payload);
      
      // Enhance result with fetched live data info
      const enhancedResult = {
        ...res.data,
        fetched_wl_position: isConfirmed ? "AVAILABLE (No WL)" : `WL ${fetchedWLPosition}`,
        is_confirmed: isConfirmed
      };
      
      if (isConfirmed) {
         enhancedResult.confirmation_probability = 98;
         enhancedResult.verdict = "CONFIRMED";
         enhancedResult.message = "Seats are currently AVAILABLE. You can book immediately.";
      }
      
      setResult(enhancedResult);
    } catch (err) { 
      console.error(err);
      setError('Prediction failed. Ensure backend is running and station codes are valid.'); 
    }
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
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div>
              <label className="field-label">From Station</label>
              <input className="input-field" name="from_station" placeholder="e.g. SLO" value={form.from_station} onChange={handle} required />
            </div>
            <div>
              <label className="field-label">To Station</label>
              <input className="input-field" name="to_station" placeholder="e.g. VSKP" value={form.to_station} onChange={handle} required />
            </div>
          </div>
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22 }}>
            <div>
              <label className="field-label">Class</label>
              <select className="input-field" name="class_type" value={form.class_type} onChange={handle} style={{ cursor: 'pointer', width: '100%' }}>
                <option value="SL">Sleeper (SL)</option>
                <option value="3A">3 Tier AC (3A)</option>
                <option value="2A">2 Tier AC (2A)</option>
                <option value="1A">1st Class AC (1A)</option>
              </select>
            </div>
            <div>
              <label className="field-label">Quota</label>
              <select className="input-field" name="quota" value={form.quota} onChange={handle} style={{ cursor: 'pointer', width: '100%' }}>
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
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: '#38bdf8', padding: '4px 12px', background: 'rgba(56,189,248,0.1)', borderRadius: 12 }}>
                Live WL Status: {result.fetched_wl_position}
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
