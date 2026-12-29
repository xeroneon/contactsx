import { useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import type { ImportFormat, ImportMapping, ImportPreview, ImportResult } from '~/lib/api'
import { ApiError, apiImport, apiImportPreview } from '~/lib/api'
import { IconClose } from './Icons'

type MappingKey = keyof ImportMapping

const FIELD_DEFS: Array<{ key: MappingKey; label: string; hints: string[] }> = [
  { key: 'givenName', label: 'First name', hints: ['first name', 'firstname', 'given name', 'first'] },
  { key: 'middleName', label: 'Middle name', hints: ['middle name', 'middlename'] },
  { key: 'familyName', label: 'Last name', hints: ['last name', 'lastname', 'family name', 'surname', 'last'] },
  { key: 'displayName', label: 'Full / display name', hints: ['display name', 'full name', 'name'] },
  { key: 'nickname', label: 'Nickname', hints: ['nickname'] },
  { key: 'email', label: 'Email', hints: ['email', 'e-mail', 'mail'] },
  { key: 'phone', label: 'Phone', hints: ['phone', 'mobile', 'cell', 'tel'] },
  { key: 'company', label: 'Company', hints: ['company', 'organization', 'org'] },
  { key: 'jobTitle', label: 'Job title', hints: ['job title', 'title'] },
  { key: 'department', label: 'Department', hints: ['department'] },
  { key: 'notes', label: 'Notes', hints: ['notes', 'note', 'comment'] },
  { key: 'birthday', label: 'Birthday', hints: ['birthday', 'birth'] },
  { key: 'gender', label: 'Gender', hints: ['gender', 'sex'] },
  { key: 'phoneticGivenName', label: 'Phonetic first name', hints: ['phonetic first'] },
  { key: 'phoneticMiddleName', label: 'Phonetic middle name', hints: ['phonetic middle'] },
  { key: 'phoneticFamilyName', label: 'Phonetic last name', hints: ['phonetic last'] },
  { key: 'labels', label: 'Labels / groups', hints: ['labels', 'label', 'group', 'groups', 'tags'] },
  { key: 'address', label: 'Address', hints: ['address', 'street'] },
  { key: 'website', label: 'Website', hints: ['website', 'url', 'web'] },
]

function firstCsvRow(text: string): string[] {
  const row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else inQuotes = false
      } else field += ch
      continue
    }
    if (ch === '"') inQuotes = true
    else if (ch === ',') {
      row.push(field.trim())
      field = ''
    } else if (ch === '\n') {
      row.push(field.trim())
      return row.filter((v) => v !== '')
    } else if (ch !== '\r') field += ch
  }
  if (field.trim() || row.length) row.push(field.trim())
  return row.filter((v) => v !== '')
}

