'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SHOP } from '@/lib/config';

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        return;
      }
      router.push('/admin/orders');
    } catch {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-[calc(100svh_-_var(--header-height,_112px))] items-center justify-center overflow-hidden bg-[var(--mg-ivory)] px-4 py-12 md:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <span className="absolute -left-24 top-[18%] h-72 w-72 rounded-full bg-[#d8a6a5]/15 blur-3xl" />
        <span className="absolute -right-24 bottom-[8%] h-72 w-72 rounded-full bg-[#c4a46a]/15 blur-3xl" />
      </div>

      <section className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[28px] border border-[rgba(196,164,106,.42)] bg-[#fffaf3] shadow-[0_28px_72px_-42px_rgba(64,8,19,.52)]">
        <div className="h-1 w-full bg-gradient-to-r from-[#9c7a3f] via-[#f3e2b8] to-[#9c7a3f]" />
        <div className="px-7 py-9 md:px-10 md:py-10">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full border border-[rgba(196,164,106,.5)] bg-[#f7efe3] font-display text-xl text-[#9c7a3f]">
              MG
            </div>
            <p className="font-display text-xl uppercase tracking-[0.12em] text-[#400813]">{SHOP.name}</p>
            <p className="caption mt-2">Admin portal</p>
            <h1 className="mt-5 font-display text-3xl text-[#681f32]">Welcome back</h1>
            <p className="mt-2 text-sm leading-6 text-[#76645a]">
              Sign in to manage your orders and store.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-password" className="mb-2 block text-xs font-medium text-[#4a3a33]">
                Admin password
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field h-12 w-full"
                placeholder="Enter your password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>
            {error && (
              <p id="login-error" role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
            <button type="submit" disabled={loading} className="mg-btn mt-2 h-12 w-full px-6 text-base disabled:cursor-wait disabled:opacity-70">
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
