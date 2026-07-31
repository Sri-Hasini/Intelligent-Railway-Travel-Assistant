import React, { useState, useRef, useEffect } from 'react';
import { sendChat } from '../services/api';

const SUGGESTIONS = [
  'How do I check my WL status?',
  'What is the refund policy for cancellation?',
  'When does Tatkal booking open?',
  'How accurate is the delay predictor?',
];

export default function AIAgentChat({ user }) {
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: `👋 Hi ${user?.name?.split(' ')[0] || 'there'}! I'm **RailMate AI**, your intelligent railway travel assistant.\n\nI can help you with:\n• 🔔 Reservation reminders & booking tips\n• 📊 Waiting list prediction insights\n• ⏱️ Train delay forecasts\n• 💰 Cancellation & refund information\n\nHow can I assist you today?`,
      time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const send = async (text) => {
    const msg = text || input.trim();
    if (!msg) return;
    setInput('');
    const time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setMessages(m => [...m, { role: 'user', text: msg, time }]);
    setLoading(true);
    try {
      const res = await sendChat(msg, user?.id || 'guest');
      setMessages(m => [...m, { role: 'bot', text: res.data.reply, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }]);
    } catch {
      setMessages(m => [...m, { role: 'bot', text: '⚠️ Sorry, I could not connect to the server. Please ensure the backend is running.', time }]);
    }
    setLoading(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)', background: '#070d1f' }}>
      {/* Header */}
      <div className="chat-header" style={{ padding: '20px 28px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(13,22,53,0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 14, background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, boxShadow: '0 0 20px rgba(79,70,229,0.4)' }}>🤖</div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#f1f5f9' }}>RailMate AI</div>
            <div style={{ fontSize: 12, color: '#22c55e', display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} /> Online
            </div>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {messages.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 10 }}>
            {m.role === 'bot' && (
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>🤖</div>
            )}
            <div className="chat-bubble" style={{ maxWidth: '72%' }}>
              <div style={{
                padding: '13px 18px', borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: m.role === 'user' ? 'linear-gradient(135deg, #4f46e5, #7c3aed)' : 'rgba(13,22,53,0.9)',
                border: m.role === 'bot' ? '1px solid rgba(255,255,255,0.08)' : 'none',
                color: '#f1f5f9', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap',
              }}>
                {m.text}
              </div>
              <div style={{ fontSize: 11, color: '#475569', marginTop: 4, textAlign: m.role === 'user' ? 'right' : 'left' }}>{m.time}</div>
            </div>
            {m.role === 'user' && (
              <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #f59e0b, #ef4444)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: 'white', flexShrink: 0 }}>
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg, #4f46e5, #7c3aed)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🤖</div>
            <div style={{ padding: '13px 18px', borderRadius: '18px 18px 18px 4px', background: 'rgba(13,22,53,0.9)', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', gap: 5 }}>
                {[0,1,2].map(d => (
                  <div key={d} style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1', animation: `fadeIn 1s ${d * 0.2}s infinite alternate` }} />
                ))}
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Suggestions */}
      {messages.length <= 1 && (
        <div className="chat-suggestions" style={{ padding: '0 28px 12px', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {SUGGESTIONS.map(s => (
            <button key={s} onClick={() => send(s)}
              style={{ padding: '7px 14px', borderRadius: 20, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.25)', color: '#a5b4fc', fontSize: 13, cursor: 'pointer', transition: 'all 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.25)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'rgba(99,102,241,0.12)'; }}
            >{s}</button>
          ))}
        </div>
      )}

      {/* Input */}
      <div className="chat-input-bar" style={{ padding: '16px 28px', borderTop: '1px solid rgba(255,255,255,0.06)', background: 'rgba(7,13,31,0.8)' }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && send()}
            placeholder="Ask me about your journey..."
            className="input-field"
            style={{ flex: 1 }}
          />
          <button
            onClick={() => send()}
            disabled={!input.trim() || loading}
            style={{
              width: 46, height: 46, borderRadius: 14, flexShrink: 0,
              background: input.trim() ? 'linear-gradient(135deg, #4f46e5, #7c3aed)' : 'rgba(255,255,255,0.06)',
              border: 'none', cursor: input.trim() ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, transition: 'all 0.2s',
              boxShadow: input.trim() ? '0 0 20px rgba(79,70,229,0.4)' : 'none',
            }}
          >➤</button>
        </div>
      </div>
    </div>
  );
}
