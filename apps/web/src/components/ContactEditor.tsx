import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import type { Contact, ContactInput, Label } from '~/lib/api'
import {
  ApiError,
  apiContact,
  apiCreateContact,
  apiDeleteContact,
  apiDeletePhoto,
  apiUpdateContact,
  apiUploadPhoto,
  photoUrl,
} from '~/lib/api'
import { IconClose, IconStar, IconTrash } from './Icons'

type Entry = { key: string }
type EmailRow = Entry & { label: string; value: string; primary: boolean }
type PhoneRow = Entry & { label: string; value: string; primary: boolean }
type AddressRow = Entry & {
  label: string
  street: string
  city: string
  region: string
  postalCode: string
  country: string
  primary: boolean
}
type UrlRow = Entry & { label: string; value: string }
type RelRow = Entry & { label: string; name: string }
type DateRow = Entry & { label: string; value: string }

let keySeq = 1
const nextKey = () => `k${keySeq++}`

const EMAIL_LABELS = ['home', 'work', 'other']
const PHONE_LABELS = ['mobile', 'home', 'work', 'main', 'other']
const ADDRESS_LABELS = ['home', 'work', 'other']
const URL_LABELS = ['website', 'profile', 'portfolio', 'other']
const REL_LABELS = ['friend', 'family', 'partner', 'spouse', 'child', 'parent', 'sibling', 'coworker', 'other']

function initialEmail(c: Contact | null): EmailRow[] {
  return (c?.emails ?? []).map((e) => ({ key: nextKey(), label: e.label, value: e.value, primary: e.primary }))
}
function initialPhones(c: Contact | null): PhoneRow[] {
  return (c?.phones ?? []).map((p) => ({ key: nextKey(), label: p.label, value: p.value, primary: p.primary }))
}
function initialAddresses(c: Contact | null): AddressRow[] {
  return (c?.addresses ?? []).map((a) => ({
    key: nextKey(),
    label: a.label,
    street: a.street,
    city: a.city,
    region: a.region,
    postalCode: a.postalCode,
    country: a.country,
    primary: a.primary,
  }))
}
function initialUrls(c: Contact | null): UrlRow[] {
  return (c?.urls ?? []).map((u) => ({ key: nextKey(), label: u.label, value: u.value }))
}
function initialRelations(c: Contact | null): RelRow[] {
  return (c?.relations ?? []).map((r) => ({ key: nextKey(), label: r.label, name: r.name }))
}
function initialDates(c: Contact | null): DateRow[] {
  return (c?.dates ?? []).map((d) => ({ key: nextKey(), label: d.label, value: d.value }))
}

