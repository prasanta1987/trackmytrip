const TOAST_COLORS = {
  success: 'bg-emerald-900 text-emerald-50 border-emerald-700',
  error: 'bg-rose-900 text-rose-50 border-rose-700',
  info: 'bg-slate-900 text-slate-50 border-slate-700',
}

export default function ToastContainer({ toasts }) {
  return (
    <div className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`${TOAST_COLORS[t.type] || TOAST_COLORS.info} border px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-medium pointer-events-auto transition-all duration-300`}
        >
          {t.message}
        </div>
      ))}
    </div>
  )
}
