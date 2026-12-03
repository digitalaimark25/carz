import { LogOut } from 'lucide-react';
import { CounterQueueView } from '../components/counter/CounterQueueView';
import { useAuth } from '../context/useAuth';
import { useAllBookings } from '../hooks/useBookings';
import { useServices } from '../hooks/useServices';

export function CounterDashboard() {
  const { signOut } = useAuth();
  const {
    activeQueue,
    waitingCount,
    washingCount,
    completedTodayCount,
    loading,
  } = useAllBookings(true);
  const { activeMainServices, activeAddonServices } = useServices();

  return (
    <div className="app-viewport bg-[#0B0E14] text-white flex flex-col overflow-hidden">
      {/* Staff Counter Header: Solid #0B0E14 with iOS status-bar/notch safe-area inset + Log Out */}
      <header className="shrink-0 z-30 bg-[#0B0E14] border-b border-[#263042] pt-[env(safe-area-inset-top)]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="Carz"
              className="h-[40px] w-auto object-contain select-none shrink-0"
            />
            <div className="h-6 w-px bg-[#263042] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-[16px] font-extrabold text-white leading-tight truncate">
                إدارة المغسلة • <span dir="ltr">Counter</span>
              </h1>
              <p dir="ltr" className="text-[10px] sm:text-[11px] font-medium text-[#94A3B8]/70 truncate">
                Carz Heliopolis Floor Queue
              </p>
            </div>
          </div>

          <button
            id="counter-logout-btn"
            type="button"
            onClick={() => void signOut()}
            aria-label="خروج / Log Out"
            title="خروج / Log Out"
            className="rounded-xl bg-[#141923] border border-[#263042] hover:border-[#DC2626]/60 text-[#94A3B8] hover:text-red-400 px-3 py-1.5 flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="inline-flex flex-col items-start text-start leading-none">
              <span className="text-[12px] font-bold text-white leading-tight">خروج</span>
              <span dir="ltr" className="text-[9.5px] font-medium text-[#94A3B8]/80 leading-tight">
                Log Out
              </span>
            </span>
          </button>
        </div>
      </header>

      {/* Internal Scrollable Main Content (Queue Only — No Owner Tabs) */}
      <main className="flex-1 min-h-0 app-scroll">
        <div className="max-w-5xl w-full mx-auto px-4 pt-4 sm:pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <CounterQueueView
            activeQueue={activeQueue}
            waitingCount={waitingCount}
            washingCount={washingCount}
            completedTodayCount={completedTodayCount}
            loading={loading}
            mainServices={activeMainServices}
            addonServices={activeAddonServices}
          />
        </div>
      </main>
    </div>
  );
}
