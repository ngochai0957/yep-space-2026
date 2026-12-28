import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Clock, Gamepad2, Plus, Target, X, Zap } from 'lucide-react';
import type { StopChallengeAlgorithmConfig } from '@vacif/contracts';
import type { ChallengeRecord, MiniGameRecord, StopChallengeResultRecord } from '@vacif/types';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  createChallenge,
  createMiniGame,
  getStopChallengeConfig,
  listChallenges,
  listMiniGames,
  listStopChallengeResults,
  updateChallenge,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';

type GameTab = 'missions' | 'stop' | 'minigames';

export function GameArenaPage() {
  const session = useAuthStore((s) => s.session);
  const [tab, setTab] = useState<GameTab>('missions');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [missions, setMissions] = useState<ChallengeRecord[]>([]);
  const [config, setConfig] = useState<StopChallengeAlgorithmConfig | null>(null);
  const [stopResults, setStopResults] = useState<StopChallengeResultRecord[]>([]);
  const [miniGames, setMiniGames] = useState<MiniGameRecord[]>([]);

  const [showAddMission, setShowAddMission] = useState(false);
  const [mName, setMName] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mInstr, setMInstr] = useState('');
  const [mDuration, setMDuration] = useState('');

  const [showAddMiniGame, setShowAddMiniGame] = useState(false);
  const [gCode, setGCode] = useState('');
  const [gName, setGName] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, cfg, resList, mg] = await Promise.all([
        listChallenges(),
        getStopChallengeConfig(),
        listStopChallengeResults(),
        listMiniGames(),
      ]);
      setMissions(m);
      setConfig(cfg);
      setStopResults(resList);
      setMiniGames(mg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu trò chơi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateMission = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await createChallenge(session.csrfToken, {
        name: mName,
        description: mDesc,
        instructions: mInstr,
        displayOrder: missions.length + 1,
        durationSeconds: mDuration ? Number(mDuration) : null,
      });
      setMName('');
      setMDesc('');
      setMInstr('');
      setMDuration('');
      setShowAddMission(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo thử thách');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleMission = async (m: ChallengeRecord) => {
    if (!session) return;
    try {
      await updateChallenge(session.csrfToken, m.id, { active: !m.active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật thử thách');
    }
  };

  const handleCreateMiniGame = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await createMiniGame(session.csrfToken, { code: gCode, name: gName, description: gDesc });
      setGCode('');
      setGName('');
      setGDesc('');
      setShowAddMiniGame(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể thêm mini-game');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingState message="Đang tải thiết lập trò chơi..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Thiết lập trò chơi &amp; Thử thách</h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Quản lý thẻ thử thách sân khấu, trò chơi Stop Challenge và Mini-games phụ
          </p>
        </div>

        {/* Clean 3-Segment Switcher */}
        <div className="inline-flex rounded-xl border border-slate-800 bg-[#111827] p-1">
          {(
            [
              ['missions', `Thử thách (${missions.length})`],
              ['stop', 'Stop Challenge'],
              ['minigames', `Mini-games (${miniGames.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                tab === key
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

      {/* TAB 1: THỬ THÁCH SÂN KHẤU */}
      {tab === 'missions' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddMission((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" />
              Thêm thử thách
            </button>
          </div>

          {showAddMission && (
            <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Tạo thử thách mới</h2>
                <button type="button" onClick={() => setShowAddMission(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={(e) => void handleCreateMission(e)} className="grid gap-3 md:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Tên thử thách"
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <input
                  type="number"
                  min={5}
                  placeholder="Thời gian (giây, tuỳ chọn)"
                  value={mDuration}
                  onChange={(e) => setMDuration(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  required
                  placeholder="Mô tả ngắn hiển thị trên thẻ chọn"
                  value={mDesc}
                  onChange={(e) => setMDesc(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400 md:col-span-2"
                />
                <textarea
                  rows={2}
                  placeholder="Hướng dẫn dành cho MC / người chơi (tuỳ chọn)"
                  value={mInstr}
                  onChange={(e) => setMInstr(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400 md:col-span-2"
                />
                <div className="flex justify-end md:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
                  >
                    {submitting ? 'Đang lưu...' : 'Lưu thử thách'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {missions.length === 0 ? (
            <EmptyState
              title="Chưa có thử thách nào"
              description="Thêm thử thách để hiển thị cho người chơi chọn trên màn hình sân khấu."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {missions.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#111827] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Target className="h-4 w-4 text-cyan-400" />
                        <h3 className="text-sm font-semibold text-white">{m.name}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleMission(m)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          m.active
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {m.active ? 'Đang bật' : 'Tạm ẩn'}
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{m.description}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {m.durationSeconds ? `${m.durationSeconds} giây` : 'Không giới hạn'}
                    </span>
                    <span>Thứ tự #{m.displayOrder}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STOP CHALLENGE */}
      {tab === 'stop' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex items-center gap-2.5">
              <Zap className="h-5 w-5 text-cyan-400" />
              <h2 className="text-base font-semibold text-white">Luật chơi Stop Challenge hiện tại</h2>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-900/90 p-4">
                <p className="text-xs text-slate-400">Mốc thời gian mục tiêu</p>
                <p className="mt-1 text-2xl font-bold text-cyan-400">
                  {config?.targetValue?.toFixed(2) ?? '10.00'} giây
                </p>
              </div>
              <div className="rounded-xl bg-slate-900/90 p-4">
                <p className="text-xs text-slate-400">Giới hạn tối đa (Quá giờ)</p>
                <p className="mt-1 text-2xl font-bold text-white">{config?.maxValue ?? 20} giây</p>
              </div>
              <div className="rounded-xl bg-slate-900/90 p-4">
                <p className="text-xs text-slate-400">Cách tính điểm</p>
                <p className="mt-1 text-sm text-slate-200">
                  Tối đa 10.000 điểm, càng sát mốc 10 giây điểm càng cao.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-white">Lịch sử lượt chơi Stop Challenge</h2>
            <div className="mt-4">
              {stopResults.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">Chưa có lượt chơi nào.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800 text-xs font-medium text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4">Người chơi</th>
                        <th className="py-2.5 pr-4">Phòng ban</th>
                        <th className="py-2.5 pr-4">Thời gian dừng</th>
                        <th className="py-2.5 pr-4">Điểm</th>
                        <th className="py-2.5">Kết quả</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {stopResults.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 pr-4 font-medium text-white">{r.participantName}</td>
                          <td className="py-3 pr-4 text-slate-400">{r.department}</td>
                          <td className="py-3 pr-4 text-cyan-400">
                            {r.displayValue !== null ? `${r.displayValue.toFixed(3)} giây` : 'Đang chạy'}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-white">{r.score ?? '—'}</td>
                          <td className="py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                !r.finalized
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : r.isValid
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-rose-500/15 text-rose-300'
                              }`}
                            >
                              {!r.finalized ? 'Đang chơi' : r.isValid ? 'Hợp lệ' : 'Quá giờ'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MINI-GAMES ĐỘC LẬP */}
      {tab === 'minigames' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">
              Điểm mini-game tách biệt hoàn toàn, không cộng vào Top 3 Stop Challenge.
            </p>
            <button
              type="button"
              onClick={() => setShowAddMiniGame((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-4 w-4" />
              Thêm Mini-game
            </button>
          </div>

          {showAddMiniGame && (
            <div className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
              <form onSubmit={(e) => void handleCreateMiniGame(e)} className="grid gap-3 md:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder="Mã game (VD: QUIZ_01)"
                  value={gCode}
                  onChange={(e) => setGCode(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  required
                  placeholder="Tên Mini-game"
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  placeholder="Mô tả ngắn"
                  value={gDesc}
                  onChange={(e) => setGDesc(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950"
                >
                  Lưu Mini-game
                </button>
              </form>
            </div>
          )}

          {miniGames.length === 0 ? (
            <EmptyState title="Chưa có Mini-game nào" description="Thêm mini-game phụ nếu sự kiện cần." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {miniGames.map((g) => (
                <div key={g.id} className="rounded-2xl border border-slate-800 bg-[#111827] p-5">
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-4 w-4 text-purple-400" />
                    <h3 className="text-sm font-semibold text-white">{g.name}</h3>
                  </div>
                  {g.description && <p className="mt-2 text-xs text-slate-400">{g.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
