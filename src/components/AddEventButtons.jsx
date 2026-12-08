import { CarIcon, CoffeeIcon, PlusIcon } from './Icons'

/**
 * Shared buttons to append a new driving leg or break/sightseeing event.
 */
export default function AddEventButtons({ onAddRow, variant = 'compact' }) {
  if (variant === 'prominent') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
        <button
          type="button"
          onClick={() => onAddRow('drive')}
          className="group relative overflow-hidden rounded-2xl bg-white hover:bg-indigo-50/70 dark:bg-slate-800/90 dark:hover:bg-indigo-950/50 border border-indigo-200 hover:border-indigo-400 dark:border-indigo-500/35 dark:hover:border-indigo-400/60 p-3.5 text-left transition-all duration-200 active:scale-[0.98] shadow-sm hover:shadow-md flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <CarIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Drive Leg
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 group-hover:text-indigo-700 dark:group-hover:text-indigo-200/80 transition-colors">
              Route, distance &amp; speed ETA
            </div>
          </div>
          <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/25 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
            <PlusIcon className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onAddRow('stop')}
          className="group relative overflow-hidden rounded-2xl bg-white hover:bg-amber-50/70 dark:bg-slate-800/90 dark:hover:bg-amber-950/35 border border-amber-200 hover:border-amber-400 dark:border-amber-500/35 dark:hover:border-amber-400/60 p-3.5 text-left transition-all duration-200 active:scale-[0.98] shadow-sm hover:shadow-md flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
            <CoffeeIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Add Break / Stop
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 group-hover:text-amber-800 dark:group-hover:text-amber-200/80 transition-colors">
              Breakfast, fuel, or sightseeing
            </div>
          </div>
          <span className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/25 flex items-center justify-center group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
            <PlusIcon className="w-4 h-4" />
          </span>
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <button
        type="button"
        onClick={() => onAddRow('drive')}
        className="px-3 py-2 text-xs bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-semibold rounded-xl shadow-xs transition flex items-center gap-1.5"
      >
        <CarIcon className="w-3.5 h-3.5" />
        <span>+ Drive Leg</span>
      </button>
      <button
        type="button"
        onClick={() => onAddRow('stop')}
        className="px-3 py-2 text-xs bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-bold rounded-xl shadow-xs transition flex items-center gap-1.5"
      >
        <CoffeeIcon className="w-3.5 h-3.5" />
        <span>+ Break / Sightseeing</span>
      </button>
    </div>
  )
}
