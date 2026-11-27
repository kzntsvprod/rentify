import { useEffect, useState } from 'react';
import axios from 'axios';

export default function App() {
  const [status, setStatus] = useState('Перевірка з’єднання з API...');

  useEffect(() => {
    axios.get('http://localhost:8000/health')
        .then((res) => setStatus(`API: ${res.data.status} | БД: ${res.data.db}`))
        .catch(() => setStatus('Помилка з’єднання з бекендом'));
  }, []);

  return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 max-w-md w-full text-center">
          <h1 className="text-xl font-semibold text-slate-800 mb-2">
            Система обліку оренди обладнання
          </h1>
          <p className="text-sm text-slate-600">{status}</p>
        </div>
      </div>
  );
}