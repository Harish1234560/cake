'use client';

import { useState } from 'react';

type Settings = { delivery: { fee: number; free_above: number; pincodes: string[] } | null; checkout: { cod_enabled: boolean } | null };

export function AdminSettingsClient({ initial }: { initial: Settings }) {
  const [fee, setFee] = useState(String(initial.delivery?.fee ?? 60));
  const [freeAbove, setFreeAbove] = useState(String(initial.delivery?.free_above ?? 1500));
  const [pincodeText, setPincodeText] = useState((initial.delivery?.pincodes ?? []).join(', '));
  const [codEnabled, setCodEnabled] = useState(initial.checkout?.cod_enabled ?? true);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true); setMessage('');
    const response = await fetch('/api/admin/settings', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fee: Number(fee), free_above: Number(freeAbove), cod_enabled: codEnabled,
        pincodes: pincodeText.split(',').map((pin) => pin.trim()).filter(Boolean),
      }),
    });
    const result = await response.json(); setSaving(false);
    setMessage(response.ok ? 'Store settings saved.' : result.error || 'Could not save settings.');
  };

  return <main className="px-4 md:px-8 pb-12">
    <div className="mx-auto max-w-content max-w-2xl space-y-5">
      <h1 className="font-display text-2xl">Store settings</h1>
      <p className="text-sm text-muted">Checkout reads these values from Supabase and validates them again when an order is placed.</p>
      <label className="block text-sm">Delivery fee (INR)
        <input className="input-field mt-2" type="number" min="0" value={fee} onChange={(e) => setFee(e.target.value)} />
      </label>
      <label className="block text-sm">Free delivery above (INR)
        <input className="input-field mt-2" type="number" min="1" value={freeAbove} onChange={(e) => setFreeAbove(e.target.value)} />
      </label>
      <label className="block text-sm">Delivery pincodes (comma separated)
        <textarea className="input-field mt-2" rows={3} value={pincodeText} onChange={(e) => setPincodeText(e.target.value)} />
      </label>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" checked={codEnabled} onChange={(e) => setCodEnabled(e.target.checked)} />
        Accept Cash on Delivery orders
      </label>
      {message && <p role="status" className="text-sm text-accent">{message}</p>}
      <button className="pill-btn pill-btn-primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save settings'}</button>
    </div>
  </main>;
}
