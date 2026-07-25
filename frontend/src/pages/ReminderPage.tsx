import React, { useState } from 'react';
import axios from 'axios';

function ReminderPage() {
  const [travelDate, setTravelDate] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const resp = await axios.post('http://localhost:8000/reminder/schedule', {
        user_id: 1,
        travel_date: travelDate,
        lead_days: 60,
      });
      setResult(resp.data.message);
    } catch (err) {
      setResult('Error calculating reminder');
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-semibold mb-4">Reservation Opening Reminder</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="date"
          value={travelDate}
          onChange={(e) => setTravelDate(e.target.value)}
          className="border rounded p-2 w-full"
          required
        />
        <button type="submit" className="bg-indigo-600 text-white py-2 px-4 rounded hover:bg-indigo-700">
          Calculate Opening Date
        </button>
      </form>
      {result && <p className="mt-4 text-lg font-medium">{result}</p>}
    </div>
  );
}

export default ReminderPage;
