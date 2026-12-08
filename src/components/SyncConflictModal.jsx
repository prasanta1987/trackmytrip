import { computeSchedule } from '../utils/timeSchedule'

function buildTripStats(trip) {
  if (!trip) return null
  const days = trip.days || []
  let totalKm = 0
  let totalStops = 0
  let stampedCount = 0

  const dayPreviews = days.map((d) => {
    const sched = computeSchedule(d)
    totalKm += sched.totalDist
    const rows = d.rows || []
    totalStops += rows.length
    rows.forEach((r) => {
      if (r.actualStart || r.actualReach) stampedCount++
    })
    const firstFrom = rows.find((r) => r.type === 'drive' && r.from)?.from || ''
    const lastTo = [...rows].reverse().find((r) => r.type === 'drive' && r.to)?.to || ''
    const route = firstFrom && lastTo ? `${firstFrom} → ${lastTo}` : firstFrom || lastTo || ''
    return {
      id: d.id,
      title: d.title,
      stops: rows.length,
      km: sched.totalDist,
      route,
    }
  })

  return {
    title: trip.title || 'Untitled Trip',
    dayCount: days.length,
    totalKm,
    totalStops,
    stampedCount,
    dayPreviews,
  }
}

function TripSideCard({ badgeLabel, badgeClass, stats, timestampMs, deletedMessage }) {
  return (
    <div className="bg-slate-50 dark:bg-slate-900/65 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badgeClass}`}>
          {badgeLabel}
        </span>
        {timestampMs ? (
          <span className="text-[10px] font-mono text-slate-400">
            {new Date(timestampMs).toLocaleString()}
          </span>
        ) : null}
      </div>

      {!stats ? (
        <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 py-3">
          {deletedMessage}
        </div>
      ) : (
        <>
          <div>
            <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {stats.title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {stats.dayCount} day{stats.dayCount === 1 ? '' : 's'} • {stats.totalStops} event
              {stats.totalStops === 1 ? '' : 's'} •{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">{stats.totalKm} km</strong>
              {stats.stampedCount > 0 ? ` • ${stats.stampedCount} logged` : ''}
            </div>
          </div>

          <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
            {stats.dayPreviews.map((dp) => (
              <div
                key={dp.id}
                className="text-[11px] bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
              >
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {dp.title}
                  {dp.route ? `: ${dp.route}` : ''}
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {dp.stops} stops · {dp.km} km
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default function SyncConflictModal({
  isOpen,
  conflicts,
  safeOutgoingCount,
  isBusy,
  onClose,
  onResolveAcceptRemote,
  onResolveKeepLocal,
  onResolveKeepBoth,
  onPushSafeOnly,
}) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-slate-900/65 dark:bg-black/75 backdrop-blur-xs z-[60] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl max-w-3xl w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30">
                ⇄ Sync Conflict ({conflicts.length})
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Incoming &amp; Outgoing Changes Detected
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Another device saved newer changes to Firebase while this device also has local edits.
              Choose which version to keep for each conflicting trip.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 p-1 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {conflicts.length === 0 ? (
          <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-700/60 rounded-2xl p-4 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
            <span>All conflicts resolved! {safeOutgoingCount > 0 ? `${safeOutgoingCount} outgoing change(s) ready to save.` : 'Everything is synced.'}</span>
            {safeOutgoingCount > 0 && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onPushSafeOnly}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl shrink-0"
              >
                {isBusy ? 'Saving...' : `Save (${safeOutgoingCount})`}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {conflicts.map((conflict) => {
              const localStats = conflict.isLocalDeleted ? null : buildTripStats(conflict.localTrip)
              const remoteStats = buildTripStats(conflict.remoteTrip)

              return (
                <div
                  key={conflict.tripId}
                  className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/30 dark:bg-rose-950/15 p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <TripSideCard
                      badgeLabel="↑ Outgoing (This Device)"
                      badgeClass="bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                      stats={localStats}
                      deletedMessage="Deleted on this device"
                    />
                    <TripSideCard
                      badgeLabel="↓ Incoming (Firebase Cloud)"
                      badgeClass="bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30"
                      stats={remoteStats}
                      timestampMs={conflict.remoteUpdatedAtMs}
                      deletedMessage="Deleted on another device"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onResolveAcceptRemote(conflict)}
                      className="bg-sky-600 hover:bg-sky-500 active:scale-95 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-2xs transition disabled:opacity-60"
                    >
                      ↓ Accept Remote (Discard Mine)
                    </button>

                    {!conflict.isLocalDeleted && conflict.remoteTrip && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onResolveKeepBoth(conflict)}
                        title="Merge local and remote days, stops, and timestamps into this trip"
                        className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-2xs transition disabled:opacity-60"
                      >
                        Keep Both (Merge into Trip)
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onResolveKeepLocal(conflict)}
                      className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs font-bold px-3.5 py-2 rounded-xl shadow-2xs transition disabled:opacity-60"
                    >
                      ↑ Keep Mine (Overwrite Cloud)
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
          {conflicts.length > 0 && safeOutgoingCount > 0 ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={onPushSafeOnly}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline disabled:opacity-60"
            >
              Save {safeOutgoingCount} non-conflicting trip(s) now
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">
              Your local edits are safely preserved until you choose.
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="bg-slate-100 hover:bg-slate-200 text-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 dark:text-slate-100 text-xs font-bold px-4 py-2 rounded-xl"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
