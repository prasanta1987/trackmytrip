/**
 * Shared buttons to append a new driving leg or break/sightseeing event.
 */
export default function AddEventButtons({ onAddRow }) {
  return (
    <>
      <button
        type="button"
        onClick={() => onAddRow('drive')}
        className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1"
      >
        <span>+ Drive Leg</span>
      </button>
      <button
        type="button"
        onClick={() => onAddRow('stop')}
        className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs font-semibold px-3 py-2 rounded-xl shadow-sm transition flex items-center gap-1"
      >
        <span>+ Break / Sightseeing</span>
      </button>
    </>
  )
}
