import { BarChart3, Monitor, TrendingUp } from 'lucide-react';
import type { AnalyticsOverview } from '../../types';

export function AnalyticsOverviewWidgets({ analytics }: { analytics: AnalyticsOverview }) {
  const maxDaily = Math.max(
    1,
    ...analytics.dailyTrend.map((d) => Math.max(d.visits, d.leads))
  );
  const maxService = Math.max(1, ...analytics.topServices.map((s) => s.count));
  const totalDevices = Math.max(
    1,
    analytics.deviceBreakdown.reduce((acc, d) => acc + d.count, 0)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 7-Day Visits vs Leads Trend */}
      <div className="lg:col-span-7 bg-[#12343B] border border-[#1F535E] rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-semibold text-[#EEF3F8] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
              <span>Tren Kunjungan &amp; Prospek (7 Hari Terakhir)</span>
            </h3>
            <p className="text-xs text-[#98ACC0] mt-0.5">
              Rasio konversi pengunjung ke kontak:{' '}
              <span className="font-mono font-semibold text-emerald-400">
                {analytics.conversionRatePct}%
              </span>
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#C2D0DE]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-500 inline-block" />
              Kunjungan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400 inline-block" />
              Prospek / Kontak
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-[#1F535E] pb-2">
          {analytics.dailyTrend.map((day) => {
            const visitPct = Math.round((day.visits / maxDaily) * 100);
            const leadPct = Math.round((day.leads / maxDaily) * 100);
            return (
              <div key={day.date} className="flex flex-col items-center h-full justify-end gap-1.5">
                <div className="flex items-end gap-1 h-32 w-full justify-center">
                  <div
                    className="w-3 sm:w-4 bg-blue-500 rounded-t-xs transition-all"
                    style={{ height: `${day.visits > 0 ? Math.max(8, visitPct) : 2}%` }}
                    title={`${day.label}: ${day.visits} kunjungan`}
                  />
                  <div
                    className="w-3 sm:w-4 bg-emerald-400 rounded-t-xs transition-all"
                    style={{ height: `${day.leads > 0 ? Math.max(8, leadPct) : 2}%` }}
                    title={`${day.label}: ${day.leads} prospek`}
                  />
                </div>
                <span className="text-[10px] font-mono text-[#C2D0DE] tabular-nums">
                  {day.visits}/{day.leads}
                </span>
                <span className="text-[10px] text-[#98ACC0] truncate max-w-full">{day.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Services & Device Breakdown */}
      <div className="lg:col-span-5 bg-[#12343B] border border-[#1F535E] rounded-lg p-6 space-y-6">
        <div>
          <h3 className="text-base font-semibold text-[#EEF3F8] flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-[#F5B971]" aria-hidden="true" />
            <span>Layanan Paling Diminati</span>
          </h3>
          {analytics.topServices.length === 0 ? (
            <p className="text-xs text-[#98ACC0]">
              Belum ada data simulasi RAB atau penawaran yang masuk.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.topServices.map((srv) => (
                <div key={srv.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-[#EEF3F8] truncate">{srv.name}</span>
                    <span className="font-mono font-semibold text-[#F5B971] tabular-nums shrink-0">
                      {srv.count}
                    </span>
                  </div>
                  <div className="h-2 rounded-xs bg-[#000000] overflow-hidden">
                    <div
                      className="h-full bg-[#B45309] rounded-xs"
                      style={{ width: `${Math.max(8, Math.round((srv.count / maxService) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[#1F535E]">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#C2D0DE] flex items-center gap-1.5 mb-3">
            <Monitor className="w-3.5 h-3.5 text-[#F5B971]" aria-hidden="true" />
            <span>Perangkat Pengunjung</span>
          </h4>
          <div className="grid grid-cols-3 gap-2">
            {analytics.deviceBreakdown.map((item) => {
              const pct = Math.round((item.count / totalDevices) * 100);
              return (
                <div
                  key={item.device}
                  className="rounded-md bg-[#0A1E22] border border-[#1F535E] px-3 py-2 text-center"
                >
                  <p className="text-xs text-[#98ACC0]">{item.device}</p>
                  <p className="mt-0.5 text-base font-bold font-mono text-[#EEF3F8] tabular-nums">
                    {item.count}
                  </p>
                  <p className="text-[10px] font-mono text-[#F5B971]">{pct}%</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
