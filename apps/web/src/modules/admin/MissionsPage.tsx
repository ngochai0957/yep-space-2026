import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Clock, Image as ImageIcon, Pencil, Plus, Upload, X } from 'lucide-react';
import type { ChallengeRecord, MissionDifficulty } from '@vacif/types';
import {
  formatMissionDuration,
  getDifficultyBadgeStyle,
  MISSION_ICON_OPTIONS,
  MissionIcon,
} from '../../components/mission-selection/mission-icons';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  createChallenge,
  listChallenges,
  updateChallenge,
  uploadChallengeImage,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';

interface ChallengeFormState {
  missionCode: string;
  name: string;
  description: string;
  instructions: string;
  difficulty: '' | MissionDifficulty;
  durationSeconds: string;
  displayOrder: string;
  iconName: string;
  thumbnailUrl: string;
  active: boolean;
}

const EMPTY_FORM: ChallengeFormState = {
  missionCode: '',
  name: '',
  description: '',
  instructions: '',
  difficulty: '',
  durationSeconds: '',
  displayOrder: '1',
  iconName: 'target',
  thumbnailUrl: '',
  active: true,
};

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Không thể đọc file ảnh'));
    reader.readAsDataURL(file);
  });
}

export function MissionsPage() {
  const session = useAuthStore((s) => s.session);
  const [missions, setMissions] = useState<ChallengeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick-add bar state
  const [quickCode, setQuickCode] = useState('');
  const [quickName, setQuickName] = useState('');
  const [quickDesc, setQuickDesc] = useState('');
  const [quickDifficulty, setQuickDifficulty] = useState<'' | MissionDifficulty>('');
  const [quickDuration, setQuickDuration] = useState('45');
  const [submitting, setSubmitting] = useState(false);

  // Full Create/Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ChallengeFormState>(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setMissions(await listChallenges());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách thử thách');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeCount = missions.filter((m) => m.active).length;

  const handleQuickCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await createChallenge(session.csrfToken, {
        missionCode: quickCode.trim() || null,
        name: quickName.trim(),
        description: quickDesc.trim(),
        difficulty: quickDifficulty || null,
        displayOrder: missions.length + 1,
        durationSeconds: quickDuration ? Number(quickDuration) : null,
        iconName: 'target',
        active: true,
      });
      setQuickCode('');
      setQuickName('');
      setQuickDesc('');
      setQuickDifficulty('');
      setNotice('Đã thêm thử thách mới và đồng bộ tới Presentation.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo thử thách');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (m: ChallengeRecord) => {
    setEditingId(m.id);
    setForm({
      missionCode: m.missionCode ?? '',
      name: m.name,
      description: m.description,
      instructions: m.instructions ?? '',
      difficulty: m.difficulty ?? '',
      durationSeconds: m.durationSeconds ? String(m.durationSeconds) : '',
      displayOrder: String(m.displayOrder),
      iconName: m.iconName ?? 'target',
      thumbnailUrl: m.thumbnailUrl ?? '',
      active: m.active,
    });
    setModalOpen(true);
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      displayOrder: String(missions.length + 1),
    });
    setModalOpen(true);
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !session) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP (tối đa 3 MB).');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const dataBase64 = await readFileAsBase64(file);
      const uploaded = await uploadChallengeImage(session.csrfToken, {
        fileName: file.name,
        mimeType: file.type as 'image/png' | 'image/jpeg' | 'image/webp',
        dataBase64,
      });
      setForm((prev) => ({ ...prev, thumbnailUrl: uploaded.url }));
      setNotice('Đã tải ảnh thử thách lên thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload ảnh thử thách thất bại');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        missionCode: form.missionCode.trim() || null,
        name: form.name.trim(),
        description: form.description.trim(),
        instructions: form.instructions.trim(),
        difficulty: form.difficulty || null,
        durationSeconds: form.durationSeconds ? Number(form.durationSeconds) : null,
        displayOrder: Number(form.displayOrder) || 0,
        iconName: form.iconName || null,
        thumbnailUrl: form.thumbnailUrl.trim() || null,
        active: form.active,
      };
      if (editingId) {
        await updateChallenge(session.csrfToken, editingId, payload);
        setNotice('Đã cập nhật thử thách và đồng bộ realtime tới sân khấu.');
      } else {
        await createChallenge(session.csrfToken, payload);
        setNotice('Đã tạo thử thách mới và đồng bộ realtime tới sân khấu.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu thử thách');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (m: ChallengeRecord) => {
    if (!session) return;
    setError(null);
    try {
      await updateChallenge(session.csrfToken, m.id, { active: !m.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">
            Kho Thử thách sân khấu ({missions.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Đang kích hoạt: <span className="font-semibold text-sky-400">{activeCount}</span> thử
            thách • Bố cục Presentation tự động co giãn theo số thử thách đang hoạt động
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Tạo thử thách đầy đủ
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      {/* Inline Quick-Add Form */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#0B1324] p-4">
        <form onSubmit={(e) => void handleQuickCreate(e)} className="grid gap-3 md:grid-cols-12">
          <input
            type="text"
            placeholder="Mã (VD: MSN-01)"
            value={quickCode}
            onChange={(e) => setQuickCode(e.target.value)}
            className="rounded-lg border border-[#22304A] bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400 md:col-span-2"
          />
          <input
            type="text"
            required
            placeholder="Tên thử thách *"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            className="rounded-lg border border-[#22304A] bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400 md:col-span-3"
          />
          <input
            type="text"
            required
            placeholder="Mô tả ngắn hiển thị trên thẻ *"
            value={quickDesc}
            onChange={(e) => setQuickDesc(e.target.value)}
            className="rounded-lg border border-[#22304A] bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400 md:col-span-3"
          />
          <select
            value={quickDifficulty}
            onChange={(e) => setQuickDifficulty(e.target.value as '' | MissionDifficulty)}
            className="rounded-lg border border-[#22304A] bg-[#080E1C] px-2.5 py-2 text-xs text-slate-200 outline-none focus:border-sky-400 md:col-span-1"
          >
            <option value="">Độ khó</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
            <option value="EXTREME">EXTREME</option>
          </select>
          <input
            type="number"
            min={5}
            placeholder="Giây"
            value={quickDuration}
            onChange={(e) => setQuickDuration(e.target.value)}
            className="rounded-lg border border-[#22304A] bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400 md:col-span-1"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50 md:col-span-2"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm nhanh
          </button>
        </form>
      </div>

      {/* Studio Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0B1324]">
        {loading ? (
          <div className="p-6">
            <LoadingState message="Đang tải kho thử thách..." />
          </div>
        ) : missions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Chưa có thử thách nào"
              description="Nhập thông tin ở thanh phía trên hoặc bấm Tạo thử thách đầy đủ."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800/90 text-slate-400">
                <tr>
                  <th className="py-3.5 pl-5 pr-3">Thứ tự</th>
                  <th className="py-3.5 pr-4">Thử thách &amp; Mô tả</th>
                  <th className="py-3.5 pr-4">Độ khó</th>
                  <th className="py-3.5 pr-4">Thời lượng</th>
                  <th className="py-3.5 pr-4">Trạng thái</th>
                  <th className="py-3.5 pr-5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {missions.map((m) => {
                  const diffBadge = m.difficulty ? getDifficultyBadgeStyle(m.difficulty) : null;
                  return (
                    <tr key={m.id} className="transition hover:bg-slate-800/25">
                      <td className="py-3.5 pl-5 pr-3 font-mono font-semibold text-sky-400">
                        #{m.displayOrder}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-[#070D1D] text-sky-400">
                            {m.thumbnailUrl ? (
                              <img
                                src={m.thumbnailUrl}
                                alt={m.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <MissionIcon iconName={m.iconName} className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              {m.missionCode && (
                                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                                  {m.missionCode}
                                </span>
                              )}
                              <span className="font-semibold text-white">{m.name}</span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-slate-400">{m.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        {diffBadge ? (
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${diffBadge.className}`}
                          >
                            {diffBadge.label}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          {m.durationSeconds ? formatMissionDuration(m.durationSeconds) : '—'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            m.active
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {m.active ? 'Hoạt động' : 'Tạm ẩn'}
                        </span>
                      </td>
                      <td className="py-3.5 pr-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(m)}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25"
                          >
                            <Pencil className="h-3 w-3" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggle(m)}
                            className="rounded-md border border-slate-700 bg-[#111B2E] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                          >
                            {m.active ? 'Tạm ẩn' : 'Kích hoạt'}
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

      {/* Full Create / Edit Challenge Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-[#0B1324] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingId ? 'Chỉnh sửa Thử thách' : 'Tạo Thử thách mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveModal(e)} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-slate-400">Mã thử thách (tuỳ chọn)</label>
                  <input
                    type="text"
                    placeholder="VD: MSN-01"
                    value={form.missionCode}
                    onChange={(e) => setForm({ ...form, missionCode: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-400">Tên thử thách *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400">Mô tả ngắn trên thẻ *</label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400">Hướng dẫn chi tiết cho MC</label>
                <textarea
                  rows={2}
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-slate-400">Độ khó (tuỳ chọn)</label>
                  <select
                    value={form.difficulty}
                    onChange={(e) =>
                      setForm({ ...form, difficulty: e.target.value as '' | MissionDifficulty })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  >
                    <option value="">Không hiển thị</option>
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                    <option value="EXTREME">EXTREME</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-400">Thời lượng dự kiến (giây)</label>
                  <input
                    type="number"
                    min={5}
                    placeholder="Để trống nếu không giới hạn"
                    value={form.durationSeconds}
                    onChange={(e) => setForm({ ...form, durationSeconds: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400">Thứ tự hiển thị</label>
                  <input
                    type="number"
                    min={0}
                    value={form.displayOrder}
                    onChange={(e) => setForm({ ...form, displayOrder: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080E1C] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              {/* Icon Picker */}
              <div>
                <label className="mb-1.5 block text-xs text-slate-400">Biểu tượng (Lucide SVG)</label>
                <div className="grid grid-cols-6 gap-2">
                  {MISSION_ICON_OPTIONS.map((opt) => {
                    const selected = form.iconName === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setForm({ ...form, iconName: opt.key })}
                        className={`flex flex-col items-center gap-1 rounded-lg border py-2 text-[10px] transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                            : 'border-slate-800 bg-[#080E1C] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <MissionIcon iconName={opt.key} className="h-4 w-4" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Image Upload or URL */}
              <div className="rounded-xl border border-slate-800 bg-[#080E1C] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
                    <ImageIcon className="h-4 w-4 text-sky-400" />
                    Ảnh minh họa thử thách (tuỳ chọn)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? 'Đang tải...' : 'Upload ảnh (PNG/JPG/WebP)'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => void handleImageFileChange(e)}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  placeholder="Hoặc dán URL ảnh (/uploads/... hoặc https://...)"
                  value={form.thumbnailUrl}
                  onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
                  className="mt-2.5 w-full rounded-lg border border-slate-700 bg-[#0B1324] px-3 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                />
                {form.thumbnailUrl && (
                  <div className="mt-2.5 flex items-center gap-3">
                    <img
                      src={form.thumbnailUrl}
                      alt="Preview"
                      className="h-14 w-24 rounded-md border border-slate-700 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, thumbnailUrl: '' })}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      Gỡ ảnh
                    </button>
                  </div>
                )}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 rounded accent-sky-500"
                />
                Kích hoạt hiển thị trên sân khấu
              </label>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="rounded-lg bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu Thử thách'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
