import { computeSchedule } from '../utils/timeSchedule'
import {
  CarIcon,
  CloudSaveIcon,
  PlusIcon,
  RefreshIcon,
  RouteIcon,
  SwapIcon,
  TrashIcon,
} from './Icons'

function parseLocalYmd(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function pushUniqueStop(list, name) {
  const clean = (name || '').trim()
  if (!clean) return
  const prev = list[list.length - 1]
  if (prev && prev.toLowerCase() === clean.toLowerCase()) return
  list.push(clean)
}

function buildRouteSummary(days) {
  const keyStops = []
  const dayLines = []

  days.forEach((d, idx) => {
    const drives = (d.rows || []).filter((r) => r.type === 'drive')
    if (drives.length === 0) return

    const dayStart = drives.find((r) => r.from)?.from || ''
    const dayEnd = [...drives].reverse().find((r) => r.to)?.to || ''
    const longestDrive = drives.reduce(
      (best, r) => ((parseFloat(r.distance) || 0) > (parseFloat(best?.distance) || 0) ? r : best),
      drives[0]
    )

    if (days.length === 1) {
      pushUniqueStop(keyStops, dayStart)
      if (drives.length === 2) {
        pushUniqueStop(keyStops, drives[0].to)
      } else if (drives.length >= 3) {
        const midStop =
          longestDrive?.to &&
          longestDrive.to.toLowerCase() !== dayStart.toLowerCase() &&
          longestDrive.to.toLowerCase() !== dayEnd.toLowerCase()
            ? longestDrive.to
            : drives[Math.floor(drives.length / 2)]?.to
        pushUniqueStop(keyStops, midStop)
      }
      pushUniqueStop(keyStops, dayEnd)
    } else {
      if (keyStops.length === 0) pushUniqueStop(keyStops, dayStart)
      if (dayStart && dayEnd && dayStart.toLowerCase() === dayEnd.toLowerCase() && longestDrive?.to) {
        pushUniqueStop(keyStops, longestDrive.to)
      }
      pushUniqueStop(keyStops, dayEnd)
    }

    if (dayStart || dayEnd) {
      const label = d.title || `Day ${idx + 1}`
      dayLines.push(`${label}: ${dayStart || '?'} → ${dayEnd || '?'}`)
    }
  })

  return {
    routeLabel: keyStops.length > 0 ? keyStops.join(' → ') : 'Draft itinerary',
    routeDetails: dayLines.join(' • '),
  }
}

function getTripCountdown(days) {
  const startStr = days.find((d) => parseLocalYmd(d.date))?.date || ''
  if (!startStr) return null

  const startDate = parseLocalYmd(startStr)
  const lastDatedStr = [...days].reverse().find((d) => parseLocalYmd(d.date))?.date || ''
  const endDate = lastDatedStr
    ? parseLocalYmd(lastDatedStr)
    : new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + Math.max(0, days.length - 1)
      )

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msPerDay = 86400000
  const daysUntilStart = Math.round((startDate - today) / msPerDay)
  const daysUntilEnd = Math.round((endDate - today) / msPerDay)

  if (daysUntilStart > 1) {
    return { text: `${daysUntilStart} days left`, tone: 'indigo' }
  }
  if (daysUntilStart === 1) {
    return { text: '1 day left', tone: 'amber' }
  }
  if (daysUntilStart === 0) {
    return { text: 'Starts today', tone: 'emerald' }
  }
  if (daysUntilEnd > 0) {
    return {
      text: `Ongoing • ${daysUntilEnd} day${daysUntilEnd === 1 ? '' : 's'} left`,
      tone: 'emerald',
    }
  }
  if (daysUntilEnd === 0) {
    return { text: 'Last day today', tone: 'teal' }
  }
  return { text: 'Completed', tone: 'slate' }
}

