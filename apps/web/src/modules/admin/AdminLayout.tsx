import { Link, NavLink, Outlet } from 'react-router-dom';
import { LogOut, RefreshCw } from 'lucide-react';
import { useAdminRealtime } from '../../hooks/useRealtimeConnection';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSystemStore } from '../../stores/useSystemStore';

const SIDEBAR_ITEMS = [
  { num: '01', to: '/admin', label: 'Dashboard & Thống kê', end: true },
  { num: '02', to: '/admin/participants', label: 'Người chơi (CSV)' },
  { num: '03', to: '/admin/missions', label: 'Kho Thử thách' },
  { num: '04', to: '/admin/games', label: 'Trò chơi & Mini Game' },
  { num: '05', to: '/admin/rewards', label: 'Quà tặng & Tồn kho' },
  { num: '06', to: '/admin/settings', label: 'Thiết lập & Backup' },
  { num: '07', to: '/admin/audit', label: 'Nhật ký Audit Log' },
] as const;

export function AdminLayout() {
  useAdminRealtime();
  const { logout } = useAuthStore();
  const { commandCenter, socketConnected, refreshCommandCenter } = useSystemStore();

  const eventCode = commandCenter?.event.eventCode ?? 'VACIF2026';
  const eventName = commandCenter?.event.eventName ?? 'VACIF GALAXY HEROES 2026';
  const state = commandCenter?.systemState;
  const metrics = commandCenter?.metrics;
  const totalRewards =
    (metrics?.availableRewards ?? 0) +
    (metrics?.reservedRewards ?? 0) +
    (metrics?.awardedRewards ?? 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#070D19] text-slate-100">
      {/* Sticky Top Banner (~64px) */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#0B1221] px-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500 text-sm font-bold text-slate-950">
            AD
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold tracking-wide text-white uppercase">
              {eventName} — ADMIN MANAGEMENT STUDIO
            </h1>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  socketConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              <span>
                Sync: {socketConnected ? 'CONNECTED' : 'CONNECTING'} • Version #
                {state?.stateVersion ?? 0} • State:{' '}
                <span className="text-sky-400">{state?.currentScene ?? 'LOADING'}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to={`/presentation/${eventCode}`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Mở Presentation Stage
          </Link>

          <Link
            to="/admin/stage"
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
          >
            Điều hành Sân khấu
          </Link>

          <button
            type="button"
            onClick={() => void refreshCommandCenter()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0E172A] px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reconnect</span>
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            title="Đăng xuất"
            className="rounded-lg border border-slate-800 bg-[#0E172A] p-2 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Body: Fixed Left Sidebar + Main Workspace */}
      <div className="flex flex-1">
        <aside className="flex w-58 shrink-0 flex-col justify-between border-r border-slate-800/90 bg-[#0B1221] p-3">
          <nav className="space-y-1">
            {SIDEBAR_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={'end' in item ? item.end : false}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                    isActive
                      ? 'border-sky-500/50 bg-sky-500/12 text-sky-300'
                      : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white'
                  }`
                }
              >
                <span className="font-mono text-[11px] font-semibold text-sky-400">{item.num}</span>
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Pinned Bottom Mini-Summary Card */}
          <div className="mt-6 space-y-2 border-t border-slate-800/90 pt-4 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Người chơi</span>
              <span className="font-semibold text-white">{metrics?.totalHeroes ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Lượt hoàn thành</span>
              <span className="font-semibold text-white">{metrics?.completedHeroes ?? 0}</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Quà AVAILABLE</span>
              <span className="font-semibold text-white">
                {metrics?.availableRewards ?? 0}/{totalRewards}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Mini Game</span>
              <span className="font-semibold text-white">{metrics?.activeMiniGames ?? 0}</span>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
