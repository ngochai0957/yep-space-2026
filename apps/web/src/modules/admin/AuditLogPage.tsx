import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { AuditLogEntry } from '@vacif/types';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { getReportsSummary } from '../../services/api';

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rep = await getReportsSummary();
      setLogs(rep.recentAuditLogs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải nhật ký hệ thống');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Nhật ký Audit Log hệ thống</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Ghi nhận đầy đủ mọi thao tác quản trị và chuyển trạng thái sân khấu
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0E172A] px-3 py-2 text-xs font-medium text-slate-200 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Làm mới
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
        {loading ? (
          <LoadingState message="Đang tải nhật ký..." />
        ) : logs.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">Chưa có bản ghi nhật ký nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Thời gian</th>
                  <th className="py-2.5 pr-4">Actor</th>
                  <th className="py-2.5 pr-4">Hành động</th>
                  <th className="py-2.5">Phiên bản</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/25">
                    <td className="py-3 pr-4 font-mono text-slate-400">
                      {new Date(log.timestamp).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          log.actor === 'ADMIN'
                            ? 'bg-sky-500/15 text-sky-300'
                            : log.actor === 'PRESENTATION'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {log.actor}
                      </span>
                    </td>
                    <td className="py-3 pr-4 font-medium text-white">{log.action}</td>
                    <td className="py-3 font-mono text-slate-400">
                      {log.stateVersion !== null ? `#${log.stateVersion}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
