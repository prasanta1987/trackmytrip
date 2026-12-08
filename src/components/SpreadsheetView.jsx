import { formatDurationHMM, formatMinsTo24H } from '../utils/timeSchedule'
import DurationInput from './DurationInput'

export default function SpreadsheetView({
  bannerTitle,
  rows,
  onUpdateRowField,
  onStampNow,
  onOpenGpsModal,
  onDeleteRow,
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
      <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
        <span className="font-bold text-sm sm:text-base">{bannerTitle}</span>
        <span className="text-[11px] text-slate-400">Scroll horizontally on mobile →</span>
      </div>
      <div className="overflow-x-auto sheet-scroll">
        <table className="w-full text-left border-collapse min-w-[1040px] text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-100 border-b-2 border-slate-300 text-slate-800 font-bold text-center">
              <th className="p-2.5 border-r border-slate-300 w-10">#</th>
              <th className="p-2.5 border-r border-slate-300 text-left min-w-[150px]">
                From / Activity
              </th>
              <th className="p-2.5 border-r border-slate-300 text-left min-w-[150px]">To</th>
              <th className="p-2.5 border-r border-slate-300 w-24">
                Distance
                <br />
                <span className="text-[10px] font-normal text-slate-500">(km)</span>
              </th>
              <th className="p-2.5 border-r border-slate-300 w-24">
                Expected
                <br />
                Avg. Speed
              </th>
              <th className="p-2.5 border-r border-slate-300 w-24 bg-indigo-50/70">Duration</th>
              <th className="p-2.5 border-r border-slate-300 w-28 bg-indigo-50/70">Start Time</th>
              <th className="p-2.5 border-r border-slate-300 w-28 bg-indigo-50/70">Reach Time</th>
              <th className="p-2.5 border-r border-slate-300 w-36 bg-emerald-50/70">
                Actual
                <br />
                Start Time
              </th>
              <th className="p-2.5 border-r border-slate-300 w-36 bg-emerald-50/70">
                Actual
                <br />
                Reach Time
              </th>
              <th className="p-2.5 border-r border-slate-300 w-24 bg-emerald-50/70">
                Actual
                <br />
                Duration
              </th>
              <th className="p-2.5 w-20">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300 tabular-nums">
            {rows.map((r, idx) => {
              const isDrive = r.type === 'drive'
              const rowBg = isDrive
                ? 'bg-white hover:bg-slate-50'
                : 'bg-amber-50/50 hover:bg-amber-50'

              return (
                <tr key={r.id} className={`${rowBg} transition`}>
                  <td className="p-2 border-r border-slate-300 text-center font-mono text-xs text-slate-500">
                    {idx + 1}
                  </td>

                  {isDrive ? (
                    <>
                      <td className="p-1.5 border-r border-slate-300">
                        <input
                          type="text"
                          value={r.from || ''}
                          onChange={(e) => onUpdateRowField(r.id, 'from', e.target.value)}
                          className="w-full bg-transparent font-semibold text-slate-900 px-1.5 py-1 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5 border-r border-slate-300">
                        <input
                          type="text"
                          value={r.to || ''}
                          onChange={(e) => onUpdateRowField(r.id, 'to', e.target.value)}
                          className="w-full bg-transparent font-semibold text-slate-900 px-1.5 py-1 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5 border-r border-slate-300 text-center">
                        <input
                          type="number"
                          value={r.distance !== '' && r.distance != null ? r.distance : ''}
                          onChange={(e) => onUpdateRowField(r.id, 'distance', e.target.value)}
                          className="w-16 text-center font-mono bg-transparent px-1 py-1 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-1.5 border-r border-slate-300 text-center">
                        <input
                          type="number"
                          value={r.speed !== '' && r.speed != null ? r.speed : ''}
                          onChange={(e) => onUpdateRowField(r.id, 'speed', e.target.value)}
                          className="w-16 text-center font-mono bg-transparent px-1 py-1 rounded focus:bg-white focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                    </>
                  ) : (
                    <>
                      <td colSpan={2} className="p-1.5 border-r border-slate-300">
                        <input
                          type="text"
                          value={r.label || ''}
                          onChange={(e) => onUpdateRowField(r.id, 'label', e.target.value)}
                          className="w-full bg-transparent font-bold text-amber-900 px-1.5 py-1 rounded focus:bg-white focus:ring-1 focus:ring-amber-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 border-r border-slate-300 text-center text-slate-400">-</td>
                      <td className="p-2 border-r border-slate-300 text-center text-slate-400">-</td>
                    </>
                  )}

                  <td className="p-1.5 border-r border-slate-300 text-center font-mono bg-indigo-50/40">
                    {isDrive ? (
                      <span className="font-bold text-indigo-800">{formatDurationHMM(r.durMins)}</span>
                    ) : (
                      <DurationInput
                        mins={r.durMins}
                        onCommit={(val) => onUpdateRowField(r.id, 'plannedDurationHMM', val)}
                        className="w-16 text-center font-mono font-bold text-amber-900 bg-white border border-amber-200 rounded px-1 py-0.5"
                      />
                    )}
                  </td>

                  <td className="p-1.5 border-r border-slate-300 text-center font-mono text-xs bg-indigo-50/40">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="time"
                        value={formatMinsTo24H(r.plannedStartMins)}
                        onChange={(e) =>
                          onUpdateRowField(r.id, 'customPlannedStart', e.target.value)
                        }
                        className={`font-mono text-xs font-semibold bg-white border ${
                          r.customPlannedStart ? 'border-indigo-400' : 'border-slate-300'
                        } rounded px-1.5 py-1`}
                      />
                      {r.customPlannedStart && idx > 0 && (
                        <button
                          type="button"
                          onClick={() => onUpdateRowField(r.id, 'customPlannedStart', '')}
                          title="Reset to cascaded time"
                          className="text-[10px] font-bold text-indigo-600 hover:underline"
                        >
                          ↺
                        </button>
                      )}
                    </div>
                  </td>

                  <td className="p-1.5 border-r border-slate-300 text-center font-mono text-xs bg-indigo-50/40">
                    <input
                      type="time"
                      value={formatMinsTo24H(r.plannedReachMins)}
                      onChange={(e) =>
                        onUpdateRowField(r.id, 'customPlannedReach', e.target.value)
                      }
                      className="font-mono text-xs font-semibold bg-white border border-slate-300 rounded px-1.5 py-1"
                    />
                  </td>

                  <td className="p-1.5 border-r border-slate-300 text-center bg-emerald-50/40">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="time"
                        value={r.actualStart || ''}
                        onChange={(e) => onUpdateRowField(r.id, 'actualStart', e.target.value)}
                        className="font-mono text-xs bg-white border border-slate-300 rounded px-1.5 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => onStampNow(r.id, 'actualStart')}
                        title="Stamp Current Time"
                        className="bg-slate-700 hover:bg-slate-600 text-white text-[10px] font-bold px-1.5 py-1 rounded"
                      >
                        Now
                      </button>
                    </div>
                  </td>

                  <td className="p-1.5 border-r border-slate-300 text-center bg-emerald-50/40">
                    <div className="flex items-center justify-center gap-1">
                      <input
                        type="time"
                        value={r.actualReach || ''}
                        onChange={(e) => onUpdateRowField(r.id, 'actualReach', e.target.value)}
                        className="font-mono text-xs bg-white border border-slate-300 rounded px-1.5 py-1"
                      />
                      <button
                        type="button"
                        onClick={() => onStampNow(r.id, 'actualReach')}
                        title="Stamp Arrival Now"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-1 rounded"
                      >
                        Now
                      </button>
                    </div>
                  </td>

                  <td className="p-2 border-r border-slate-300 text-center font-mono font-bold text-emerald-800 bg-emerald-50/40">
                    {formatDurationHMM(r.actualDurationMins)}
                  </td>

                  <td className="p-1.5 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenGpsModal(r.id, 'to')}
                        title="Configure GPS Geofence"
                        className={`px-1.5 py-1 rounded text-[11px] font-semibold ${
                          r.lat != null
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        📍
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRow(r.id)}
                        title="Delete Row"
                        className="px-1.5 py-1 rounded text-[11px] text-rose-600 hover:bg-rose-50"
                      >
                        ✕
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
