import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, Download, HardDriveDownload, KeyRound, Save } from 'lucide-react';
import type { RankingEntry, ReportsSummary } from '@vacif/types';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  changeAdminPassword,
  getGlobalTop3Ranking,
  getParticipantsExportUrl,
  getReportsSummary,
  updateEventConfig,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';

export function ReportsPage() {
  const session = useAuthStore((s) => s.session);
  const { commandCenter, runBackup, backupRunning, backupNotice, refreshCommandCenter } =
    useSystemStore();

  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [top3, setTop3] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [eventName, setEventName] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rep, ranks] = await Promise.all([getReportsSummary(), getGlobalTop3Ranking()]);
      setReport(rep);
      setTop3(ranks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải báo cáo thống kê');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (commandCenter?.event) {
      setEventName(commandCenter.event.eventName);
      setEventCode(commandCenter.event.eventCode);
    }
  }, [commandCenter?.event]);

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateEventConfig(session.csrfToken, { eventName, eventCode });
      await refreshCommandCenter();
      setNotice('Đã lưu tên và mã sự kiện.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu cấu hình thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await changeAdminPassword(session.csrfToken, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Đã đổi mật khẩu quản trị thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !report) {
    return <LoadingState message="Đang tải thống kê..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Thống kê &amp; Cài đặt</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Bảng xếp hạng Top 3, xuất dữ liệu và cài đặt cơ bản cho sự kiện
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={backupRunning || !session}
            onClick={() => session && void runBackup(session.csrfToken)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white disabled:opacity-50"
          >
            <HardDriveDownload className="h-3.5 w-3.5 text-cyan-400" />
            {backupRunning ? 'Đang sao lưu...' : 'Sao lưu dữ liệu'}
          </button>
          <a
            href={getParticipantsExportUrl()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất danh sách CSV
          </a>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      {(notice || backupNotice) && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{notice ?? backupNotice}</span>
        </div>
      )}

      {/* Top 3 Galactic Champions */}
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-amber-400" />
          <h2 className="text-base font-semibold text-white">Bảng xếp hạng Top 3 (Stop Challenge)</h2>
        </div>

        {top3.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-900/70 py-8 text-center text-sm text-slate-400">
            Chưa có người chơi nào hoàn thành lượt Stop Challenge hợp lệ.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {top3.map((entry) => (
              <div
                key={entry.resultId}
                className="rounded-xl border border-slate-800 bg-slate-900/90 p-5 text-center"
              >
                <span className="inline-flex rounded-full bg-cyan-500/15 px-3 py-0.5 text-xs font-bold text-cyan-300">
                  Hạng #{entry.rank}
                </span>
                <p className="mt-2.5 text-base font-bold text-white">{entry.participantName}</p>
                <p className="text-xs text-slate-400">{entry.department}</p>
                <p className="mt-3 text-2xl font-bold text-emerald-400">{entry.score} điểm</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Dừng tại {entry.displayValue.toFixed(3)} giây
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Simple Settings Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
          <h2 className="text-base font-semibold text-white">Thông tin sự kiện</h2>
          <form onSubmit={(e) => void handleSaveEvent(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400">Tên chương trình</label>
              <input
                type="text"
                required
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">Mã đường dẫn chiếu</label>
              <input
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Lưu thay đổi
            </button>
          </form>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
          <h2 className="text-base font-semibold text-white">Đổi mật khẩu quản trị</h2>
          <form onSubmit={(e) => void handleChangePassword(e)} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400">Mật khẩu hiện tại</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">
                Mật khẩu mới (tối thiểu 8 ký tự)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
              Cập nhật mật khẩu
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
