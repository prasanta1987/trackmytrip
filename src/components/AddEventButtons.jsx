/**
 * Shared buttons to append a new driving leg or break/sightseeing event.
 */
export default function AddEventButtons({ onAddRow, variant = 'compact' }) {
  const isProminent = variant === 'prominent'
  const basePadding = isProminent ? 'px-5 py-2.5 text-sm' : 'px-3 py-2 text-xs'

  return (
    <div
      className={`flex flex-wrap items-center ${isProminent ? 'justify-center gap-3 w-full sm:w-auto' : 'gap-1.5 sm:gap-2'}`}
    >
      <button
        type="button"
        onClick={() => onAddRow('drive')}
        className={`${basePadding} ${isProminent ? 'flex-1 sm:flex-initial min-w-[165px]' : ''} bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 active:scale-95 text-white font-semibold rounded-xl shadow-md shadow-indigo-950/50 border border-indigo-400/30 transition flex items-center justify-center gap-2`}
      >
        <span>🚗</span>
        <span>+ Drive Leg</span>
      </button>
      <button
        type="button"
        onClick={() => onAddRow('stop')}
        className={`${basePadding} ${isProminent ? 'flex-1 sm:flex-initial min-w-[185px]' : ''} bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-95 text-slate-950 font-bold rounded-xl shadow-md shadow-amber-950/40 border border-amber-300/40 transition flex items-center justify-center gap-2`}
      >
        <span>☕</span>
        <span>+ Break / Sightseeing</span>
      </button>
    </div>
  )
}
