import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import ReminderPage from './pages/ReminderPage';
import WLPredictionPage from './pages/WLPredictionPage';
import DelayPredictionPage from './pages/DelayPredictionPage';
import AIChatPage from './pages/AIChatPage';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
        <nav className="bg-white shadow mb-6">
          <div className="max-w-7xl mx-auto px-4 py-3 flex space-x-4">
            <Link to="/" className="text-lg font-medium hover:text-indigo-600">Home</Link>
            <Link to="/reminder" className="text-lg font-medium hover:text-indigo-600">Reservation Reminder</Link>
            <Link to="/waiting-list" className="text-lg font-medium hover:text-indigo-600">Waiting‑List Predictor</Link>
            <Link to="/delay" className="text-lg font-medium hover:text-indigo-600">Delay Predictor</Link>
            <Link to="/assistant" className="text-lg font-medium hover:text-indigo-600">RailMate Assistant</Link>
          </div>
        </nav>
        <main className="max-w-4xl mx-auto px-4">
          <Routes>
            <Route path="/" element={<h1 className='text-3xl font-bold'>Intelligent Railway Travel Assistant</h1>} />
            <Route path="/reminder" element={<ReminderPage />} />
            <Route path="/waiting-list" element={<WLPredictionPage />} />
            <Route path="/delay" element={<DelayPredictionPage />} />
            <Route path="/assistant" element={<AIChatPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
