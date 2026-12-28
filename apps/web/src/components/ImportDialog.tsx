import { useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import type { ImportResult } from '~/lib/api'
import { ApiError, apiImport } from '~/lib/api'
import { IconClose } from './Icons'

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [format, setFormat] = useState<'google_csv' | 'vcard'>('google_csv')
  const [data, setData] = useState('')
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    if (file.name.toLowerCase().endsWith('.vcf')) setFormat('vcard')
    else if (file.name.toLowerCase().endsWith('.csv')) setFormat('google_csv')
    file.text().then(setData).catch(() => setError('Could not read that file.'))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!data.trim()) {
      setError('Choose a file or paste contact data first.')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await apiImport(format, data)
      setResult(res)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Import failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="ct-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form className="ct-modal" role="dialog" aria-modal="true" aria-label="Import contacts" onMouseDown={(e) => e.stopPropagation()} onSubmit={submit}>
        <header className="ct-modal-head">
          <h2>Import contacts</h2>
          <button type="button" className="ct-icon-btn" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </header>
        <div className="ct-modal-body">
          <p className="ct-muted">
            Import a Google Contacts CSV export or a vCard (.vcf) file. Existing contacts
            matched by email or phone are merged automatically.
          </p>
          {error && (
            <p className="ct-notice ct-notice-danger" role="alert">
              {error}
            </p>
          )}
          <div className="ct-segmented" role="tablist" aria-label="Import format">
            <button type="button" role="tab" aria-selected={format === 'google_csv'} className={format === 'google_csv' ? 'is-active' : ''} onClick={() => setFormat('google_csv')}>
              Google CSV
            </button>
            <button type="button" role="tab" aria-selected={format === 'vcard'} className={format === 'vcard' ? 'is-active' : ''} onClick={() => setFormat('vcard')}>
              vCard (.vcf)
            </button>
          </div>
          <label className="ct-field">
            <span>File</span>
            <input type="file" accept=".csv,.vcf,text/csv,text/vcard" onChange={pickFile} />
          </label>
          {fileName && <p className="ct-muted">Loaded {fileName}</p>}
          <label className="ct-field">
            <span>Or paste contact data</span>
            <textarea className="ct-textarea ct-mono" rows={7} value={data} onChange={(e) => setData(e.target.value)} placeholder={format === 'google_csv' ? 'First Name,Last Name,...' : 'BEGIN:VCARD\nVERSION:3.0\n...'} />
          </label>
          {result && (
            <div className="ct-notice ct-notice-success" role="status">
              Imported {result.imported} new contact{result.imported === 1 ? '' : 's'}, merged {result.merged}, skipped {result.skipped}
              {result.labelsCreated.length > 0 ? ` · labels created: ${result.labelsCreated.join(', ')}` : ''}
              {result.errors.length > 0 && (
                <ul>
                  {result.errors.slice(0, 5).map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <footer className="ct-modal-foot">
          <div className="ct-spacer" />
          <button type="button" className="ct-btn" onClick={onClose} disabled={busy}>
            Close
          </button>
          <button type="submit" className="ct-btn ct-btn-primary" disabled={busy}>
            {busy ? 'Importing…' : 'Import'}
          </button>
        </footer>
      </form>
    </div>
  )
}
