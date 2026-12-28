import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Gift, Plus, X } from 'lucide-react';
import type { RewardRecord, RewardReservationRecord } from '@vacif/types';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  createReward,
  listRewardReservations,
  listRewards,
  updateReward,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { RESERVATION_LABELS } from './admin-labels';

export function RewardsPage() {
  const session = useAuthStore((s) => s.session);
  const [rewards, setRewards] = useState<RewardRecord[]>([]);
  const [reservations, setReservations] = useState<RewardReservationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [totalQuantity, setTotalQuantity] = useState('1');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [r, resv] = await Promise.all([listRewards(), listRewardReservations()]);
      setRewards(r);
      setReservations(resv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách quà tặng');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await createReward(session.csrfToken, {
        name,
        description,
        totalQuantity: Math.max(1, Number(totalQuantity) || 1),
      });
      setName('');
      setDescription('');
      setTotalQuantity('1');
      setShowAdd(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm quà tặng');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (r: RewardRecord) => {
    if (!session) return;
    try {
      await updateReward(session.csrfToken, r.id, { active: !r.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật quà');
    }
  };

  const rewardNameById = new Map(rewards.map((r) => [r.id, r.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Kho quà tặng</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Theo dõi số lượng tồn kho và lịch sử trao quà thực tế
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          Thêm phần quà
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      {showAdd && (
        <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Thêm phần quà mới</h2>
            <button type="button" onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={(e) => void handleCreate(e)} className="grid gap-3 md:grid-cols-4">
            <input
              type="text"
              required
              placeholder="Tên phần quà"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <input
              type="text"
              placeholder="Mô tả ngắn"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <input
              type="number"
              required
              min={1}
              placeholder="Số lượng"
              value={totalQuantity}
              onChange={(e) => setTotalQuantity(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {submitting ? 'Đang lưu...' : 'Lưu phần quà'}
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <LoadingState message="Đang tải kho quà..." />
      ) : rewards.length === 0 ? (
        <EmptyState
          title="Chưa có phần quà nào"
          description="Bấm Thêm phần quà để tạo danh sách quà cho người chơi lựa chọn trên sân khấu."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.map((r) => {
            const availPct = r.totalQuantity > 0 ? (r.availableQuantity / r.totalQuantity) * 100 : 0;
            const heldCount = r.reservedQuantity + r.revealedQuantity;
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400">
                        <Gift className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-white">{r.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggle(r)}
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        r.active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {r.active ? 'Đang mở' : 'Tạm ẩn'}
                    </button>
                  </div>
                  {r.description && (
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{r.description}</p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div style={{ width: `${availPct}%` }} className="h-full rounded-full bg-cyan-400" />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Còn lại: <strong className="text-white">{r.availableQuantity}</strong> / {r.totalQuantity}
                    </span>
                    <span>
                      Đang giữ: <strong className="text-amber-300">{heldCount}</strong> • Đã trao:{' '}
                      <strong className="text-emerald-300">{r.awardedQuantity}</strong>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Simple History Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
        <h2 className="text-sm font-semibold text-white">Lịch sử nhận quà</h2>
        <div className="mt-4">
          {reservations.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">Chưa có lượt chọn quà nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <tr>
                    <th className="py-2.5 pr-4">Phần quà</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {reservations.map((resv) => {
                    const st = RESERVATION_LABELS[resv.status];
                    return (
                      <tr key={resv.id}>
                        <td className="py-3 pr-4 font-medium text-white">
                          {rewardNameById.get(resv.rewardId) ?? resv.rewardId}
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.color}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 text-slate-400">
                          {new Date(resv.reservedAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
