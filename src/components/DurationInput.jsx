import { useState } from 'react'
import { formatDurationHMM } from '../utils/timeSchedule'

export default function DurationInput({ mins, onCommit, className, placeholder = '0:30' }) {
  const formatted = formatDurationHMM(mins)
  const [draft, setDraft] = useState(formatted)
  const [focused, setFocused] = useState(false)

  return (
    <input
      type="text"
      value={focused ? draft : formatted}
      placeholder={placeholder}
      className={className}
      onFocus={() => {
        setDraft(formatted)
        setFocused(true)
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false)
        onCommit(draft)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur()
        }
      }}
    />
  )
}
