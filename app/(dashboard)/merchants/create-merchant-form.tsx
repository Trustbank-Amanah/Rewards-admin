'use client';

import { useState } from 'react';
import { createMerchant } from './actions';

export default function CreateMerchantForm() {
  const [cifNumber, setCifNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  function handleCifChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 5);
    setCifNumber(digits);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const result = await createMerchant({ cifNumber, fullName });

    if (result.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({
        type: 'success',
        text: `Merchant "${fullName}" aangemaakt met CIF ${cifNumber}. De merchant kan nu inloggen op de rewards-app met CIF + PIN.`,
      });
      setFullName('');
      setCifNumber('');
    }
    setLoading(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        Nieuwe merchant aanmaken
      </h2>

      {message && (
        <div
          className={`p-3 rounded-lg text-sm ${
            message.type === 'success'
              ? 'bg-green-50 border border-green-200 text-green-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            CIF-nummer (4 of 5 cijfers)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={cifNumber}
            onChange={(e) => handleCifChange(e.target.value)}
            required
            placeholder="10620"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Bedrijfsnaam
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            placeholder="Bijv. Test Merchant"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
        <p className="font-medium mb-1">Wat gebeurt er na aanmaken?</p>
        <p>
          De merchant wordt aangemaakt en kan direct inloggen op de rewards-app
          met het CIF-nummer. Bij de eerste login stelt de merchant zelf een
          4-cijferige PIN in. Je hoeft geen aparte SQL-stap uit te voeren.
        </p>
      </div>

      <button
        type="submit"
        disabled={loading || !fullName || !/^\d{4,5}$/.test(cifNumber)}
        className="bg-slate-900 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
      >
        {loading ? 'Bezig...' : 'Merchant aanmaken'}
      </button>
    </form>
  );
}