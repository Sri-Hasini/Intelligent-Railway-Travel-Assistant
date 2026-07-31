import React, { useState } from 'react';

// IRCTC Official Cancellation Refund Rules
function calculateRefund({ total_fare, ticket_type, status, hours_before_departure }) {
  const fare = parseFloat(total_fare) || 0;
  const hours = parseFloat(hours_before_departure) || 0;

  // Waitlisted: full refund minus clerkage charge (flat ₹60)
  if (status === 'WL') {
    const deduction = 60;
    return {
      total_fare: fare,
      cancellation_charge: deduction,
      refund_amount: Math.max(0, fare - deduction),
      deduction_percentage: Math.round((deduction / fare) * 100),
      rule: 'Waitlisted – Flat ₹60 clerkage charge deducted',
    };
  }

  // RAC: flat clerkage ₹60
  if (status === 'RAC') {
    const deduction = 60;
    return {
      total_fare: fare,
      cancellation_charge: deduction,
      refund_amount: Math.max(0, fare - deduction),
      deduction_percentage: Math.round((deduction / fare) * 100),
      rule: 'RAC – Flat ₹60 clerkage charge deducted',
    };
  }

  // Tatkal: No refund for confirmed Tatkal tickets
  if (ticket_type === 'TATKAL') {
    return {
      total_fare: fare,
      cancellation_charge: fare,
      refund_amount: 0,
      deduction_percentage: 100,
      rule: 'Tatkal – No refund on confirmed Tatkal tickets',
    };
  }

  // CONFIRMED tickets – time-based slab
  if (hours > 48) {
    // Flat cancellation fee per class
    const flatFee = ticket_type === 'AC' ? 240 : 120;
    const deduction = Math.min(flatFee, fare);
    return {
      total_fare: fare,
      cancellation_charge: deduction,
      refund_amount: Math.max(0, fare - deduction),
      deduction_percentage: Math.round((deduction / fare) * 100),
      rule: `> 48h before – Flat ₹${flatFee} cancellation charge`,
    };
  } else if (hours >= 12 && hours <= 48) {
    const deduction = Math.round(fare * 0.25);
    return {
      total_fare: fare,
      cancellation_charge: deduction,
      refund_amount: Math.max(0, fare - deduction),
      deduction_percentage: 25,
      rule: '12–48h before – 25% cancellation charge',
    };
  } else if (hours >= 4 && hours < 12) {
    const deduction = Math.round(fare * 0.50);
    return {
      total_fare: fare,
      cancellation_charge: deduction,
      refund_amount: Math.max(0, fare - deduction),
      deduction_percentage: 50,
      rule: '4–12h before – 50% cancellation charge',
    };
  } else {
    // < 4h before departure
    return {
      total_fare: fare,
      cancellation_charge: fare,
      refund_amount: 0,
      deduction_percentage: 100,
      rule: '< 4h before – No refund',
    };
  }
}

export default function CancellationModule() {
  const [form, setForm] = useState({ fare: '', days_before_travel: '', ticket_type: 'AC', status: 'CONFIRMED' });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handle = e => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = e => {
    e.preventDefault(); setError(''); setResult(null); setLoading(true);
    try {
      if (!form.fare || !form.days_before_travel) {
        setError('Please fill in all fields.');
        setLoading(false);
        return;
      }
      const res = calculateRefund({
        total_fare: form.fare,
        ticket_type: form.ticket_type,
        status: form.status,
        hours_before_departure: form.days_before_travel,
      });
      setResult(res);
    } catch (err) {
      setError('Calculation failed. Please check your inputs.');
    }
    setLoading(false);
  };

  const POLICY = [
    { label: '>48h before', refund: '₹120/₹240', color: '#22c55e' },
    { label: '12–48h before', refund: '25% Fee', color: '#f59e0b' },
    { label: '4–12h before', refund: '50% Fee', color: '#f97316' },
    { label: '<4h before', refund: 'No Refund', color: '#ef4444' },
  ];

  return (
    <div className="page-container" style={{ padding: 32, maxWidth: 620, margin: '0 auto' }}>
      <div style={{ marginBottom: 32 }}>
        <h2 style={{ fontSize: 24, fontWeight: 800, color: '#f1f5f9', marginBottom: 8 }}>💰 Refund Calculator</h2>
        <p style={{ color: '#64748b', fontSize: 14 }}>Calculate your IRCTC cancellation refund instantly.</p>
      </div>

      {/* Policy Cards */}
      <div className="policy-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 28 }}>
        {POLICY.map(p => (
          <div key={p.label} style={{ textAlign: 'center', padding: '14px 8px', background: `${p.color}10`, border: `1px solid ${p.color}25`, borderRadius: 12 }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: p.color }}>{p.refund}</div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>{p.label}</div>
          </div>
        ))}
      </div>

      <div className="glass-card" style={{ padding: 28 }}>
        <form onSubmit={handleSubmit}>
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div>
              <label className="field-label">Ticket Type</label>
              <select className="input-field" name="ticket_type" value={form.ticket_type} onChange={handle} style={{ cursor: 'pointer' }}>
                <option value="AC">AC Classes (1A/2A/3A/CC)</option>
                <option value="NON_AC">Non-AC (SL/2S)</option>
                <option value="TATKAL">Tatkal</option>
              </select>
            </div>
            <div>
              <label className="field-label">Status</label>
              <select className="input-field" name="status" value={form.status} onChange={handle} style={{ cursor: 'pointer' }}>
                <option value="CONFIRMED">Confirmed</option>
                <option value="RAC">RAC</option>
                <option value="WL">Waitlisted</option>
              </select>
            </div>
          </div>
          <div className="form-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 22 }}>
            <div>
              <label className="field-label">Ticket Fare (₹)</label>
              <input className="input-field" name="fare" type="number" placeholder="e.g. 1500" min="0" value={form.fare} onChange={handle} required />
            </div>
            <div>
              <label className="field-label">Hours Before Journey</label>
              <input className="input-field" name="days_before_travel" type="number" placeholder="e.g. 48" min="0" value={form.days_before_travel} onChange={handle} required />
            </div>
          </div>
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Calculating...' : '💰 Calculate Refund'}
          </button>
        </form>

        {error && <div style={{ marginTop: 20, color: '#f87171', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '12px 16px', fontSize: 13 }}>⚠️ {error}</div>}

        {result && (
          <div style={{ marginTop: 28 }}>
            <div className="result-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <div style={{ padding: '22px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>Original Fare</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#f1f5f9' }}>₹{result.total_fare?.toLocaleString('en-IN')}</div>
              </div>
              <div style={{ padding: '22px', background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 14, textAlign: 'center' }}>
                <div style={{ fontSize: 13, color: '#64748b', marginBottom: 8 }}>Refund Amount</div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#4ade80' }}>₹{result.refund_amount?.toLocaleString('en-IN')}</div>
              </div>
            </div>
            <div style={{ padding: '16px 20px', background: 'rgba(79,70,229,0.1)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 12, textAlign: 'center' }}>
              <span style={{ fontSize: 15, color: '#a5b4fc', fontWeight: 600 }}>{100 - result.deduction_percentage}% refund applicable (₹{result.total_deduction} deducted)</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
