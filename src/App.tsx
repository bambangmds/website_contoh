/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Building2 } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PublicSite } from './components/PublicSite';
import type { SiteDataBundle } from './types';

export default function App() {
  const [view, setView] = useState<'site' | 'admin'>('site');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [data, setData] = useState<SiteDataBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResult, setDiagResult] = useState<{
    mode?: string;
    configured?: boolean;
    connected?: boolean;
    latencyMs?: number | null;
    message?: string;
  } | null>(null);

  const fetchSiteData = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          res.ok
            ? 'Respons server bukan JSON yang valid.'
            : `Endpoint API belum tersedia (HTTP ${res.status}).`
        );
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat data situs.');
      setData(json as SiteDataBundle);
      setError('');
      setDiagResult(null);
    } catch (err) {
      setError((err as Error).message || 'Tidak dapat menghubungi server. Periksa koneksi Anda.');
    } finally {
      setLoading(false);
    }
  }, []);

  const checkServerHealth = async () => {
    setDiagLoading(true);
    try {
      const res = await fetch('/api/health?check=db', { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (json && typeof json === 'object') {
        setDiagResult(json);
      } else {
        setDiagResult({ message: `Server mengembalikan HTTP ${res.status}.` });
      }
    } catch {
      setDiagResult({ message: 'Gagal menghubungi endpoint /api/health.' });
    } finally {
      setDiagLoading(false);
    }
  };

  useEffect(() => {
    fetchSiteData();
  }, [fetchSiteData]);

  if (loading) {
    return (
      <div className="min-h-screen hero-surface flex items-center justify-center p-6">
        <div className="text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-xl bg-[#12343B] border border-[#26606C] flex items-center justify-center mb-4 shadow-lg shadow-black/50">
            <Building2 className="w-8 h-8 text-[#F5B971] animate-pulse" aria-hidden="true" />
          </div>
          <p
            className="text-xl font-semibold text-[#F05252] tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Matrix Karya Konstruksi
          </p>
          <p className="mt-2 text-sm text-[#B4C4D4]">Memuat data proyek dan layanan...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#000000] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#12343B] border border-[#1F535E] rounded-lg p-8 text-center shadow-xl shadow-black/50">
          <h1 className="text-xl font-semibold text-[#EEF3F8]">Data belum dapat dimuat</h1>
          <p className="mt-2 text-sm text-[#C2D0DE] leading-relaxed">{error || 'Terjadi gangguan sementara.'}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                fetchSiteData();
              }}
              className="min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#B45309] rounded-md hover:bg-[#C9620D] transition-colors cursor-pointer"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              disabled={diagLoading}
              onClick={checkServerHealth}
              className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#EEF3F8] bg-[#0A1E22] border border-[#26606C] rounded-md hover:bg-[#17434D] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {diagLoading ? 'Memeriksa...' : 'Cek Koneksi MySQL'}
            </button>
          </div>

          {diagResult && (
            <div className="mt-5 text-left rounded-md bg-[#0A1E22] border border-[#26606C] p-4 text-xs text-[#C2D0DE] space-y-1.5">
              <p className="font-semibold text-[#F5B971]">
                Mode: {diagResult.mode === 'mysql' ? 'MySQL VPS' : diagResult.mode || '-'} · Status:{' '}
                {diagResult.connected ? 'Terhubung' : 'Belum terhubung'}
                {typeof diagResult.latencyMs === 'number' ? ` (${diagResult.latencyMs} ms)` : ''}
              </p>
              <p className="leading-relaxed">{diagResult.message}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {view === 'admin' ? (
        <AdminPanel
          token={adminToken}
          onTokenChange={setAdminToken}
          onBackToSite={() => {
            setView('site');
            window.scrollTo({ top: 0 });
          }}
          onDataChanged={fetchSiteData}
          logoUrl={data.settings.logo_url}
          brandName={data.settings.brand_name}
        />
      ) : (
        <PublicSite
          data={data}
          onOpenAdmin={() => {
            setView('admin');
            window.scrollTo({ top: 0 });
          }}
        />
      )}
      <OfflineIndicator />
    </>
  );
}
