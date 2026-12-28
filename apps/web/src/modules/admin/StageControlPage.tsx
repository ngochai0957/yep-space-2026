import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, RefreshCw } from 'lucide-react';
import { API_ROUTES } from '@vacif/contracts';
import type { SceneCode } from '@vacif/types';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorBanner, LoadingState } from '../../components/ui/FeedbackStates';
import { useAdminRealtime } from '../../hooks/useRealtimeConnection';
import { postStageCommand } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';
import { SCENE_LABELS } from './admin-labels';

const TIMELINE_STEPS: Array<{ num: string; scene: SceneCode; title: string; sub: string }> = [
  { num: '01', scene: 'MISSION_INITIALIZATION', title: 'Opening', sub: 'Khai mạc chương trình' },
  { num: '02', scene: 'HERO_SUMMONING', title: 'Random Người chơi', sub: 'Triệu hồi ngẫu nhiên' },
  { num: '03', scene: 'HERO_ARRIVAL', title: 'Mời lên sân khấu', sub: 'Chào đón Galactic Hero' },
  { num: '04', scene: 'MISSION_SELECTION', title: 'Chọn Thử thách', sub: 'Người chơi chọn thẻ' },
  { num: '05', scene: 'MISSION_EXECUTION', title: 'Thực hiện Thử thách', sub: 'Thực hiện & duyệt' },
  { num: '06', scene: 'GALACTIC_LOOT_SELECTION', title: 'Chọn Quà tặng', sub: 'Chọn quà còn hàng' },
  { num: '07', scene: 'REWARD_REVEAL', title: 'Mở & Trao Quà', sub: 'Hiệu ứng & xác nhận trao' },
  { num: '08', scene: 'STOP_CHALLENGE', title: 'Stop Challenge', sub: 'Canh chuẩn 10 giây' },
  { num: '09', scene: 'HERO_RESULT', title: 'Tổng kết lượt chơi', sub: 'Chốt kết quả Hero' },
  { num: '10', scene: 'NEXT_HERO', title: 'Chuẩn bị lượt mới', sub: 'Chuyển người tiếp theo' },
  { num: '11', scene: 'GALACTIC_RANKING', title: 'Vinh danh Top 3', sub: 'Podium & ăn mừng' },
  { num: '12', scene: 'MINI_GAME_ARENA', title: 'Mini Game Độc lập', sub: 'Vòng chơi bổ sung' },
  { num: '13', scene: 'EVENT_FINALE', title: 'Tổng kết & Bế mạc', sub: 'Lời cảm ơn 2026' },
];