function autoMap(headers: string[]): ImportMapping {
  const mapping: ImportMapping = {}
  const used = new Set<string>()
  for (const def of FIELD_DEFS) {
    const lower = headers.map((h) => h.toLowerCase())
    let found = headers.find((h, i) => !used.has(h) && def.hints.some((hint) => lower[i] === hint))
    if (!found) {
      found = headers.find((h, i) => !used.has(h) && def.hints.some((hint) => lower[i]?.includes(hint)))
    }
    if (found) {
      mapping[def.key] = found
      used.add(found)
    }
  }
  return mapping
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const [format, setFormat] = useState<ImportFormat>('google_csv')
  const [data, setData] = useState('')
  const [fileName, setFileName] = useState('')
  const [mapping, setMapping] = useState<ImportMapping>({})
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [previewBusy, setPreviewBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const headers = useMemo(() => (format === 'csv_mapped' ? firstCsvRow(data) : []), [format, data])
  const mappingCount = Object.values(mapping).filter(Boolean).length

  function resetOutputs() {
    setPreview(null)
    setResult(null)
    setError(null)
  }

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const lower = file.name.toLowerCase()
    let nextFormat: ImportFormat = format
    if (lower.endsWith('.vcf')) nextFormat = 'vcard'
    else if (lower.endsWith('.csv')) nextFormat = format === 'csv_mapped' ? 'csv_mapped' : 'google_csv'
    setFormat(nextFormat)
    file
      .text()
      .then((text) => {
        setData(text)
        setMapping(nextFormat === 'csv_mapped' ? autoMap(firstCsvRow(text)) : {})
        resetOutputs()
      })
      .catch(() => setError('Could not read that file.'))
  }

  function changeFormat(next: ImportFormat) {
    setFormat(next)
    setMapping(next === 'csv_mapped' ? autoMap(firstCsvRow(data)) : {})
    resetOutputs()
  }

  async function loadPreview() {
    if (previewBusy) return
    if (!data.trim()) {
      setError('Choose a file or paste contact data first.')
      return
    }
    if (format === 'csv_mapped' && mappingCount === 0) {
      setError('Map at least one CSV column before previewing.')
      return
    }
    setPreviewBusy(true)
    setError(null)
    try {
      const res = await apiImportPreview(format, data, format === 'csv_mapped' ? mapping : undefined)
      setPreview(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Preview failed.')
    } finally {
      setPreviewBusy(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (!data.trim()) {
      setError('Choose a file or paste contact data first.')
      return
    }
    if (format === 'csv_mapped' && mappingCount === 0) {
      setError('Map at least one CSV column before importing.')
      return
    }
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const res = await apiImport(format, data, format === 'csv_mapped' ? mapping : undefined)
      setResult(res)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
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
            Import a Google Contacts CSV export, a vCard (.vcf) file, or any CSV by mapping
            its columns. Existing contacts matched by email or phone are merged automatically.
          </p>
          {error && (
            <p className="ct-notice ct-notice-danger" role="alert">
              {error}
            </p>
          )}
          <div className="ct-segmented" role="tablist" aria-label="Import format">
            <button type="button" role="tab" aria-selected={format === 'google_csv'} className={format === 'google_csv' ? 'is-active' : ''} onClick={() => changeFormat('google_csv')}>
              Google CSV
            </button>
            <button type="button" role="tab" aria-selected={format === 'vcard'} className={format === 'vcard' ? 'is-active' : ''} onClick={() => changeFormat('vcard')}>
              vCard (.vcf)
            </button>
            <button type="button" role="tab" aria-selected={format === 'csv_mapped'} className={format === 'csv_mapped' ? 'is-active' : ''} onClick={() => changeFormat('csv_mapped')}>
              Custom CSV
            </button>
          </div>
          <label className="ct-field">
            <span>File</span>
            <input type="file" accept=".csv,.vcf,text/csv,text/vcard" onChange={pickFile} />
          </label>
          {fileName && <p className="ct-muted">Loaded {fileName}</p>}
          <label className="ct-field">
            <span>Or paste contact data</span>
            <textarea
              className="ct-textarea ct-mono"
              rows={format === 'csv_mapped' ? 5 : 7}
              value={data}
              onChange={(e) => {
                setData(e.target.value)
                if (format === 'csv_mapped' && mappingCount === 0) setMapping(autoMap(firstCsvRow(e.target.value)))
                resetOutputs()
              }}
              placeholder={
                format === 'google_csv'
                  ? 'First Name,Last Name,Organization Name,E-mail 1 - Value'
                  : format === 'csv_mapped'
                    ? 'First Name,Last Name,Email,Phone,Labels'
                    : 'BEGIN:VCARD\nVERSION:3.0\n...'
              }
            />
          </label>

          {format === 'csv_mapped' && (
            <div className="ct-import-mapping">
              <div className="ct-editor-section-head">
                <h3>Column mapping</h3>
                <span className="ct-muted">
                  {headers.length ? `${headers.length} columns detected` : 'Paste or load a CSV to see columns'}
                </span>
              </div>
              {headers.length > 0 && (
                <div className="ct-import-mapping-grid">
                  {FIELD_DEFS.map((def) => (
                    <label className="ct-field" key={def.key}>
                      <span>{def.label}</span>
                      <select
                        className="ct-select"
                        aria-label={`${def.label} column`}
                        value={mapping[def.key] ?? ''}
                        onChange={(e) => {
                          const value = e.target.value
                          setMapping((prev) => {
                            const next = { ...prev }
                            if (value) next[def.key] = value
                            else delete next[def.key]
                            return next
                          })
                          setPreview(null)
                          setResult(null)
                        }}
                      >
                        <option value="">— none —</option>
                        {headers.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {preview && (
            <div className="ct-notice" role="status">
              <strong>Preview:</strong> {preview.total} row{preview.total === 1 ? '' : 's'} — {preview.newContacts} new,{' '}
              {preview.merged} will merge into existing contacts
              {preview.labelsToCreate.length > 0 ? ` · new labels: ${preview.labelsToCreate.join(', ')}` : ''}
              {preview.sample.length > 0 && (
                <ul>
                  {preview.sample.map((s, i) => (
                    <li key={i}>
                      {s.displayName || '(unnamed)'} {s.email ? `· ${s.email}` : ''} {s.phone ? `· ${s.phone}` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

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
          <button type="button" className="ct-btn" disabled={previewBusy || busy} onClick={() => void loadPreview()}>
            {previewBusy ? 'Previewing…' : 'Preview'}
          </button>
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
