import { useRef, useState } from 'react'
import { loadAll, saveMany, MODE_LABEL, getDeviceName, setDeviceName } from '../lib/store'
import { parseBackup } from '../lib/model'
import InstallApp from './InstallApp'

export default function BackupModal({ onClose, onImported, toast }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState(getDeviceName())

  const doExport = async () => {
    setBusy(true)
    try {
      const days = await loadAll()
      const blob = new Blob([JSON.stringify({ app: 'gatito-gris', version: 1, exportedAt: new Date().toISOString(), days }, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `gatito-gris-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      toast(`💾 Exportados ${Object.keys(days).length} días`)
    } catch (e) {
      toast('Error al exportar: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  const doImport = async (file) => {
    if (!file) return
    setBusy(true)
    try {
      const days = parseBackup(await file.text())
      const n = Object.keys(days).length
      if (!n) throw new Error('No se encontraron días válidos en el archivo')
      if (!confirm(`Se importarán ${n} día(s) y reemplazarán los existentes con la misma fecha. ¿Continuar?`)) return
      await saveMany(days)
      toast(`📥 Importados ${n} días`)
      onImported()
      onClose()
    } catch (e) {
      toast('Error al importar: ' + e.message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div className="w-full max-w-lg rounded-t-3xl bg-ios-bg p-4 pb-safe" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-ios-gray/40" />
        <h3 className="mb-3 text-lg font-bold">Respaldo y ajustes</h3>

        <div className="space-y-2">
          <button disabled={busy} onClick={doExport} className="h-13 w-full rounded-xl bg-white text-[16px] font-semibold text-ios-blue active:bg-ios-sep">
            ⬇️ Exportar JSON
          </button>
          <button disabled={busy} onClick={() => fileRef.current?.click()} className="h-13 w-full rounded-xl bg-white text-[16px] font-semibold text-ios-blue active:bg-ios-sep">
            ⬆️ Importar JSON
          </button>
          <InstallApp variant="button" />
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
        </div>

        <label className="mt-4 block">
          <span className="text-[13px] font-semibold text-ios-gray">Nombre de este celular (aparece en cada toma marcada)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setDeviceName(name.trim())}
            placeholder="Ej: Augusto / Novia"
            className="mt-1 h-12 w-full rounded-xl bg-white px-3 text-[16px] outline-none focus:ring-2 focus:ring-ios-blue"
          />
        </label>

        <p className="mt-4 text-[12px] text-ios-gray">
          Modo de datos: <b>{MODE_LABEL}</b>.
          El import acepta backups exportados por esta app, volcados de localStorage ({'{ "clave-AAAA-MM-DD": … }'}) o un día suelto.
        </p>

        <button onClick={() => { setDeviceName(name.trim()); onClose() }} className="mt-4 h-12 w-full rounded-xl bg-ios-label text-[16px] font-semibold text-white">
          Listo
        </button>
      </div>
    </div>
  )
}
