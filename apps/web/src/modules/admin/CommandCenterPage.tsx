import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type {
  RankingEntry,
  ReportsSummary,
  StopChallengeResultRecord,
} from '@vacif/types';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import {
  getGlobalTop3Ranking,
  getParticipantsExportUrl,
  getReportsSummary,
  listStopChallengeResults,
} from '../../services/api';
import { useSystemStore } from '../../stores/useSystemStore';
import { PARTICIPATION_LABELS, RESERVATION_LABELS } from './admin-labels';

type TableTab = 'participants' | 'leaderboard' | 'top3' | 'rewards';

export function CommandCenterPage() {
  const { commandCenter } = useSystemStore();
  const [report, setReport] = useState<ReportsSummary | null>(null);
  const [stopResults, setStopResults] = useState<StopChallengeResultRecord[]>([]);
  const [top3, setTop3] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TableTab>('participants');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rep, stops, ranks] = await Promise.all([
        getReportsSummary(),
        listStopChallengeResults(),
        getGlobalTop3Ranking(),
      ]);
      setReport(rep);
      setStopResults(stops);
      setTop3(ranks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải thống kê tổng quan');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, commandCenter?.systemState.stateVersion]);

  const validScores = useMemo(
    () => stopResults.filter((r) => r.finalized && r.isValid && r.score !== null),
    [stopResults],
  );

  const avgScore = useMemo(() => {
    if (validScores.length === 0) return 0;
    return validScores.reduce((s, r) => s + (r.score ?? 0), 0) / validScores.length;
  }, [validScores]);

  const maxScore = useMemo(
    () => (validScores.length === 0 ? 0 : Math.max(...validScores.map((r) => r.score ?? 0))),
    [validScores],
  );

  const scoreBuckets = useMemo(() => {
    const b1 = validScores.filter((r) => (r.score ?? 0) >= 9500).length;
    const b2 = validScores.filter((r) => (r.score ?? 0) >= 8500 && (r.score ?? 0) < 9500).length;
    const b3 = validScores.filter((r) => (r.score ?? 0) >= 7000 && (r.score ?? 0) < 8500).length;
    const b4 = validScores.filter((r) => (r.score ?? 0) < 7000).length;
    return [
      { label: '9.500 – 10.000 điểm', count: b1 },
      { label: '8.500 – 9.499 điểm', count: b2 },
      { label: '7.000 – 8.499 điểm', count: b3 },
      { label: 'Dưới 7.000 điểm', count: b4 },
    ];
  }, [validScores]);

  if (loading && !report) {
    return <LoadingState message="Đang tải tổng quan sự kiện..." />;
  }

  const metrics = report?.metrics ?? commandCenter?.metrics;
  const totalHeroes = metrics?.totalHeroes ?? 0;
  const completedHeroes = metrics?.completedHeroes ?? 0;
  const remainingHeroes = metrics?.remainingHeroes ?? 0;
  const progressPct = totalHeroes > 0 ? Math.round((completedHeroes / totalHeroes) * 100) : 0;
  const totalRewards =
    (metrics?.availableRewards ?? 0) +
    (metrics?.reservedRewards ?? 0) +
    (metrics?.awardedRewards ?? 0);

  const q = search.trim().toLowerCase();
  const rewardById = new Map((report?.rewards ?? []).map((r) => [r.id, r.name]));
  const participantById = new Map((report?.participants ?? []).map((p) => [p.id, p]));

  const filteredParticipants = (report?.participants ?? []).filter(
    (p) =>
      !q ||
      p.fullName.toLowerCase().includes(q) ||
      p.employeeCode.toLowerCase().includes(q) ||
      p.department.toLowerCase().includes(q),
  );

  const filteredLeaderboard = [...stopResults]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .filter(
      (r) =>
        !q ||
        r.participantName.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q),
    );

  const filteredReservations = (report?.reservations ?? []).filter((resv) => {
    if (!q) return true;
    const pName = participantById.get(resv.participantId)?.fullName.toLowerCase() ?? '';
    const rName = rewardById.get(resv.rewardId)?.toLowerCase() ?? '';
    return pName.includes(q) || rName.includes(q);
  });

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Tổng quan &amp; Thống kê sự kiện</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Mã sự kiện: <span className="text-slate-200">{commandCenter?.event.eventCode ?? 'VACIF2026'}</span> •
            Trạng thái:{' '}
            <span className="ml-1 inline-flex rounded-md border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
              {commandCenter?.systemState.currentScene ?? 'DRAFT'}
            </span>
          </p>
        </div>

        <a
          href={getParticipantsExportUrl()}
          className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Xuất danh sách người chơi (.CSV)
        </a>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {/* 5 KPI Stat Cards Row (Reference Style) */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
          <p className="text-xs text-slate-400">Tổng người chơi</p>
          <p className="mt-1.5 text-2xl font-bold text-white">{totalHeroes}</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Đang hoạt động: {(report?.participants ?? []).filter((p) => p.active).length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
          <p className="text-xs text-slate-400">Đã tham gia / Chưa tham gia</p>
          <p className="mt-1.5 text-2xl font-bold text-sky-400">
            {completedHeroes} / {remainingHeroes}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Tiến độ: {progressPct}%</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
          <p className="text-xs text-slate-400">Lượt hoàn thành</p>
          <p className="mt-1.5 text-2xl font-bold text-white">{completedHeroes}</p>
          <p className="mt-1 text-[11px] text-slate-500">Mỗi người 1 lượt chính thức</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
          <p className="text-xs text-slate-400">Quà đã trao / Còn lại</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-400">
            {metrics?.awardedRewards ?? 0} / {metrics?.availableRewards ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Tổng {totalRewards} (Đang giữ: {metrics?.reservedRewards ?? 0})
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-4">
          <p className="text-xs text-slate-400">Điểm Stop TB / Cao nhất</p>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {Math.round(avgScore)} / <span className="text-amber-400">{maxScore}</span>
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            Top 1: {top3[0]?.participantName ?? 'Chưa có'}
          </p>
        </div>
      </section>

      {/* 2-Column Progress Charts Row */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
          <h3 className="text-sm font-semibold text-white">
            Tiến độ tham gia &amp; Phân bổ điểm Stop Challenge
          </h3>
          <div className="mt-4 space-y-3">
            <div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Tiến độ hoàn thành phiên</span>
                <span className="font-medium text-slate-200">
                  {progressPct}% ({completedHeroes}/{totalHeroes})
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div style={{ width: `${progressPct}%` }} className="h-full rounded-full bg-sky-400" />
              </div>
            </div>

            {scoreBuckets.map((b) => {
              const pct = validScores.length > 0 ? Math.round((b.count / validScores.length) * 100) : 0;
              return (
                <div key={b.label}>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">{b.label}</span>
                    <span className="text-slate-300">{b.count} người</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div style={{ width: `${pct}%` }} className="h-full rounded-full bg-sky-500/80" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
          <h3 className="text-sm font-semibold text-white">Tiến độ trao quà theo từng loại</h3>
          <div className="mt-4 space-y-3">
            {(report?.rewards ?? []).slice(0, 5).map((r) => {
              const used = r.reservedQuantity + r.revealedQuantity + r.awardedQuantity;
              const pct = r.totalQuantity > 0 ? Math.round((used / r.totalQuantity) * 100) : 0;
              return (
                <div key={r.id}>
                  <div className="flex justify-between text-xs">
                    <span className="truncate pr-3 text-slate-300">{r.name}</span>
                    <span className="shrink-0 text-slate-300">
                      {used}/{r.totalQuantity} đã chọn
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-400"
                    />
                  </div>
                </div>
              );
            })}
            {(report?.rewards ?? []).length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">Chưa có dữ liệu quà tặng.</p>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Multi-Tab Results Table Card */}
      <section className="rounded-xl border border-slate-800 bg-[#0E172A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['participants', `Người chơi (${report?.participants.length ?? 0})`],
                ['leaderboard', `Leaderboard toàn bộ (${stopResults.length})`],
                ['top3', `Top 3 (${top3.length})`],
                ['rewards', `Lịch sử trao quà (${report?.reservations.length ?? 0})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  activeTab === key
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'border border-slate-700 bg-[#09101E] text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Tìm theo tên, mã NV hoặc quà..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#09101E] py-1.5 pr-3 pl-8 text-xs text-white outline-none focus:border-sky-400"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          {activeTab === 'participants' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Mã NV</th>
                  <th className="py-2.5 pr-4">Họ và tên</th>
                  <th className="py-2.5 pr-4">Phòng ban</th>
                  <th className="py-2.5">Trạng thái lượt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredParticipants.map((p) => {
                  const st = PARTICIPATION_LABELS[p.participationStatus];
                  return (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-semibold text-sky-400">{p.employeeCode}</td>
                      <td className="py-3 pr-4 font-medium text-white">{p.fullName}</td>
                      <td className="py-3 pr-4 text-slate-400">{p.department}</td>
                      <td className="py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.color}`}>
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {activeTab === 'leaderboard' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Người chơi</th>
                  <th className="py-2.5 pr-4">Phòng ban</th>
                  <th className="py-2.5 pr-4">Thời gian dừng</th>
                  <th className="py-2.5 pr-4">Điểm Stop</th>
                  <th className="py-2.5">Hợp lệ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredLeaderboard.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Chưa có kết quả Stop Challenge nào.
                    </td>
                  </tr>
                ) : (
                  filteredLeaderboard.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-medium text-white">{r.participantName}</td>
                      <td className="py-3 pr-4 text-slate-400">{r.department}</td>
                      <td className="py-3 pr-4 text-sky-400">
                        {r.displayValue !== null ? `${r.displayValue.toFixed(3)}s` : '—'}
                      </td>
                      <td className="py-3 pr-4 font-bold text-amber-400">{r.score ?? 0}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            r.isValid ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {r.isValid ? 'Hợp lệ' : 'Quá giờ'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === 'top3' && (
            <div className="grid gap-4 py-2 sm:grid-cols-3">
              {top3.length === 0 ? (
                <p className="col-span-3 py-6 text-center text-xs text-slate-500">
                  Chưa có người đạt điểm hợp lệ trong Top 3.
                </p>
              ) : (
                top3.map((e) => (
                  <div key={e.resultId} className="rounded-xl border border-slate-800 bg-[#09101E] p-4 text-center">
                    <span className="rounded-full bg-amber-500/15 px-3 py-0.5 text-xs font-bold text-amber-300">
                      Hạng #{e.rank}
                    </span>
                    <p className="mt-2 text-sm font-bold text-white">{e.participantName}</p>
                    <p className="text-xs text-slate-400">{e.department}</p>
                    <p className="mt-2 text-xl font-bold text-sky-400">{e.score} điểm</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'rewards' && (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Người nhận</th>
                  <th className="py-2.5 pr-4">Phần quà</th>
                  <th className="py-2.5 pr-4">Trạng thái</th>
                  <th className="py-2.5">Thời điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredReservations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-500">
                      Chưa có lượt trao quà nào.
                    </td>
                  </tr>
                ) : (
                  filteredReservations.map((resv) => {
                    const st = RESERVATION_LABELS[resv.status];
                    return (
                      <tr key={resv.id}>
                        <td className="py-3 pr-4 font-medium text-white">
                          {participantById.get(resv.participantId)?.fullName ?? resv.participantId}
                        </td>
                        <td className="py-3 pr-4 text-amber-300">
                          {rewardById.get(resv.rewardId) ?? resv.rewardId}
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.color}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 text-slate-400">
                          {new Date(resv.reservedAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
