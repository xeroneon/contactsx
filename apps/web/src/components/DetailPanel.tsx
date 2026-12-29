import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Contact } from '~/lib/api'
import { ApiError, apiContact, apiDeleteContact, apiStarContact, photoUrl } from '~/lib/api'
import { avatarColor, contactSubtitle, initialsOf } from '~/lib/format'
import { IconCake, IconClose, IconEdit, IconGlobe, IconLink, IconMail, IconNote, IconPhone, IconPin, IconStar, IconTrash, IconUsers } from './Icons'

export function DetailPanel({
  contactId,
  onEdit,
  onDeleted,
  onClose,
}: {
  contactId: string
  onEdit: (contact: Contact) => void
  onDeleted: (contact: Contact) => void
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['contact', contactId],
    queryFn: () => apiContact(contactId),
  })
  const starMutation = useMutation({
    mutationFn: (starred: boolean) => apiStarContact(contactId, starred),
    onSuccess: async (data) => {
      queryClient.setQueryData(['contact', contactId], data)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
    },
  })
  const deleteMutation = useMutation({
    mutationFn: () => apiDeleteContact(contactId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
      if (query.data) onDeleted(query.data.contact)
    },
  })

  if (query.isPending) {
    return (
      <aside className="ct-detail is-open" aria-label="Contact details">
        <div className="ct-detail-bar">
          <button type="button" className="ct-icon-btn ct-detail-back" aria-label="Back to list" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <p className="ct-muted ct-detail-loading">Loading contact…</p>
      </aside>
    )
  }
  if (query.isError || !query.data) {
    return (
      <aside className="ct-detail is-open" aria-label="Contact details">
        <div className="ct-detail-bar">
          <button type="button" className="ct-icon-btn ct-detail-back" aria-label="Back to list" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <p className="ct-notice ct-notice-danger" role="alert">
          {query.error instanceof ApiError ? query.error.message : 'Could not load contact.'}
        </p>
      </aside>
    )
  }
  const c = query.data.contact
  const photo = c.hasPhoto ? photoUrl(c.id, c.photoUpdatedAt) : null

  return (
    <aside className="ct-detail is-open" aria-label="Contact details">
      <div className="ct-detail-bar">
        <button type="button" className="ct-icon-btn ct-detail-back" aria-label="Back to list" onClick={onClose}>
          <IconClose />
        </button>
        <div className="ct-detail-actions">
          <button
            type="button"
            className={`ct-icon-btn ${c.starred ? 'is-starred' : ''}`}
            aria-label={c.starred ? 'Unstar contact' : 'Star contact'}
            aria-pressed={c.starred}
            onClick={() => starMutation.mutate(!c.starred)}
          >
            <IconStar filled={c.starred} />
          </button>
          <button type="button" className="ct-btn ct-btn-sm" onClick={() => onEdit(c)}>
            <IconEdit width={15} height={15} /> Edit
          </button>
          <button
            type="button"
            className="ct-icon-btn ct-danger-icon"
            aria-label="Delete contact"
            onClick={() => {
              if (window.confirm(`Delete ${c.displayName}?`)) deleteMutation.mutate()
            }}
          >
            <IconTrash />
          </button>
        </div>
      </div>

      <div className="ct-detail-scroll">
        <div className="ct-detail-head">
          <div className="ct-avatar ct-avatar-xl" style={{ background: photo ? undefined : avatarColor(c.displayName) }}>
            {photo ? <img src={photo} alt="" /> : <span>{initialsOf(c.displayName)}</span>}
          </div>
          <h2>{c.displayName}</h2>
          {(c.jobTitle || c.company) && (
            <p className="ct-detail-role">
              {[c.jobTitle, c.company].filter(Boolean).join(', ')}
              {c.department ? ` · ${c.department}` : ''}
            </p>
          )}
          {c.labels.length > 0 && (
            <div className="ct-detail-labels">
              {c.labels.map((l) => (
                <span className="ct-label-chip" key={l.id}>
                  <span className="ct-dot" style={{ background: l.color }} />
                  {l.name}
                </span>
              ))}
            </div>
          )}
          {c.emails.length === 0 && c.phones.length === 0 && (
            <p className="ct-muted">{contactSubtitle({ company: c.company, jobTitle: c.jobTitle })}</p>
          )}
        </div>

        {c.emails.length > 0 && (
          <section className="ct-detail-section">
            <h3><IconMail width={15} height={15} /> Email</h3>
            {c.emails.map((e) => (
              <div className="ct-detail-row" key={e.id}>
                <a href={`mailto:${e.value}`}>{e.value}</a>
                <span className="ct-tag">{e.label}{e.primary ? ' · primary' : ''}</span>
              </div>
            ))}
          </section>
        )}
        {c.phones.length > 0 && (
          <section className="ct-detail-section">
            <h3><IconPhone width={15} height={15} /> Phone</h3>
            {c.phones.map((p) => (
              <div className="ct-detail-row" key={p.id}>
                <a href={`tel:${p.value.replace(/[^\d+]/g, '')}`}>{p.value}</a>
                <span className="ct-tag">{p.label}{p.primary ? ' · primary' : ''}</span>
              </div>
            ))}
          </section>
        )}
        {c.addresses.length > 0 && (
          <section className="ct-detail-section">
            <h3><IconPin width={15} height={15} /> Address</h3>
            {c.addresses.map((a) => (
              <div className="ct-detail-row ct-detail-addr" key={a.id}>
                <span>
                  {[a.street, a.city, [a.region, a.postalCode].filter(Boolean).join(' '), a.country]
                    .filter(Boolean)
                    .join(', ')}
                </span>
                <span className="ct-tag">{a.label}{a.primary ? ' · primary' : ''}</span>
              </div>
            ))}
          </section>
        )}
        {c.urls.length > 0 && (
          <section className="ct-detail-section">
            <h3><IconGlobe width={15} height={15} /> Websites</h3>
            {c.urls.map((u) => (
              <div className="ct-detail-row" key={u.id}>
                <a href={u.value.startsWith('http') ? u.value : `https://${u.value}`} target="_blank" rel="noreferrer noopener">
                  <IconLink width={13} height={13} /> {u.value}
                </a>
                <span className="ct-tag">{u.label}</span>
              </div>
            ))}
          </section>
        )}
        {c.relations.length > 0 && (
          <section className="ct-detail-section">
            <h3><IconUsers width={15} height={15} /> Relations</h3>
            {c.relations.map((r) => (
              <div className="ct-detail-row" key={r.id}>
                <span>{r.name}</span>
                <span className="ct-tag">{r.label}</span>
              </div>
            ))}
          </section>
        )}
        {(c.birthday || c.anniversary) && (
          <section className="ct-detail-section">
            <h3><IconCake width={15} height={15} /> Dates</h3>
            {c.birthday && (
              <div className="ct-detail-row">
                <span>{c.birthday}</span>
                <span className="ct-tag">birthday</span>
              </div>
            )}
            {c.anniversary && (
              <div className="ct-detail-row">
                <span>{c.anniversary}</span>
                <span className="ct-tag">anniversary</span>
              </div>
            )}
          </section>
        )}
        {c.notes && (
          <section className="ct-detail-section">
            <h3><IconNote width={15} height={15} /> Notes</h3>
            <p className="ct-detail-notes">{c.notes}</p>
          </section>
        )}
        {c.nickname && (
          <p className="ct-muted">Nickname: {c.nickname}</p>
        )}
      </div>
    </aside>
  )
}