export function ContactEditor({
  contact,
  labels,
  onClose,
  onSaved,
  onDeleted,
}: {
  contact: Contact | null
  labels: Label[]
  onClose: () => void
  onSaved: (contact: Contact) => void
  onDeleted: (contact: Contact | null) => void
}) {
  const queryClient = useQueryClient()
  const isEdit = contact != null
  const [prefix, setPrefix] = useState(contact?.prefix ?? '')
  const [givenName, setGivenName] = useState(contact?.givenName ?? '')
  const [middleName, setMiddleName] = useState(contact?.middleName ?? '')
  const [familyName, setFamilyName] = useState(contact?.familyName ?? '')
  const [suffix, setSuffix] = useState(contact?.suffix ?? '')
  const [displayName, setDisplayName] = useState(contact?.displayName ?? '')
  const [nickname, setNickname] = useState(contact?.nickname ?? '')
  const [company, setCompany] = useState(contact?.company ?? '')
  const [jobTitle, setJobTitle] = useState(contact?.jobTitle ?? '')
  const [department, setDepartment] = useState(contact?.department ?? '')
  const [notes, setNotes] = useState(contact?.notes ?? '')
  const [birthday, setBirthday] = useState(contact?.birthday ?? '')
  const [anniversary, setAnniversary] = useState(contact?.anniversary ?? '')
  const [gender, setGender] = useState(contact?.gender ?? '')
  const [phoneticGivenName, setPhoneticGivenName] = useState(contact?.phoneticGivenName ?? '')
  const [phoneticMiddleName, setPhoneticMiddleName] = useState(contact?.phoneticMiddleName ?? '')
  const [phoneticFamilyName, setPhoneticFamilyName] = useState(contact?.phoneticFamilyName ?? '')
  const [dates, setDates] = useState<DateRow[]>(initialDates(contact))
  const [starred, setStarred] = useState(contact?.starred ?? false)
  const [labelIds, setLabelIds] = useState<string[]>(contact?.labels.map((l) => l.id) ?? [])
  const [emails, setEmails] = useState<EmailRow[]>(initialEmail(contact))
  const [phones, setPhones] = useState<PhoneRow[]>(initialPhones(contact))
  const [addresses, setAddresses] = useState<AddressRow[]>(initialAddresses(contact))
  const [urls, setUrls] = useState<UrlRow[]>(initialUrls(contact))
  const [relations, setRelations] = useState<RelRow[]>(initialRelations(contact))
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function toggleLabel(id: string) {
    setLabelIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  }

  const deleteMutation = useMutation({
    mutationFn: () => apiDeleteContact(contact!.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
      await queryClient.invalidateQueries({ queryKey: ['contact-events'] })
      onDeleted(contact)
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not delete contact.'),
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const input: ContactInput = {
      prefix,
      givenName,
      middleName,
      familyName,
      suffix,
      displayName,
      nickname,
      company,
      jobTitle,
      department,
      notes,
      birthday,
      anniversary,
      gender,
      phoneticGivenName,
      phoneticMiddleName,
      phoneticFamilyName,
      starred,
      emails: emails.filter((e) => e.value.trim()).map((e) => ({ label: e.label, value: e.value.trim(), primary: e.primary })),
      phones: phones.filter((p) => p.value.trim()).map((p) => ({ label: p.label, value: p.value.trim(), primary: p.primary })),
      addresses: addresses
        .filter((a) => [a.street, a.city, a.region, a.postalCode, a.country].some((v) => v.trim()))
        .map((a) => ({ ...a, label: a.label })),
      urls: urls.filter((u) => u.value.trim()).map((u) => ({ label: u.label, value: u.value.trim() })),
      relations: relations.filter((r) => r.name.trim()).map((r) => ({ label: r.label, name: r.name.trim() })),
      dates: dates.filter((d) => d.value.trim()).map((d) => ({ label: d.label.trim() || 'date', value: d.value.trim() })),
      labelIds,
    }
    const hasIdentity =
      Boolean(input.givenName?.trim() || input.familyName?.trim() || input.displayName?.trim() || input.company?.trim()) ||
      (input.emails?.length ?? 0) > 0 ||
      (input.phones?.length ?? 0) > 0
    if (!hasIdentity) {
      setError('Add a name, company, email or phone number.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      let saved: Contact
      if (isEdit) {
        saved = (await apiUpdateContact(contact.id, input)).contact
        if (pendingPhoto) await apiUploadPhoto(contact.id, pendingPhoto)
        else if (removePhoto) await apiDeletePhoto(contact.id)
        saved = (
          await queryClient.fetchQuery({
            queryKey: ['contact', contact.id],
            queryFn: () => apiContact(contact.id),
            staleTime: 0,
          })
        ).contact
      } else {
        const created = (await apiCreateContact(input)).contact
        if (pendingPhoto) await apiUploadPhoto(created.id, pendingPhoto)
        saved = (
          await queryClient.fetchQuery({
            queryKey: ['contact', created.id],
            queryFn: () => apiContact(created.id),
            staleTime: 0,
          })
        ).contact
      }
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
      await queryClient.invalidateQueries({ queryKey: ['contact-events'] })
      onSaved(saved)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save contact.')
    } finally {
      setBusy(false)
    }
  }

  const photoSrc = contact?.hasPhoto && !removePhoto ? photoUrl(contact.id, contact.photoUpdatedAt) : null

  return (
    <div className="ct-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <form
        className="ct-modal ct-editor"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Edit contact' : 'New contact'}
        onMouseDown={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <header className="ct-modal-head">
          <h2>{isEdit ? 'Edit contact' : 'New contact'}</h2>
          <div className="ct-modal-head-actions">
            <button
              type="button"
              className={`ct-icon-btn ${starred ? 'is-starred' : ''}`}
              aria-label={starred ? 'Unstar contact' : 'Star contact'}
              aria-pressed={starred}
              onClick={() => setStarred((v) => !v)}
            >
              <IconStar filled={starred} />
            </button>
            <button type="button" className="ct-icon-btn" aria-label="Close" onClick={onClose}>
              <IconClose />
            </button>
          </div>
        </header>

        <div className="ct-modal-body">
          {error && (
            <p className="ct-notice ct-notice-danger" role="alert">
              {error}
            </p>
          )}

          <div className="ct-editor-top">
            <div className="ct-editor-photo">
              <div className="ct-avatar ct-avatar-xl">
                {photoSrc ? (
                  <img src={photoSrc} alt="" />
                ) : pendingPhoto ? (
                  <img src={URL.createObjectURL(pendingPhoto)} alt="" />
                ) : (
                  <span>{(givenName || displayName || 'C').slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              {isEdit && contact?.hasPhoto && (
                <button type="button" className="ct-link-btn" onClick={() => { setRemovePhoto(true); setPendingPhoto(null) }}>
                  Remove photo
                </button>
              )}
            </div>
            <div className="ct-editor-name">
              <div className="ct-field-row">
                <label className="ct-field ct-field-xs">
                  <span>Prefix</span>
                  <input className="ct-input" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="Dr." />
                </label>
                <label className="ct-field">
                  <span>First name</span>
                  <input className="ct-input" value={givenName} onChange={(e) => setGivenName(e.target.value)} placeholder="Ada" autoFocus={!isEdit} />
                </label>
                <label className="ct-field">
                  <span>Middle name</span>
                  <input className="ct-input" value={middleName} onChange={(e) => setMiddleName(e.target.value)} />
                </label>
              </div>
              <div className="ct-field-row">
                <label className="ct-field">
                  <span>Last name</span>
                  <input className="ct-input" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="Lovelace" />
                </label>
                <label className="ct-field ct-field-xs">
                  <span>Suffix</span>
                  <input className="ct-input" value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="Jr." />
                </label>
              </div>
              <label className="ct-field">
                <span>Display name (optional override)</span>
                <input className="ct-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Computed from names if empty" />
              </label>
            </div>
          </div>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Email</h3>
              <button type="button" className="ct-link-btn" onClick={() => setEmails((rows) => [...rows, { key: nextKey(), label: 'home', value: '', primary: rows.length === 0 }])}>
                + Add email
              </button>
            </div>
            {emails.map((row) => (
              <div className="ct-entry-row" key={row.key}>
                <select
                  className="ct-select ct-entry-label"
                  aria-label="Email label"
                  value={row.label}
                  onChange={(e) => setEmails((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                >
                  {[...new Set([...EMAIL_LABELS, row.label])].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <input
                  className="ct-input"
                  type="email"
                  inputMode="email"
                  aria-label="Email address"
                  value={row.value}
                  onChange={(e) => setEmails((rows) => rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                  placeholder="name@example.com"
                />
                <label className="ct-radio">
                  <input
                    type="radio"
                    name="primary-email"
                    checked={row.primary}
                    onChange={() => setEmails((rows) => rows.map((r) => ({ ...r, primary: r.key === row.key })))}
                  />
                  <span>Primary</span>
                </label>
                <button type="button" className="ct-icon-btn" aria-label="Remove email" onClick={() => setEmails((rows) => rows.filter((r) => r.key !== row.key))}>
                  <IconTrash />
                </button>
              </div>
            ))}
          </section>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Phone</h3>
              <button type="button" className="ct-link-btn" onClick={() => setPhones((rows) => [...rows, { key: nextKey(), label: 'mobile', value: '', primary: rows.length === 0 }])}>
                + Add phone
              </button>
            </div>
            {phones.map((row) => (
              <div className="ct-entry-row" key={row.key}>
                <select
                  className="ct-select ct-entry-label"
                  aria-label="Phone label"
                  value={row.label}
                  onChange={(e) => setPhones((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                >
                  {[...new Set([...PHONE_LABELS, row.label])].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <input
                  className="ct-input"
                  type="tel"
                  inputMode="tel"
                  aria-label="Phone number"
                  value={row.value}
                  onChange={(e) => setPhones((rows) => rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                  placeholder="+1 555 0100"
                />
                <label className="ct-radio">
                  <input
                    type="radio"
                    name="primary-phone"
                    checked={row.primary}
                    onChange={() => setPhones((rows) => rows.map((r) => ({ ...r, primary: r.key === row.key })))}
                  />
                  <span>Primary</span>
                </label>
                <button type="button" className="ct-icon-btn" aria-label="Remove phone" onClick={() => setPhones((rows) => rows.filter((r) => r.key !== row.key))}>
                  <IconTrash />
                </button>
              </div>
            ))}
          </section>

          <section className="ct-editor-section">
            <h3>Company</h3>
            <div className="ct-field-row">
              <label className="ct-field">
                <span>Company</span>
                <input className="ct-input" value={company} onChange={(e) => setCompany(e.target.value)} />
              </label>
              <label className="ct-field">
                <span>Job title</span>
                <input className="ct-input" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
              </label>
              <label className="ct-field">
                <span>Department</span>
                <input className="ct-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
              </label>
            </div>
          </section>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Address</h3>
              <button
                type="button"
                className="ct-link-btn"
                onClick={() =>
                  setAddresses((rows) => [
                    ...rows,
                    { key: nextKey(), label: 'home', street: '', city: '', region: '', postalCode: '', country: '', primary: rows.length === 0 },
                  ])
                }
              >
                + Add address
              </button>
            </div>
            {addresses.map((row) => (
              <div className="ct-address-card" key={row.key}>
                <div className="ct-entry-row">
                  <select
                    className="ct-select ct-entry-label"
                    aria-label="Address label"
                    value={row.label}
                    onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                  >
                    {[...new Set([...ADDRESS_LABELS, row.label])].map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                  <input
                    className="ct-input"
                    aria-label="Street"
                    placeholder="Street"
                    value={row.street}
                    onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, street: e.target.value } : r)))}
                  />
                  <button type="button" className="ct-icon-btn" aria-label="Remove address" onClick={() => setAddresses((rows) => rows.filter((r) => r.key !== row.key))}>
                    <IconTrash />
                  </button>
                </div>
                <div className="ct-field-row">
                  <input className="ct-input" aria-label="City" placeholder="City" value={row.city} onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, city: e.target.value } : r)))} />
                  <input className="ct-input" aria-label="Region" placeholder="State / region" value={row.region} onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, region: e.target.value } : r)))} />
                  <input className="ct-input" aria-label="Postal code" placeholder="Postal code" value={row.postalCode} onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, postalCode: e.target.value } : r)))} />
                  <input className="ct-input" aria-label="Country" placeholder="Country" value={row.country} onChange={(e) => setAddresses((rows) => rows.map((r) => (r.key === row.key ? { ...r, country: e.target.value } : r)))} />
                </div>
              </div>
            ))}
          </section>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Websites</h3>
              <button type="button" className="ct-link-btn" onClick={() => setUrls((rows) => [...rows, { key: nextKey(), label: 'website', value: '' }])}>
                + Add website
              </button>
            </div>
            {urls.map((row) => (
              <div className="ct-entry-row" key={row.key}>
                <select
                  className="ct-select ct-entry-label"
                  aria-label="Website label"
                  value={row.label}
                  onChange={(e) => setUrls((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                >
                  {[...new Set([...URL_LABELS, row.label])].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <input
                  className="ct-input"
                  type="url"
                  aria-label="Website URL"
                  value={row.value}
                  onChange={(e) => setUrls((rows) => rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                  placeholder="https://example.com"
                />
                <button type="button" className="ct-icon-btn" aria-label="Remove website" onClick={() => setUrls((rows) => rows.filter((r) => r.key !== row.key))}>
                  <IconTrash />
                </button>
              </div>
            ))}
          </section>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Relations</h3>
              <button type="button" className="ct-link-btn" onClick={() => setRelations((rows) => [...rows, { key: nextKey(), label: 'friend', name: '' }])}>
                + Add relation
              </button>
            </div>
            {relations.map((row) => (
              <div className="ct-entry-row" key={row.key}>
                <select
                  className="ct-select ct-entry-label"
                  aria-label="Relation label"
                  value={row.label}
                  onChange={(e) => setRelations((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                >
                  {[...new Set([...REL_LABELS, row.label])].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
                <input
                  className="ct-input"
                  aria-label="Relation name"
                  value={row.name}
                  onChange={(e) => setRelations((rows) => rows.map((r) => (r.key === row.key ? { ...r, name: e.target.value } : r)))}
                  placeholder="Name"
                />
                <button type="button" className="ct-icon-btn" aria-label="Remove relation" onClick={() => setRelations((rows) => rows.filter((r) => r.key !== row.key))}>
                  <IconTrash />
                </button>
              </div>
            ))}
          </section>

          <section className="ct-editor-section">
            <h3>Dates</h3>
            <div className="ct-field-row">
              <label className="ct-field">
                <span>Birthday</span>
                <input className="ct-input" value={birthday} onChange={(e) => setBirthday(e.target.value)} placeholder="YYYY-MM-DD" />
              </label>
              <label className="ct-field">
                <span>Anniversary</span>
                <input className="ct-input" value={anniversary} onChange={(e) => setAnniversary(e.target.value)} placeholder="YYYY-MM-DD" />
              </label>
              <label className="ct-field">
                <span>Nickname</span>
                <input className="ct-input" value={nickname} onChange={(e) => setNickname(e.target.value)} />
              </label>
              <label className="ct-field">
                <span>Gender</span>
                <select className="ct-select" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="">—</option>
                  <option value="female">female</option>
                  <option value="male">male</option>
                  <option value="other">other</option>
                </select>
              </label>
              <label className="ct-field">
                <span>Phonetic first name</span>
                <input className="ct-input" value={phoneticGivenName} onChange={(e) => setPhoneticGivenName(e.target.value)} />
              </label>
              <label className="ct-field">
                <span>Phonetic middle name</span>
                <input className="ct-input" value={phoneticMiddleName} onChange={(e) => setPhoneticMiddleName(e.target.value)} />
              </label>
              <label className="ct-field">
                <span>Phonetic last name</span>
                <input className="ct-input" value={phoneticFamilyName} onChange={(e) => setPhoneticFamilyName(e.target.value)} />
              </label>
            </div>
          </section>

          <section className="ct-editor-section">
            <div className="ct-editor-section-head">
              <h3>Other dates</h3>
              <button type="button" className="ct-link-btn" onClick={() => setDates((rows) => [...rows, { key: nextKey(), label: 'date', value: '' }])}>
                + Add date
              </button>
            </div>
            {dates.map((row) => (
              <div className="ct-entry-row" key={row.key}>
                <input
                  className="ct-input ct-entry-label"
                  aria-label="Date label"
                  value={row.label}
                  onChange={(e) => setDates((rows) => rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                  placeholder="Label (e.g. Met)"
                />
                <input
                  className="ct-input"
                  aria-label="Date value"
                  value={row.value}
                  onChange={(e) => setDates((rows) => rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                  placeholder="YYYY-MM-DD"
                />
                <button type="button" className="ct-icon-btn" aria-label="Remove date" onClick={() => setDates((rows) => rows.filter((r) => r.key !== row.key))}>
                  <IconTrash />
                </button>
              </div>
            ))}
            {dates.length === 0 && <p className="ct-muted">No other dates.</p>}
          </section>

          <section className="ct-editor-section">
            <h3>Labels</h3>
            {labels.length === 0 ? (
              <p className="ct-muted">No labels yet — create one from the sidebar.</p>
            ) : (
              <div className="ct-label-checks">
                {labels.map((l) => (
                  <label className="ct-label-check" key={l.id}>
                    <input type="checkbox" checked={labelIds.includes(l.id)} onChange={() => toggleLabel(l.id)} />
                    <span className="ct-dot" style={{ background: l.color }} />
                    <span>{l.name}</span>
                  </label>
                ))}
              </div>
            )}
          </section>

          <section className="ct-editor-section">
            <h3>Notes</h3>
            <textarea className="ct-textarea" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything worth remembering" />
          </section>

          <section className="ct-editor-section">
            <h3>Photo</h3>
            <div className="ct-photo-row">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  setPendingPhoto(f)
                  if (f) setRemovePhoto(false)
                }}
              />
              <span className="ct-muted">PNG, JPEG, WebP or GIF up to 3 MB.</span>
            </div>
          </section>
        </div>

        <footer className="ct-modal-foot">
          {isEdit && (
            <button
              type="button"
              className="ct-btn ct-btn-danger"
              disabled={deleteMutation.isPending || busy}
              onClick={() => {
                if (window.confirm(`Delete ${contact?.displayName ?? 'this contact'}?`)) deleteMutation.mutate()
              }}
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
            </button>
          )}
          <div className="ct-spacer" />
          <button type="button" className="ct-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="ct-btn ct-btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create contact'}
          </button>
        </footer>
      </form>
    </div>
  )
}
