import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { HeroAvatarAssetRecord, ParticipantRecord } from '@vacif/types';
import { AvatarAssignmentModal } from '../../components/admin/AvatarAssignmentModal';
import {
  FALLBACK_CYBERPUNK_AVATARS,
  resolveCyberpunkAvatar,
} from '../../components/hero-summoning/portrait-resolver';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  createParticipant,
  deleteParticipant,
  getParticipantsExportUrl,
  importParticipantsCsv,
  listHeroAvatars,
  listParticipants,
  updateParticipant,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';

export function ParticipantsPage() {
  const session = useAuthStore((s) => s.session);
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [heroAvatars, setHeroAvatars] = useState<HeroAvatarAssetRecord[]>([
    ...FALLBACK_CYBERPUNK_AVATARS,
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'ELIGIBLE' | 'IN_PROGRESS' | 'COMPLETED' | 'LOCKED'
  >('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Inline quick-add form (matches screenshot: Họ và Tên *, Nickname *, Hoạt động)
  const [fullName, setFullName] = useState('');
  const [nickname, setNickname] = useState('');
  const [activeNew, setActiveNew] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // CSV Import Wizard panel
  const [showCsv, setShowCsv] = useState(false);
  const [csvText, setCsvText] = useState('');

  // Inline edit modal
  const [editing, setEditing] = useState<ParticipantRecord | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editDepartment, setEditDepartment] = useState('');

  // Cyberpunk Hero Avatar assignment modal
  const [avatarTarget, setAvatarTarget] = useState<ParticipantRecord | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);

  // Mandatory confirm delete dialog
  const [deleteTarget, setDeleteTarget] = useState<ParticipantRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, avatars] = await Promise.all([
        listParticipants(),
        listHeroAvatars().catch(() => [...FALLBACK_CYBERPUNK_AVATARS]),
      ]);
      setParticipants(list);
      if (avatars.length > 0) setHeroAvatars(avatars);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách người chơi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const completedCount = participants.filter((p) => p.participationStatus === 'COMPLETED').length;
  const eligibleCount = participants.filter(
    (p) => p.active && p.participationStatus === 'ELIGIBLE',
  ).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (statusFilter === 'LOCKED' && p.active) return false;
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'LOCKED' &&
        p.participationStatus !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.employeeCode.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
      );
    });
  }, [participants, search, statusFilter]);

  const allChecked =
    filtered.length > 0 && filtered.every((p) => selectedIds.has(p.id));

  const toggleSelectAll = () => {
    if (allChecked) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((p) => p.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createParticipant(session.csrfToken, {
        employeeCode: nickname.trim(),
        fullName: fullName.trim(),
        department: 'VACIF',
        active: activeNew,
      });
      setFullName('');
      setNickname('');
      setActiveNew(true);
      setNotice('Đã thêm người chơi mới.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm người chơi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    const sample = [
      'employeeCode,fullName,department,avatarUrl,active',
      'ThaoVy,Nguyễn Thảo Vy,VACIF,,true',
      'MinhAnh,Trần Minh Anh,VACIF,,true',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mau-nguoi-choi-vacif.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvImport = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await importParticipantsCsv(session.csrfToken, csvText);
      setNotice(
        `Đã nhập ${res.importedCount} người chơi (bỏ qua ${res.skippedDuplicates.length} mục trùng).`,
      );
      setCsvText('');
      setShowCsv(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nhập CSV thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (p: ParticipantRecord) => {
    setEditing(p);
    setEditFullName(p.fullName);
    setEditDepartment(p.department);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || !editing) return;
    setSubmitting(true);
    setError(null);
    try {
      await updateParticipant(session.csrfToken, editing.id, {
        fullName: editFullName,
        department: editDepartment,
      });
      setEditing(null);
      setNotice('Đã cập nhật thông tin người chơi.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật người chơi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (p: ParticipantRecord) => {
    if (!session) return;
    setError(null);
    try {
      await updateParticipant(session.csrfToken, p.id, { active: !p.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thay đổi trạng thái');
    }
  };

  const handleAssignAvatar = async (avatarAssetId: string) => {
    if (!session || !avatarTarget) return;
    setSavingAvatar(true);
    setError(null);
    try {
      await updateParticipant(session.csrfToken, avatarTarget.id, { avatarAssetId });
      setNotice(`Đã cập nhật Cyberpunk Avatar (${avatarAssetId}) cho "${avatarTarget.fullName}".`);
      setAvatarTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật Hero Avatar');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!session || !deleteTarget) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteParticipant(session.csrfToken, deleteTarget.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(deleteTarget.id);
        return next;
      });
      setNotice(`Đã xoá người chơi "${deleteTarget.fullName}" (${deleteTarget.employeeCode}).`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xoá người đã tham gia');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header Row — Exact Match */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-white">
            Quản lý Người chơi (Tên &amp; Nickname)
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Tổng {participants.length} người • Đã hoàn thành lượt: {completedCount} • Sẵn sàng:{' '}
            {eligibleCount}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadSampleCsv}
            className="rounded-lg border border-slate-700/90 bg-[#111B2E] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            Tải CSV mẫu
          </button>
          <button
            type="button"
            onClick={() => setShowCsv((v) => !v)}
            className="rounded-lg border border-sky-500/40 bg-[#0B2239] px-4 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
          >
            Import CSV (Wizard)
          </button>
          <a
            href={getParticipantsExportUrl()}
            className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-400"
          >
            Export CSV
          </a>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* Quick-Add Bar Card — Exact 2-Input + Checkbox + Button Match */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] px-5 py-4">
        <form onSubmit={(e) => void handleAdd(e)} className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            required
            placeholder="Họ và Tên *"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="min-w-[220px] flex-1 rounded-lg border border-[#22304A] bg-[#080E1C] px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
          />
          <input
            type="text"
            required
            placeholder="Nickname (duy nhất trên sân khấu) *"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            className="min-w-[240px] flex-1 rounded-lg border border-[#22304A] bg-[#080E1C] px-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
          />
          <label className="inline-flex cursor-pointer items-center gap-2 px-1 text-xs font-medium text-slate-200 select-none">
            <input
              type="checkbox"
              checked={activeNew}
              onChange={(e) => setActiveNew(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-500"
            />
            Hoạt động
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
          >
            {submitting ? 'Đang thêm...' : 'Thêm người chơi'}
          </button>
        </form>
      </div>

      {/* Collapsible CSV Import Wizard */}
      {showCsv && (
        <div className="rounded-2xl border border-sky-500/35 bg-[#0B1324] p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Import CSV (Wizard)</h3>
              <p className="text-xs text-slate-400">
                Định dạng mỗi dòng: Nickname/Mã NV, Họ và tên, Phòng ban
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCsv(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={(e) => void handleCsvImport(e)} className="space-y-3">
            <textarea
              rows={4}
              required
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={'ThaoVy,Nguyễn Thảo Vy,VACIF\nMinhAnh,Trần Minh Anh,VACIF'}
              className="w-full rounded-lg border border-[#22304A] bg-[#080E1C] p-3 font-mono text-xs text-white outline-none focus:border-sky-400"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsv(false)}
                className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300"
              >
                Huỷ
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Xác nhận Import
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search & Filter Row — Clean Outside Table Card */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Tìm theo Tên hoặc Nickname..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-lg border border-[#22304A] bg-[#080E1C] px-3.5 py-2 text-xs text-white placeholder-slate-500 outline-none transition focus:border-sky-400"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="w-48 rounded-lg border border-[#22304A] bg-[#080E1C] px-3.5 py-2 text-xs text-slate-200 outline-none transition focus:border-sky-400"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ELIGIBLE">Chưa tham gia (Sẵn sàng)</option>
          <option value="IN_PROGRESS">Đang chơi</option>
          <option value="COMPLETED">Đã hoàn thành lượt</option>
          <option value="LOCKED">Đã tạm khóa</option>
        </select>
      </div>

      {/* Main Table Card — Exact 6-Column Match */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0B1324]">
        {loading ? (
          <div className="p-6">
            <LoadingState message="Đang tải danh sách người chơi..." />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có người chơi phù hợp"
              description="Thêm người chơi trực tiếp ở thanh trên hoặc dùng Import CSV (Wizard)."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/90 text-slate-400">
                <tr>
                  <th className="w-12 py-3.5 pl-5 pr-2">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleSelectAll}
                      aria-label="Chọn tất cả"
                      className="h-3.5 w-3.5 cursor-pointer rounded accent-sky-500"
                    />
                  </th>
                  <th className="py-3.5 pr-4 font-semibold">Tên</th>
                  <th className="py-3.5 pr-4 font-semibold">Nickname</th>
                  <th className="py-3.5 pr-4 font-semibold">Trạng thái</th>
                  <th className="py-3.5 pr-4 font-semibold">Lượt chơi (BR-01)</th>
                  <th className="py-3.5 pr-5 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((p) => {
                  const canDelete = p.participationStatus === 'ELIGIBLE';
                  const turnBadge =
                    p.participationStatus === 'ELIGIBLE'
                      ? { label: 'Sẵn sàng', cls: 'bg-sky-500/15 text-sky-300' }
                      : p.participationStatus === 'IN_PROGRESS'
                        ? { label: 'Đang chơi', cls: 'bg-amber-500/15 text-amber-300' }
                        : { label: 'Hoàn thành', cls: 'bg-emerald-500/15 text-emerald-300' };

                  const avatar = resolveCyberpunkAvatar(p, heroAvatars);

                  return (
                    <tr key={p.id} className="transition hover:bg-slate-800/25">
                      <td className="py-3.5 pl-5 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(p.id)}
                          onChange={() => toggleSelectOne(p.id)}
                          aria-label={`Chọn ${p.fullName}`}
                          className="h-3.5 w-3.5 cursor-pointer rounded accent-sky-500"
                        />
                      </td>
                      <td className="py-3.5 pr-4 text-slate-200">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setAvatarTarget(p)}
                            title={`Đổi Cyberpunk Avatar (${avatar.archetype})`}
                            className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-sky-500/40 bg-[#060C20] transition hover:border-sky-400"
                          >
                            <img
                              src={avatar.imagePath}
                              alt={avatar.archetype}
                              className="h-full w-full object-cover object-top"
                            />
                          </button>
                          <div>
                            <div className="font-medium text-slate-100">{p.fullName}</div>
                            <div className="text-[10px] text-slate-500">{avatar.archetype}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 font-bold text-white">{p.employeeCode}</td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${
                            p.active
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {p.active ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold ${turnBadge.cls}`}
                        >
                          {turnBadge.label}
                        </span>
                      </td>
                      <td className="py-3.5 pr-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAvatarTarget(p)}
                            className="rounded-md border border-violet-500/40 bg-violet-500/12 px-2.5 py-1 text-[11px] font-semibold text-violet-300 transition hover:bg-violet-500/25"
                          >
                            Avatar
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-md border border-sky-500/40 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25"
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(p)}
                            className="rounded-md border border-slate-700 bg-[#111B2E] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                          >
                            {p.active ? 'Khóa' : 'Mở'}
                          </button>
                          <button
                            type="button"
                            disabled={!canDelete}
                            onClick={() => setDeleteTarget(p)}
                            title={
                              canDelete
                                ? 'Xóa người chơi'
                                : 'Không được xóa người đã tham gia lượt chơi'
                            }
                            className="rounded-md border border-rose-500/40 bg-rose-500/12 px-2.5 py-1 text-[11px] font-semibold text-rose-400 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-30"
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setEditing(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0E172A] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-white">
              Sửa người chơi — {editing.employeeCode}
            </h3>
            <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs text-slate-400">Họ và Tên</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400">Phòng ban</label>
                <input
                  type="text"
                  required
                  value={editDepartment}
                  onChange={(e) => setEditDepartment(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cyberpunk Hero Avatar Assignment Modal */}
      {avatarTarget && (
        <AvatarAssignmentModal
          participant={avatarTarget}
          avatars={heroAvatars}
          saving={savingAvatar}
          onSave={handleAssignAvatar}
          onClose={() => setAvatarTarget(null)}
        />
      )}

      {/* Mandatory Confirmation Dialog before Delete */}
      <ConfirmDialog
        open={deleteTarget !== null}
        title="Xác nhận xóa người chơi?"
        description={
          deleteTarget
            ? `Bạn có chắc chắn muốn xóa "${deleteTarget.fullName}" (Nickname: ${deleteTarget.employeeCode}) khỏi danh sách? Thao tác này không thể hoàn tác.`
            : ''
        }
        confirmLabel="Xác nhận xóa"
        cancelLabel="Hủy bỏ"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
