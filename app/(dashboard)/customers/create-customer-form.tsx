'use client';

import { useState } from 'react';
import { createCustomer } from './actions';

export default function CreateCustomerForm() {
  const [fullName, setFullName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountLastFour, setAccountLastFour] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  function handleAccountNumberChange(value: string) {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    setAccountNumber(digits);
    // Automatisch de laatste 4 invullen
    if (digits.length === 16) {
      setAccountLastFour(digits.slice(-4));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const result = await createCustomer({
      fullName,
      accountNumber,
      accountLastFour,
    });

    if (result.error) {
      setMessage({ type: 'error', text: result.error });
    } else {
      setMessage({
        type: 'success',
        text: `Klant "${fullName}" aangemaakt. De klant kan nu inloggen met rekeningnummer ${accountNumber} en stelt zelf een PIN in.`,
      });
      setFullName('');
      setAccountNumber('');
      setAccountLastFour('');
    }
    setLoading(false);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-xl border border-slate-200 p-6 space-y-4"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        Nieuwe klant aanmaken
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
            Volledige naam
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            placeholder="Bijv. Jan Jansen"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Rekeningnummer (16 cijfers)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={accountNumber}
            onChange={(e) => handleAccountNumberChange(e.target.value)}
            required
            placeholder="5614311234567890"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <p className="text-xs text-slate-500 mt-1">
            Moet beginnen met 561431 en 16 cijfers zijn
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Laatste 4 cijfers (automatisch)
          </label>
          <input
            type="text"
            value={accountLastFour}
            readOnly
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono bg-slate-50"
          />
        </div>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
        <p className="font-medium mb-1">Wat gebeurt er na aanmaken?</p>
        <p>
          De klant wordt aangemaakt en kan direct inloggen met het rekeningnummer
          en de laatste 4 cijfers. Bij de eerste login stelt de klant zelf een
          4-cijferige PIN in.
        </p>
      </div>

      <button
        type="submit"
        disabled={loading || !fullName || accountNumber.length !== 16}
        className="bg-slate-900 text-white px-6 py-2.5 rounded-lg text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
      >
        {loading ? 'Bezig...' : 'Klant aanmaken'}
      </button>
    </form>
  );
}