function summarizeTrip(trip) {
  const days = trip.days || []
  let totalKm = 0
  let totalEvents = 0

  days.forEach((d) => {
    const sched = computeSchedule(d)
    totalKm += sched.totalDist
    totalEvents += (d.rows || []).length
  })

  const { routeLabel, routeDetails } = buildRouteSummary(days)

  return {
    dayCount: days.length,
    totalKm: Math.round(totalKm * 10) / 10,
    totalEvents,
    firstDate: days[0]?.date || '',
    routeLabel,
    routeDetails,
    countdown: getTripCountdown(days),
  }
}

export default function TripsLandingPage({
  authUser,
  trips,
  dirtyTripIds,
  deletedTripIds,
  conflictTripIds = [],
  syncStatus,
  onOpenTrip,
  onCreateNewTrip,
  onDuplicateAndReverseTrip,
  onDeleteTrip,
  onLoadSampleTrip,
  onCloudSave,
  onOpenConflicts,
  onCloudPull,
  onDiscardLocal,
  onOpenImportModal,
}) {
  const dirtySet = new Set(dirtyTripIds)
  const conflictSet = new Set(conflictTripIds)
  const unsavedCount = dirtyTripIds.length + deletedTripIds.length
  const isSaving = syncStatus === 'saving'
  const isLoading = syncStatus === 'loading'

  const summaries = trips.map((t) => ({ trip: t, meta: summarizeTrip(t) }))
  const totalDays = summaries.reduce((acc, s) => acc + s.meta.dayCount, 0)
  const totalKmAll = summaries.reduce((acc, s) => acc + s.meta.totalKm, 0)

  const displayName =
    authUser?.displayName?.split(' ')[0] || authUser?.email?.split('@')[0] || 'Traveler'

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
      {/* Welcome & Quick Actions Hero */}
      <section className="bg-white/95 dark:bg-slate-800/80 backdrop-blur-md rounded-3xl border border-slate-200/90 dark:border-slate-700/75 shadow-xs p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-3 py-1 rounded-full">
              <RouteIcon className="w-3.5 h-3.5" />
              <span>Your Saved Trips Workspace</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Welcome back, {displayName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Open any saved itinerary to view details or track live GPS, or start a brand-new road
              trip. Changes stay local until you tap <strong>Save</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCreateNewTrip}
              className="bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-2"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create New Trip</span>
            </button>

            {conflictTripIds.length > 0 ? (
              <button
                type="button"
                onClick={onOpenConflicts}
                disabled={isSaving || isLoading}
                className="bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60"
              >
                <span>⇄ Review Conflicts ({conflictTripIds.length})</span>
              </button>
            ) : unsavedCount > 0 ? (
              <button
                type="button"
                onClick={onCloudSave}
                disabled={isSaving || isLoading}
                className="bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5 disabled:opacity-60"
              >
                <CloudSaveIcon className="w-4 h-4" />
                <span>{isSaving ? 'Saving...' : `↑ Save (${unsavedCount})`}</span>
              </button>
            ) : null}

            {(unsavedCount > 0 || conflictTripIds.length > 0) && (
              <button
                type="button"
                onClick={onDiscardLocal}
                disabled={isSaving || isLoading}
                title="Discard all local edits made since last online sync and restore Firebase data"
                className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-700/60 active:scale-95 text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl transition flex items-center gap-1.5 disabled:opacity-60"
              >
                <span>↺ Discard Changes</span>
              </button>
            )}

            <button
              type="button"
              onClick={onCloudPull}
              disabled={isSaving || isLoading}
              title="Reload saved trips from Firebase"
              className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold px-3 py-2.5 rounded-xl transition flex items-center gap-1.5 disabled:opacity-60"
            >
              <RefreshIcon className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Summary Stats Strip */}
        <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-slate-100 dark:border-slate-700/70">
          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-3">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Saved Trips
            </span>
            <div className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
              {trips.length}
            </div>
          </div>
          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-3">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Days
            </span>
            <div className="text-lg sm:text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
              {totalDays}
            </div>
          </div>
          <div className="bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/70 rounded-2xl p-3">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Planned Distance
            </span>
            <div className="text-lg sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {totalKmAll} <span className="text-xs font-semibold text-slate-400">km</span>
            </div>
          </div>
        </div>
      </section>

      {/* Trips Grid */}
      {isLoading && trips.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-800/80 rounded-3xl border border-slate-200 dark:border-slate-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading your trips from Firebase...
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-white/90 dark:bg-slate-800/80 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-8 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 flex items-center justify-center mx-auto">
            <CarIcon className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No saved trips yet</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Start a blank itinerary or explore the sample Jharsuguda–Netarhat trip to see how
              RoutePulse GPS works.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCreateNewTrip}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition flex items-center gap-1.5"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create First Trip</span>
            </button>
            <button
              type="button"
              onClick={onLoadSampleTrip}
              className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition"
            >
              Load Sample Trip
            </button>
          </div>
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              All Saved Trips ({trips.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {summaries.map(({ trip, meta }) => {
              const isConflict = conflictSet.has(trip.id)
              const isDirty = dirtySet.has(trip.id)
              return (
                <article
                  key={trip.id}
                  className="group bg-white/95 dark:bg-slate-800/85 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-700/75 hover:border-emerald-400/70 dark:hover:border-emerald-500/50 shadow-xs hover:shadow-md transition p-4 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {trip.title || 'Untitled Trip'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span>{meta.firstDate ? `Starts ${meta.firstDate}` : 'No date set'}</span>
                          {meta.countdown && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                meta.countdown.tone === 'emerald'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                                  : meta.countdown.tone === 'amber'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                                    : meta.countdown.tone === 'teal'
                                      ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30'
                                      : meta.countdown.tone === 'slate'
                                        ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700/60 dark:text-slate-300 dark:border-slate-600'
                                        : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30'
                              }`}
                            >
                              {meta.countdown.text}
                            </span>
                          )}
                        </p>
                      </div>
                      {isConflict ? (
                        <button
                          type="button"
                          onClick={onOpenConflicts}
                          className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30 hover:underline"
                        >
                          ⇄ Conflict
                        </button>
                      ) : (
                        <span
                          className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isDirty
                              ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                          }`}
                        >
                          {isDirty ? '↑ Outgoing' : '✓ Synced'}
                        </span>
                      )}
                    </div>

                    <div
                      title={meta.routeDetails || meta.routeLabel}
                      className="bg-slate-50 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/60 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 truncate"
                    >
                      {meta.routeLabel}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {meta.dayCount}
                        </strong>{' '}
                        day{meta.dayCount === 1 ? '' : 's'}
                      </span>
                      <span>•</span>
                      <span>
                        <strong className="text-slate-800 dark:text-slate-200">
                          {meta.totalEvents}
                        </strong>{' '}
                        stop{meta.totalEvents === 1 ? '' : 's'}
                      </span>
                      <span>•</span>
                      <span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {meta.totalKm} km
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/70">
                    <button
                      type="button"
                      onClick={() => onOpenTrip(trip.id)}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold py-2 px-3 rounded-xl shadow-2xs transition"
                    >
                      Open Trip
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenImportModal(trip)}
                      title="Import / Backup / Export this trip"
                      aria-label={`Import or backup ${trip.title || 'trip'}`}
                      className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 p-2 rounded-xl transition"
                    >
                      <svg
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateAndReverseTrip(trip)}
                      title="Create reversed return trip"
                      className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/70 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 p-2 rounded-xl transition"
                    >
                      <SwapIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrip(trip)}
                      title="Delete trip"
                      aria-label={`Delete ${trip.title || 'trip'}`}
                      className="bg-slate-100 hover:bg-rose-50 dark:bg-slate-900/70 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 p-2 rounded-xl transition"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}
    </main>
  )
}
