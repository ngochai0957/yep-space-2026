import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, HardDriveDownload, KeyRound, RotateCcw, Save } from 'lucide-react';
import type { BackupFileSummary } from '@vacif/types';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  changeAdminPassword,
  listSystemBackups,
  resetEventProgress,
  updateEventConfig,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';

export function SystemSettingsPage() {
  const session = useAuthStore((s) => s.session);
  const { commandCenter, runBackup, backupRunning, backupNotice, refreshCommandCenter } =
    useSystemStore();

  const [eventName, setEventName] = useState('');
  const [eventCode, setEventCode] = useState('');
  const [backups, setBackups] = useState<BackupFileSummary[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(true);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadBackups = useCallback(async () => {
    setLoadingBackups(true);
    try {
      setBackups(await listSystemBackups());
    } catch {
      // ignore
    } finally {
      setLoadingBackups(false);
    }
  }, []);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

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
      setNotice('Đã lưu thiết lập sự kiện.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu thiết lập thất bại');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await changeAdminPassword(session.csrfToken, currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Đã đổi mật khẩu quản trị.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đổi mật khẩu thất bại');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Thiết lập Chương trình &amp; Backup</h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Cấu hình thông tin sự kiện, đổi mật khẩu quản trị và sao lưu dữ liệu JSON
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      {(notice || backupNotice) && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{notice ?? backupNotice}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
          <h3 className="text-sm font-semibold text-white">Thông tin sự kiện</h3>
          <form onSubmit={(e) => void handleSaveEvent(e)} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs text-slate-400">Tên sự kiện</label>
              <input
                type="text"
                required
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#09101E] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400">Mã sự kiện (URL Presentation)</label>
              <input
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#09101E] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Lưu thiết lập
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
          <h3 className="text-sm font-semibold text-white">Đổi mật khẩu Admin</h3>
          <form onSubmit={(e) => void handlePasswordChange(e)} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs text-slate-400">Mật khẩu hiện tại</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#09101E] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400">Mật khẩu mới (tối thiểu 8 ký tự)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#09101E] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#09101E] px-4 py-2 text-xs font-semibold text-white hover:border-sky-400 disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5 text-sky-400" />
              Cập nhật mật khẩu
            </button>
          </form>
        </div>
      </div>

      {/* Backup & Restore Card */}
      <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Sao lưu dữ liệu (Backup)</h3>
            <p className="text-xs text-slate-400">
              Lưu bản chụp toàn bộ file JSON vào thư mục <code>storage/backups/</code>
            </p>
          </div>
          <button
            type="button"
            disabled={backupRunning || !session}
            onClick={async () => {
              if (!session) return;
              await runBackup(session.csrfToken);
              await loadBackups();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            <HardDriveDownload className="h-3.5 w-3.5" />
            {backupRunning ? 'Đang sao lưu...' : 'Tạo bản Backup ngay'}
          </button>
        </div>

        <div className="mt-4">
          {loadingBackups ? (
            <LoadingState message="Đang tải danh sách backup..." />
          ) : backups.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">Chưa có bản sao lưu nào.</p>
          ) : (
            <div className="max-h-56 overflow-y-auto">
              <ul className="divide-y divide-slate-800/70 text-xs">
                {backups.map((b) => (
                  <li key={b.fileName} className="flex items-center justify-between py-2">
                    <span className="truncate font-mono text-slate-300">{b.fileName}</span>
                    <span className="shrink-0 text-slate-500">{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      {/* Danger Zone: Reset Event to Start Over */}
      <div className="rounded-xl border border-rose-500/35 bg-[#0E172A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-rose-300">
              Bắt đầu lại sự kiện (Reset lượt chơi &amp; tồn kho quà)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Giữ nguyên danh sách Người chơi, Thử thách và Quà tặng. Đưa toàn bộ trạng thái về màn
              hình mở màn để chạy lại từ đầu (hệ thống tự sao lưu trước khi reset).
            </p>
          </div>
          <button
            type="button"
            disabled={resetting || !session}
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Bắt đầu lại từ đầu
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Xác nhận bắt đầu lại toàn bộ sự kiện?"
        description="Toàn bộ lượt chơi, lịch sử trao quà và điểm Stop Challenge hiện tại sẽ được đưa về 0 để chạy lại từ đầu. Hệ thống sẽ tự động tạo bản sao lưu trong storage/backups/ trước khi thực hiện."
        confirmLabel="Xác nhận bắt đầu lại"
        cancelLabel="Hủy bỏ"
        loading={resetting}
        onConfirm={async () => {
          if (!session) return;
          setResetting(true);
          setError(null);
          setNotice(null);
          try {
            await resetEventProgress(session.csrfToken);
            await refreshCommandCenter();
            await loadBackups();
            setNotice('Đã sao lưu và đưa toàn bộ chương trình về trạng thái ban đầu.');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Không thể reset sự kiện');
          } finally {
            setResetting(false);
            setConfirmResetOpen(false);
          }
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
