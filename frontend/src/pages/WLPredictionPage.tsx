import React, { useState } from 'react';
import axios from 'axios';

function WLPredictionPage() {
  const [trainNumber, setTrainNumber] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [position, setPosition] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const resp = await axios.post('http://localhost:8000/prediction/waiting-list', {
        train_number: parseInt(trainNumber),
        travel_date: travelDate,
        waiting_list_position: parseInt(position),
      });
      setResult(resp.data.message);
    } catch (err) {
      setResult('Error fetching prediction');
    }
  };

  return (
    <div className="p-4">
      <h2 className="text-2xl font-semibold mb-4">Waiting‑List Confirmation Predictor</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="number"
          placeholder="Train Number"
          value={trainNumber}
          onChange={(e) => setTrainNumber(e.target.value)}
          className="border rounded p-2 w-full"
          required
        />
        <input
          type="date"
          value={travelDate}
          onChange={(e) => setTravelDate(e.target.value)}
          className="border rounded p-2 w-full"
          required
        />
        <input
          type="number"
          placeholder="Waiting‑list Position"
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          className="border rounded p-2 w-full"
          required
        />
        <button type="submit" className="bg-indigo-600 text-white py-2 px-4 rounded hover:bg-indigo-700">
          Get Prediction
        </button>
      </form>
      {result && <p className="mt-4 text-lg font-medium">{result}</p>}
    </div>
  );
}

export default WLPredictionPage;
