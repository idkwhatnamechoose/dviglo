import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Box, ChevronDown, ChevronRight, Circle, Component, Image, Move3D, Square, Type, Video } from 'lucide-react'
import type { NodeType, Vec2 } from '../engine/types'

export function IconButton({ label, active, className = '', children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return <button type="button" className={`icon-button ${active ? 'active' : ''} ${className}`} title={label} aria-label={label} {...props}>{children}</button>
}

export function Section({ title, icon, children, defaultOpen = true, actions }: { title: string; icon?: ReactNode; children: ReactNode; defaultOpen?: boolean; actions?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`inspector-section ${open ? 'open' : ''}`}>
      <div className="section-header">
        <button className="section-title" onClick={() => setOpen((value) => !value)}>
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          {icon}{title}
        </button>
        {actions}
      </div>
      {open && <div className="section-content">{children}</div>}
    </section>
  )
}

export function NumberField({ label, value, onChange, step = 1, min, max, suffix }: { label?: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; suffix?: string }) {
  const [draft, setDraft] = useState(String(Math.round(value * 1000) / 1000))
  useEffect(() => setDraft(String(Math.round(value * 1000) / 1000)), [value])
  const commit = () => {
    const parsed = Number(draft)
    if (Number.isFinite(parsed)) onChange(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, parsed)))
    else setDraft(String(value))
  }
  return (
    <label className="number-field">
      {label && <span className="field-label">{label}</span>}
      <span className="number-input-wrap">
        <input type="number" value={draft} step={step} min={min} max={max} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
        {suffix && <span className="input-suffix">{suffix}</span>}
      </span>
    </label>
  )
}

export function VectorField({ label, value, onChange, step = 1 }: { label: string; value: Vec2; onChange: (value: Vec2) => void; step?: number }) {
  return (
    <div className="vector-field">
      <span className="field-label">{label}</span>
      <div className="vector-inputs">
        <label className="axis-input x"><span>X</span><input aria-label={`${label} X`} type="number" step={step} value={Math.round(value.x * 100) / 100} onChange={(event) => onChange({ ...value, x: Number(event.target.value) })} /></label>
        <label className="axis-input y"><span>Y</span><input aria-label={`${label} Y`} type="number" step={step} value={Math.round(value.y * 100) / 100} onChange={(event) => onChange({ ...value, y: Number(event.target.value) })} /></label>
      </div>
    </div>
  )
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="color-field">
      <span className="field-label">{label}</span>
      <div className="color-input-wrap">
        <input id={id} type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} onChange={(event) => onChange(event.target.value)} />
        <input aria-label={`${label} hex`} value={value.toUpperCase()} onChange={(event) => onChange(event.target.value)} maxLength={9} />
      </div>
    </div>
  )
}

export function TextField({ label, value, onChange, placeholder }: { label?: string; value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="text-field">{label && <span className="field-label">{label}</span>}<input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>
}

export function NodeIcon({ type, size = 15 }: { type: NodeType; size?: number }) {
  const props = { size, strokeWidth: 1.8 }
  if (type === 'Sprite2D') return <Image {...props} className="node-icon sprite" />
  if (type === 'CharacterBody2D') return <Move3D {...props} className="node-icon body" />
  if (type === 'StaticBody2D') return <Square {...props} className="node-icon static" />
  if (type === 'Camera2D') return <Video {...props} className="node-icon camera" />
  if (type === 'Label2D') return <Type {...props} className="node-icon label" />
  if (type === 'Node2D') return <Component {...props} className="node-icon root" />
  return <Box {...props} />
}

export function AssetIcon({ id, size = 18 }: { id: string; size?: number }) {
  if (id.endsWith('.cs')) return <span className="asset-icon script" style={{ fontSize: size - 5 }}>C#</span>
  if (id === 'player') return <span className="asset-preview player" style={{ width: size, height: size }}><i /><i /></span>
  if (id === 'crystal') return <span className="asset-preview crystal" style={{ width: size * 0.7, height: size }} />
  if (id === 'tree') return <span className="asset-preview tree" style={{ width: size, height: size }}>▲</span>
  if (id === 'background') return <span className="asset-preview background" style={{ width: size * 1.35, height: size }}><i /></span>
  return <span className="asset-preview platform" style={{ width: size * 1.35, height: size * 0.55 }} />
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (checked: boolean) => void; label?: string }) {
  return <label className="toggle-field">{label && <span>{label}</span>}<button type="button" role="switch" aria-checked={checked} className={`toggle ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)}><i /></button></label>
}

export function EmptyState({ icon = <Circle size={24} />, title, text }: { icon?: ReactNode; title: string; text?: string }) {
  return <div className="empty-state">{icon}<strong>{title}</strong>{text && <span>{text}</span>}</div>
}