function createCmdId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? `cmd_${crypto.randomUUID()}`
    : `cmd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Dedicated 3-Column Live Stage Control Center (/admin/stage)
 * Modeled after the reference Operator Control Center (using the single Admin session).
 */
export function StageControlPage() {
  useAdminRealtime();
  const session = useAuthStore((s) => s.session);
  const { commandCenter, socketConnected, loading, refreshCommandCenter } = useSystemStore();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  if (loading && !commandCenter) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070D19]">
        <LoadingState message="Đang tải trung tâm điều hành sân khấu..." />
      </div>
    );
  }

  const state = commandCenter?.systemState;
  const metrics = commandCenter?.metrics;
  const eventCode = commandCenter?.event.eventCode ?? 'VACIF2026';
  const currentScene = state?.currentScene ?? 'MISSION_INITIALIZATION';
  const sceneInfo = SCENE_LABELS[currentScene];
  const isEmergencyPaused = state?.emergencyPaused === true;
  const currentRule = commandCenter?.skipAllowlist.find((r) => r.sceneId === currentScene);

  const runCommand = async (route: string, extraBody: Record<string, unknown> = {}) => {
    if (!session || !state) return;
    setBusy(true);
    setError(null);
    try {
      await postStageCommand(route, session.csrfToken, {
        commandId: createCmdId(),
        expectedStateVersion: state.stateVersion,
        ...extraBody,
      });
      await refreshCommandCenter();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lệnh bị từ chối bởi Backend');
    } finally {
      setBusy(false);
    }
  };

  const renderPrimaryCta = () => {
    if (!state) return null;

    if (isEmergencyPaused || state.eventStatus === 'PAUSED') {
      return (
        <button
          type="button"
          disabled={busy}
          onClick={() => void runCommand(API_ROUTES.EVENT_RESUME)}
          className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold tracking-wide text-slate-950 uppercase transition hover:bg-emerald-400 disabled:opacity-50"
        >
          TIẾP TỤC CHƯƠNG TRÌNH (RESUME)
        </button>
      );
    }

    if (state.eventStatus === 'DRAFT' || state.eventStatus === 'READY') {
      return (
        <button
          type="button"
          disabled={busy}
          onClick={() => void runCommand(API_ROUTES.EVENT_START)}
          className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold tracking-wide text-slate-950 uppercase transition hover:bg-emerald-400 disabled:opacity-50"
        >
          BẮT ĐẦU CHƯƠNG TRÌNH →
        </button>
      );
    }

    if (state.eventStatus === 'COMPLETED') {
      return (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
          Sự kiện đã kết thúc.
        </div>
      );
    }

    switch (currentScene) {
      case 'MISSION_INITIALIZATION':
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.STORYLINE_CONTINUE)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            SANG BƯỚC RANDOM NGƯỜI CHƠI →
          </button>
        );
      case 'HERO_SUMMONING':
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.PARTICIPANTS_SUMMON)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            GỌI NGẪU NHIÊN 1 NGƯỜI CHƠI →
          </button>
        );
      case 'HERO_ARRIVAL':
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.STORYLINE_CONTINUE)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            MỞ CHỌN THỬ THÁCH TRÊN SÂN KHẤU →
          </button>
        );
      case 'MISSION_SELECTION':
        return (
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-200">
            Đang chờ người chơi chọn 1 thử thách trực tiếp trên màn hình Presentation...
          </div>
        );
      case 'MISSION_EXECUTION':
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.CHALLENGE_COMPLETE)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            XÁC NHẬN HOÀN THÀNH THỬ THÁCH → CHỌN QUÀ
          </button>
        );
      case 'GALACTIC_LOOT_SELECTION':
        return (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            Đang chờ người chơi bấm chọn 1 phần quà trên màn hình Presentation...
          </div>
        );
      case 'REWARD_REVEAL':
        return (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand(API_ROUTES.REWARD_REVEAL)}
              className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-3 text-xs font-bold text-sky-300 uppercase hover:bg-sky-500/25 disabled:opacity-50"
            >
              1. MỞ HIỆU ỨNG QUÀ
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand(API_ROUTES.REWARD_AWARD)}
              className="rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
            >
              2. XÁC NHẬN ĐÃ TRAO QUÀ
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand(API_ROUTES.STORYLINE_CONTINUE)}
              className="rounded-xl bg-sky-500 px-5 py-3 text-xs font-bold text-slate-950 uppercase hover:bg-sky-400 disabled:opacity-50"
            >
              3. SANG STOP CHALLENGE →
            </button>
          </div>
        );
      case 'EVENT_FINALE':
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.EVENT_END)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            KẾT THÚC CHƯƠNG TRÌNH
          </button>
        );
      default:
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runCommand(API_ROUTES.STORYLINE_CONTINUE)}
            className="rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 uppercase hover:bg-emerald-400 disabled:opacity-50"
          >
            TIẾP TỤC BƯỚC KẾ TIẾP →
          </button>
        );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#070D19] text-slate-100">
      {/* Top Banner */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0B1221] px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500 text-sm font-bold text-slate-950">
            OP
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white uppercase">
              VACIF GALAXY HEROES 2026 — ĐIỀU HÀNH SÂN KHẤU
            </h1>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  socketConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>
                {socketConnected ? 'CONNECTED' : 'RECONNECTING'} • Version #{state?.stateVersion ?? 0} • State:{' '}
                <span className="font-semibold text-amber-400">{currentScene}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to={`/presentation/${eventCode}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Mở Presentation Stage (Fullscreen)
          </Link>
          <Link
            to="/admin"
            className="rounded-lg border border-slate-700 bg-[#0E172A] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:text-white"
          >
            Admin Management Studio
          </Link>
        </div>
      </header>

      {/* 3-Column Operations Workspace */}
      <div className="grid flex-1 gap-4 p-4 lg:grid-cols-12">
        {/* Column 1: Workflow Timeline */}
        <aside className="rounded-2xl border border-slate-800 bg-[#0E172A] p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Workflow Timeline</h2>
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
              {metrics?.remainingHeroes ?? 0}/{metrics?.totalHeroes ?? 0} còn lại
            </span>
          </div>

          <div className="space-y-1.5">
            {TIMELINE_STEPS.map((step) => {
              const isActive = step.scene === currentScene;
              return (
                <div
                  key={step.scene}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 transition ${
                    isActive
                      ? 'border-sky-400 bg-sky-500/12'
                      : 'border-slate-800/80 bg-[#09101E]/70'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                      isActive ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {step.num}
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-xs font-semibold ${isActive ? 'text-white' : 'text-slate-300'}`}>
                      {step.title}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{step.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Column 2: Current Step Control Panel + Live Preview */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-[#0E172A] p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <p className="text-xs font-medium text-slate-400">
                Điều hành bước hiện tại: <span className="text-sky-400">{currentScene}</span>
              </p>
              <h2 className="mt-1 text-lg font-bold text-white">{sceneInfo.title}</h2>
            </div>

            {state?.activePlayerSessionId && (
              <span className="rounded-full border border-amber-500/35 bg-amber-500/12 px-3 py-1 text-xs font-semibold text-amber-300">
                Đang có lượt chơi (IN_PROGRESS)
              </span>
            )}
          </div>

          {error && <ErrorBanner message={error} onRetry={() => setError(null)} />}

          {isEmergencyPaused && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-200">
              <AlertOctagon className="h-5 w-5 shrink-0 text-rose-400" />
              <span>
                <strong>EMERGENCY PAUSE ĐANG BẬT</strong> — Màn hình chiếu đang hiển thị lớp phủ tạm
                dừng và bảo toàn toàn bộ dữ liệu lượt chơi.
              </span>
            </div>
          )}

          {/* Contextual Stage Box */}
          <div className="rounded-xl border border-slate-800 bg-[#09101E] p-4">
            <p className="text-xs font-medium text-sky-400">Hướng dẫn thao tác</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">{sceneInfo.hint}</p>
          </div>

          {/* Giant Single Primary CTA */}
          <div>{renderPrimaryCta()}</div>

          {/* Embedded 16:9 Live Preview */}
          <div className="mt-auto pt-2">
            <p className="mb-2 text-xs font-medium text-slate-400">Xem trước sân khấu (Realtime 16:9)</p>
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-[#050711]">
              <iframe
                title="Live Stage Preview"
                src={`/presentation/${eventCode}?preview=1`}
                className="pointer-events-none h-[200%] w-[200%] origin-top-left scale-50 border-0"
              />
            </div>
          </div>
        </section>

        {/* Column 3: Action History */}
        <aside className="flex flex-col rounded-2xl border border-slate-800 bg-[#0E172A] p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">Action History</h2>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
              {commandCenter?.recentActivity.length ?? 0}
            </span>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {(commandCenter?.recentActivity ?? []).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-800/80 bg-[#09101E] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                    {entry.actor}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    {new Date(entry.timestamp).toLocaleTimeString('vi-VN')}
                  </span>
                </div>
                <p className="mt-1.5 font-medium text-slate-200">{entry.action}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Sticky Bottom Bar — EMERGENCY CONTROLS */}
      <footer className="sticky bottom-0 z-30 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0B1221] px-5 py-3">
        <span className="text-xs font-bold tracking-widest text-rose-400 uppercase">
          EMERGENCY CONTROLS
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {!isEmergencyPaused ? (
            <button
              type="button"
              disabled={busy || state?.eventStatus === 'COMPLETED'}
              onClick={() =>
                void runCommand(API_ROUTES.EVENT_EMERGENCY_PAUSE, {
                  reason: 'Tạm dừng khẩn cấp từ trung tâm điều hành.',
                })
              }
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25 disabled:opacity-40"
            >
              Pause Event (Emergency)
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand(API_ROUTES.EVENT_RESUME)}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            >
              Resume Event
            </button>
          )}

          {currentRule?.skipAllowed && state?.eventStatus === 'RUNNING' && !isEmergencyPaused && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runCommand(API_ROUTES.STORYLINE_SKIP)}
              className="rounded-lg border border-slate-700 bg-[#0E172A] px-3.5 py-2 text-xs font-medium text-slate-200 hover:text-white disabled:opacity-40"
            >
              Skip Scene ({currentRule.nextSceneId})
            </button>
          )}

          <button
            type="button"
            disabled={busy || state?.eventStatus === 'COMPLETED' || isEmergencyPaused}
            onClick={() => setConfirmEndOpen(true)}
            className="rounded-lg border border-rose-500/40 bg-rose-500/12 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
          >
            End Event
          </button>

          <button
            type="button"
            onClick={() => void refreshCommandCenter()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0E172A] px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reconnect Sync
          </button>
        </div>
      </footer>

      <ConfirmDialog
        open={confirmEndOpen}
        title="Xác nhận kết thúc sự kiện?"
        description="Hành động này sẽ chuyển toàn bộ chương trình sang trạng thái COMPLETED và hiển thị màn hình Bế mạc trên sân khấu."
        confirmLabel="Kết thúc sự kiện"
        cancelLabel="Quay lại"
        loading={busy}
        onConfirm={async () => {
          await runCommand(API_ROUTES.EVENT_END);
          setConfirmEndOpen(false);
        }}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </div>
  );
}
