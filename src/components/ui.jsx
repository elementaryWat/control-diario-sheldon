export function Card({ children, className = '' }) {
  return <section className={`bg-ios-card rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.04)] ${className}`}>{children}</section>
}

export function SectionTitle({ children, right }) {
  return (
    <div className="flex items-end justify-between px-1 mb-2 mt-6">
      <h2 className="text-[13px] font-semibold uppercase tracking-wide text-ios-gray">{children}</h2>
      {right}
    </div>
  )
}

export function Stepper({ value, onMinus, onPlus, unit = 'ml', step = 1, small = false }) {
  const btn = `${small ? 'h-9 w-11 text-sm' : 'h-11 w-14 text-base'} rounded-xl bg-ios-bg font-semibold text-ios-label active:bg-ios-sep active:scale-95 transition`
  return (
    <div className="flex items-center gap-1.5">
      <button type="button" className={btn} onClick={onMinus} aria-label={`Restar ${step} ${unit}`}>−{step}</button>
      <div className={`${small ? 'min-w-12 text-base' : 'min-w-14 text-lg'} text-center font-semibold tabular-nums`}>
        {value}<span className="text-xs font-medium text-ios-gray ml-0.5">{unit}</span>
      </div>
      <button type="button" className={btn} onClick={onPlus} aria-label={`Sumar ${step} ${unit}`}>+{step}</button>
    </div>
  )
}

export function CheckCircle({ checked, onClick, color = 'bg-ios-green', size = 'h-11 w-11', label }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      className={`${size} shrink-0 rounded-full flex items-center justify-center transition active:scale-90 ${
        checked ? `${color} text-white` : 'border-2 border-ios-sep bg-white text-transparent'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </button>
  )
}

const pillColors = {
  blue: 'bg-ios-blue', teal: 'bg-ios-teal', purple: 'bg-ios-purple', orange: 'bg-ios-orange', red: 'bg-ios-red', green: 'bg-ios-green',
}

export function TaskPill({ checked, onClick, children, color = 'blue' }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onClick}
      className={`min-h-10 rounded-full px-3.5 text-[14px] font-semibold flex items-center gap-1.5 transition active:scale-95 ${
        checked ? `${pillColors[color]} text-white` : 'bg-ios-bg text-ios-label'
      }`}
    >
      <span className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded-full text-[11px] ${checked ? 'bg-white/30' : 'border-2 border-ios-gray/50'}`}>
        {checked ? '✓' : ''}
      </span>
      {children}
    </button>
  )
}
