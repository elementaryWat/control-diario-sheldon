import { useEffect, useState } from 'react'

// Captura el aviso nativo de instalación (Chrome / Edge / Samsung en Android y escritorio)
let deferredPrompt = null
const listeners = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    listeners.forEach((l) => l())
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    localStorage.setItem('gatito-gris:installed', '1')
    listeners.forEach((l) => l())
  })
}

function detect() {
  const ua = navigator.userAgent || ''
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/i.test(ua)
  const inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp|Twitter|TikTok|Snapchat|; wv\)/i.test(ua)
  const iosOtherBrowser = ios && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
  return { standalone, ios, android, inApp, iosOtherBrowser }
}

export function useInstall() {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force((n) => n + 1)
    listeners.add(l)
    return () => listeners.delete(l)
  }, [])
  const env = detect()
  return { ...env, canPrompt: !!deferredPrompt }
}

export default function InstallApp({ variant = 'banner' }) {
  const env = useInstall()
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(() => localStorage.getItem('gatito-gris:install-dismissed') === '1')
  const [copied, setCopied] = useState(false)

  if (env.standalone) return null
  if (variant === 'banner' && hidden) return null

  const install = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      await deferredPrompt.userChoice.catch(() => {})
      deferredPrompt = null
      return
    }
    setOpen(true)
  }

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(location.origin) } catch { /* ignore */ }
    setCopied(true)
  }

  return (
    <>
      {variant === 'banner' ? (
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-ios-blue px-3 py-2.5 text-white">
          <div className="text-2xl">📲</div>
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-bold leading-tight">Instalar en el celular</div>
            <div className="text-[12px] opacity-85">Abre a pantalla completa, como una app</div>
          </div>
          <button onClick={install} className="h-9 rounded-xl bg-white px-3 text-[14px] font-bold text-ios-blue active:opacity-80">Instalar</button>
          <button
            onClick={() => { localStorage.setItem('gatito-gris:install-dismissed', '1'); setHidden(true) }}
            className="h-9 w-7 text-lg opacity-80"
            aria-label="Ocultar"
          >✕</button>
        </div>
      ) : (
        <button onClick={install} className="h-13 w-full rounded-xl bg-white text-[16px] font-semibold text-ios-blue active:bg-ios-sep">
          📲 Instalar app en este celular
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40" onClick={() => setOpen(false)}>
          <div className="w-full max-w-lg rounded-t-3xl bg-ios-bg p-5 pb-safe" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ios-gray/40" />
            <h3 className="text-lg font-bold">Instalar Control Diario Sheldon</h3>

            {env.inApp ? (
              <Steps
                warn="Estás dentro del navegador de otra app (WhatsApp, Instagram…). Desde ahí no se puede instalar."
                steps={[
                  <>Tocá <b>⋯</b> o <b>⋮</b> arriba a la derecha.</>,
                  <>Elegí <b>{env.ios ? 'Abrir en Safari' : 'Abrir en Chrome'}</b> (o <b>Abrir en el navegador</b>).</>,
                  <>Ahí tocá de nuevo <b>Instalar</b> en el aviso azul.</>,
                ]}
              />
            ) : env.ios ? (
              <Steps
                warn={env.iosOtherBrowser ? 'Si no ves la opción, abrí el enlace en Safari.' : null}
                steps={[
                  <>Tocá el botón <b>Compartir</b> <ShareIcon /> {env.iosOtherBrowser ? '(arriba a la derecha o abajo)' : 'en la barra de abajo de Safari'}.</>,
                  <>Deslizá y elegí <b>Agregar a inicio</b> ➕.</>,
                  <>Tocá <b>Agregar</b>. Abrila siempre desde el ícono de Sheldon.</>,
                ]}
              />
            ) : env.android ? (
              <Steps
                steps={[
                  <>Abrí el enlace en <b>Chrome</b>.</>,
                  <>Tocá <b>⋮</b> (arriba a la derecha).</>,
                  <>Elegí <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</>,
                ]}
              />
            ) : (
              <Steps
                steps={[
                  <>En Chrome o Edge, tocá el ícono de instalar ⊕ en la barra de direcciones.</>,
                  <>O desde el menú <b>⋮ → Instalar Control Diario Sheldon</b>.</>,
                ]}
              />
            )}

            <button onClick={copyLink} className="mt-4 h-12 w-full rounded-xl bg-white text-[15px] font-semibold text-ios-blue active:bg-ios-sep">
              {copied ? '✓ Enlace copiado' : '🔗 Copiar enlace (para pegarlo en Safari/Chrome)'}
            </button>
            <button onClick={() => setOpen(false)} className="mt-2 h-12 w-full rounded-xl bg-ios-label text-[16px] font-semibold text-white">Entendido</button>
          </div>
        </div>
      )}
    </>
  )
}

function Steps({ steps, warn }) {
  return (
    <div className="mt-3">
      {warn && <div className="mb-3 rounded-xl bg-ios-orange/15 px-3 py-2 text-[14px] font-medium text-ios-orange">{warn}</div>}
      <ol className="space-y-2.5">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 rounded-xl bg-white p-3 text-[15px]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ios-blue text-[13px] font-bold text-white">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-[-4px] text-ios-blue" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
    </svg>
  )
}
