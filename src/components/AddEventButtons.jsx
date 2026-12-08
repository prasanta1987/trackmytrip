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
          className="group relative overflow-hidden rounded-2xl bg-slate-900/90 hover:bg-indigo-950/50 border border-indigo-500/30 hover:border-indigo-400/60 p-3.5 text-left transition-all duration-200 active:scale-[0.98] shadow-lg shadow-black/25 hover:shadow-indigo-950/50 flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-950/60 group-hover:scale-105 transition-transform">
            <CarIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-white flex items-center gap-1.5">
              <span>Add Drive Leg</span>
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-indigo-200/80 transition-colors">
              Route, distance &amp; speed ETA
            </div>
          </div>
          <span className="w-7 h-7 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-colors">
            <PlusIcon className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => onAddRow('stop')}
          className="group relative overflow-hidden rounded-2xl bg-slate-900/90 hover:bg-amber-950/35 border border-amber-500/30 hover:border-amber-400/60 p-3.5 text-left transition-all duration-200 active:scale-[0.98] shadow-lg shadow-black/25 hover:shadow-amber-950/40 flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-md shadow-amber-950/50 group-hover:scale-105 transition-transform">
            <CoffeeIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold text-white flex items-center gap-1.5">
              <span>Add Break / Stop</span>
            </div>
            <div className="text-[11px] text-slate-400 group-hover:text-amber-200/80 transition-colors">
              Breakfast, fuel, or sightseeing
            </div>
          </div>
          <span className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/25 flex items-center justify-center group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors">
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
        className="px-3 py-2 text-xs bg-indigo-600/90 hover:bg-indigo-500 active:scale-95 text-white font-semibold rounded-xl shadow-sm border border-indigo-400/25 transition flex items-center gap-1.5"
      >
        <CarIcon className="w-3.5 h-3.5" />
        <span>+ Drive Leg</span>
      </button>
      <button
        type="button"
        onClick={() => onAddRow('stop')}
        className="px-3 py-2 text-xs bg-amber-500/90 hover:bg-amber-400 active:scale-95 text-slate-950 font-bold rounded-xl shadow-sm border border-amber-300/30 transition flex items-center gap-1.5"
      >
        <CoffeeIcon className="w-3.5 h-3.5" />
        <span>+ Break / Sightseeing</span>
      </button>
    </div>
  )
}
