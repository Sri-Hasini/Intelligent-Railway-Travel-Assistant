import React from 'react';
import { ShieldCheck, Users, Code, Award, Train, Sparkles } from 'lucide-react';

export default function Profile() {
  const members = [
    { name: 'K. Subramanyam', role: 'Team Lead & Backend/ML Architect', initial: 'KS' },
    { name: 'T. Aravind Sai Kumar', role: 'Full Stack & FastAPI Developer', initial: 'TA' },
    { name: 'P. Varun Kumar', role: 'Data Analytics & ML Engineer', initial: 'PV' },
    { name: 'S. Sri Hasini', role: 'Frontend UI/UX Designer', initial: 'SH' },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="glass-card p-8 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950/30 text-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-blue-600 flex items-center justify-center text-slate-950 mx-auto shadow-xl shadow-amber-500/20">
          <ShieldCheck className="w-9 h-9 stroke-[2.5]" />
        </div>
        <h1 className="text-2xl font-extrabold text-white">Team Iron Minds</h1>
        <p className="text-xs text-amber-400 font-bold uppercase tracking-wider">Innovahack MVP Project • Intelligent Railway Travel Assistant</p>
        <p className="text-xs text-slate-400 max-w-xl mx-auto">
          An AI-powered railway travel platform built with React.js, Tailwind CSS, FastAPI, and Scikit-Learn Random Forest models.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {members.map((m, idx) => (
          <div key={idx} className="glass-card p-5 rounded-2xl border border-slate-800 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-slate-800 to-slate-700 text-amber-400 font-bold flex items-center justify-center border border-slate-600 text-sm shadow">
              {m.initial}
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{m.name}</h3>
              <p className="text-xs text-slate-400">{m.role}</p>
              <span className="text-[10px] text-amber-400 font-mono mt-1 inline-block">Team Member • Iron Minds</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
