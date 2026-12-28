import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { DuplicateGroup } from '~/lib/api'
import { ApiError, apiDuplicates, apiMerge } from '~/lib/api'
import { avatarColor, initialsOf } from '~/lib/format'
import { IconClose, IconMerge } from './Icons'

function groupReason(g: DuplicateGroup): string {
  if (g.reason === 'email') return `Same email · ${g.key}`
  if (g.reason === 'phone') return `Same phone · ${g.key}`
  return `Same name · ${g.key}`
}

export function DuplicatesDialog({ onClose, onMerged }: { onClose: () => void; onMerged: (id: string) => void }) {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['duplicates'], queryFn: apiDuplicates })
  const [primaryByGroup, setPrimaryByGroup] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const mergeMutation = useMutation({
    mutationFn: ({ primaryId, ids }: { primaryId: string; ids: string[] }) => apiMerge(primaryId, ids),
  })

  async function merge(g: DuplicateGroup) {
    const key = `${g.reason}:${g.key}`
    const primaryId = primaryByGroup[key] ?? g.contacts[0]!.id
    const ids = g.contacts.map((c) => c.id).filter((id) => id !== primaryId)
    setBusyKey(key)
    setError(null)
    try {
      const { contact } = await mergeMutation.mutateAsync({ primaryId, ids })
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
      onMerged(contact.id)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Merge failed.')
    } finally {
      setBusyKey(null)
    }
  }

  const groups = query.data?.groups ?? []
  return (
    <div className="ct-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="ct-modal ct-modal-wide" role="dialog" aria-modal="true" aria-label="Merge duplicates" onMouseDown={(e) => e.stopPropagation()}>
        <header className="ct-modal-head">
          <h2>Merge duplicates</h2>
          <button type="button" className="ct-icon-btn" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </header>
        <div className="ct-modal-body">
          {error && (
            <p className="ct-notice ct-notice-danger" role="alert">
              {error}
            </p>
          )}
          {query.isPending && <p className="ct-muted">Scanning contacts…</p>}
          {query.isError && <p className="ct-notice ct-notice-danger">Could not scan for duplicates.</p>}
          {!query.isPending && groups.length === 0 && (
            <p className="ct-notice ct-notice-success">No duplicate contacts found.</p>
          )}
          {groups.map((g) => {
            const key = `${g.reason}:${g.key}`
            const primaryId = primaryByGroup[key] ?? g.contacts[0]!.id
            return (
              <div className="ct-dup-group" key={key}>
                <div className="ct-dup-head">
                  <span>{groupReason(g)}</span>
                  <button type="button" className="ct-btn ct-btn-sm ct-btn-primary" disabled={busyKey === key} onClick={() => merge(g)}>
                    <IconMerge width={15} height={15} />
                    {busyKey === key ? 'Merging…' : 'Merge'}
                  </button>
                </div>
                <div className="ct-dup-contacts">
                  {g.contacts.map((c) => (
                    <label className="ct-dup-contact" key={c.id}>
                      <input
                        type="radio"
                        name={`primary-${key}`}
                        checked={primaryId === c.id}
                        onChange={() => setPrimaryByGroup((m) => ({ ...m, [key]: c.id }))}
                      />
                      <span className="ct-avatar ct-avatar-sm" style={{ background: avatarColor(c.displayName) }}>
                        {c.hasPhoto ? <img src={`/api/v1/contacts/${encodeURIComponent(c.id)}/photo?t=${encodeURIComponent(c.photoUpdatedAt ?? '')}`} alt="" /> : <span>{initialsOf(c.displayName)}</span>}
                      </span>
                      <span className="ct-dup-meta">
                        <strong>{c.displayName}</strong>
                        <span>{[c.primaryEmail, c.primaryPhone, c.company].filter(Boolean).join(' · ') || 'No contact details'}</span>
                      </span>
                      <span className="ct-tag">keep</span>
                    </label>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
        <footer className="ct-modal-foot">
          <span className="ct-muted">Pick which contact to keep; everything else is merged into it.</span>
          <div className="ct-spacer" />
          <button type="button" className="ct-btn" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  )
}
