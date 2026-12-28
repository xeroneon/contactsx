import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { Contact, ContactSummary, Label } from '~/lib/api'
import {
  ApiError,
  apiContacts,
  apiCreateLabel,
  apiDeleteLabel,
  apiExport,
  apiLogout,
  apiStarContact,
  apiUpdateLabel,
  photoUrl,
} from '~/lib/api'
import { avatarColor, contactSubtitle, groupContacts, initialsOf } from '~/lib/format'
import { ContactEditor } from './ContactEditor'
import { DetailPanel } from './DetailPanel'
import { DuplicatesDialog } from './DuplicatesDialog'
import { ImportDialog } from './ImportDialog'
import { IconClose, IconDownload, IconEdit, IconMenu, IconMerge, IconMoon, IconPlus, IconSearch, IconStar, IconSun, IconTag, IconUpload, IconUsers } from './Icons'

type Filter = { kind: 'all' } | { kind: 'starred' } | { kind: 'label'; labelId: string }

export function AppShell({ user }: { user: { email: string; displayName: string } }) {
  const queryClient = useQueryClient()
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilter] = useState<Filter>({ kind: 'all' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ contact: Contact | null } | null>(null)
  const [showImport, setShowImport] = useState(false)
  const [showDuplicates, setShowDuplicates] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [newLabelName, setNewLabelName] = useState('')
  const [editingLabel, setEditingLabel] = useState<{ id: string; name: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('ct-theme')
      if (saved === 'dark' || saved === 'light') setTheme(saved)
    } catch {
      // ignore
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem('ct-theme', theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  const labelId = filter.kind === 'label' ? filter.labelId : undefined
  const starred = filter.kind === 'starred'
  const listQuery = useQuery({
    queryKey: ['contacts', debouncedQuery, labelId ?? '', starred ? '1' : '0'],
    queryFn: () => apiContacts({ q: debouncedQuery || undefined, labelId, starred }),
  })
  const allQuery = useQuery({ queryKey: ['contacts-all'], queryFn: () => apiContacts({}) })

  const contacts: ContactSummary[] = listQuery.data?.contacts ?? []
  const labels: Label[] = allQuery.data?.labels ?? listQuery.data?.labels ?? []
  const allCount = allQuery.data?.total ?? 0
  const starredCount = useMemo(
    () => (allQuery.data?.contacts ?? []).filter((c) => c.starred).length,
    [allQuery.data],
  )
  const groups = useMemo(() => groupContacts(contacts), [contacts])

  const starMutation = useMutation({
    mutationFn: ({ id, starred }: { id: string; starred: boolean }) => apiStarContact(id, starred),
    onSuccess: async (data, vars) => {
      queryClient.setQueryData(['contact', vars.id], data)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not update star.'),
  })

  const createLabelMutation = useMutation({
    mutationFn: (name: string) => apiCreateLabel(name),
    onSuccess: async () => {
      setNewLabelName('')
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not create label.'),
  })
  const updateLabelMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => apiUpdateLabel(id, { name }),
    onSuccess: async () => {
      setEditingLabel(null)
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not rename label.'),
  })
  const deleteLabelMutation = useMutation({
    mutationFn: (id: string) => apiDeleteLabel(id),
    onSuccess: async (_d, id) => {
      if (filter.kind === 'label' && filter.labelId === id) setFilter({ kind: 'all' })
      await queryClient.invalidateQueries({ queryKey: ['contacts'] })
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not delete label.'),
  })

  const logoutMutation = useMutation({
    mutationFn: apiLogout,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })

  async function downloadExport(format: 'google_csv' | 'vcard') {
    try {
      const blob = await apiExport(format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = format === 'google_csv' ? 'contacts-google.csv' : 'contacts.vcf'
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Export failed.')
    }
  }

  function closeSidebarOnMobile() {
    setSidebarOpen(false)
  }

  const filterTitle =
    filter.kind === 'starred'
      ? 'Starred'
      : filter.kind === 'label'
        ? labels.find((l) => l.id === filter.labelId)?.name ?? 'Label'
        : 'All contacts'

  return (
    <div className="ct-app">
      <aside className={`ct-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Contacts navigation">
        <div className="ct-brand">
          <img src="/favicon.svg" alt="" width={30} height={30} />
          <span>ContactsX</span>
          <button type="button" className="ct-icon-btn ct-sidebar-close" aria-label="Close menu" onClick={() => setSidebarOpen(false)}>
            <IconClose />
          </button>
        </div>
        <button type="button" className="ct-btn ct-btn-primary ct-new-btn" onClick={() => { setEditing({ contact: null }); closeSidebarOnMobile() }}>
          <IconPlus /> New contact
        </button>

        <nav className="ct-nav">
          <button
            type="button"
            className={`ct-nav-item ${filter.kind === 'all' ? 'is-active' : ''}`}
            onClick={() => { setFilter({ kind: 'all' }); closeSidebarOnMobile() }}
          >
            <IconUsers /> <span>All contacts</span> <span className="ct-count">{allCount}</span>
          </button>
          <button
            type="button"
            className={`ct-nav-item ${filter.kind === 'starred' ? 'is-active' : ''}`}
            onClick={() => { setFilter({ kind: 'starred' }); closeSidebarOnMobile() }}
          >
            <IconStar /> <span>Starred</span> <span className="ct-count">{starredCount}</span>
          </button>
        </nav>

        <div className="ct-side-section">
          <div className="ct-side-heading">
            <span>Labels</span>
          </div>
          <div className="ct-label-list">
            {labels.map((l) => {
              const active = filter.kind === 'label' && filter.labelId === l.id
              if (editingLabel?.id === l.id) {
                return (
                  <form
                    key={l.id}
                    className="ct-label-edit"
                    onSubmit={(e) => {
                      e.preventDefault()
                      const name = editingLabel.name.trim()
                      if (name) updateLabelMutation.mutate({ id: l.id, name })
                    }}
                  >
                    <input
                      className="ct-input ct-input-sm"
                      aria-label="Label name"
                      autoFocus
                      value={editingLabel.name}
                      onChange={(e) => setEditingLabel({ id: l.id, name: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Escape') setEditingLabel(null) }}
                    />
                    <button type="submit" className="ct-link-btn">Save</button>
                  </form>
                )
              }
              return (
                <div className={`ct-label-row ${active ? 'is-active' : ''}`} key={l.id}>
                  <button
                    type="button"
                    className="ct-nav-item ct-label-item"
                    onClick={() => { setFilter({ kind: 'label', labelId: l.id }); closeSidebarOnMobile() }}
                  >
                    <span className="ct-dot" style={{ background: l.color }} />
                    <span className="ct-label-name">{l.name}</span>
                    <span className="ct-count">{l.contactCount}</span>
                  </button>
                  <span className="ct-label-tools">
                    <button type="button" className="ct-icon-btn ct-icon-btn-xs" aria-label={`Rename ${l.name}`} onClick={() => setEditingLabel({ id: l.id, name: l.name })}>
                      <IconEdit width={13} height={13} />
                    </button>
                    <button
                      type="button"
                      className="ct-icon-btn ct-icon-btn-xs"
                      aria-label={`Delete ${l.name}`}
                      onClick={() => { if (window.confirm(`Delete label "${l.name}"? Contacts stay.`)) deleteLabelMutation.mutate(l.id) }}
                    >
                      <IconClose width={13} height={13} />
                    </button>
                  </span>
                </div>
              )
            })}
            {labels.length === 0 && <p className="ct-side-empty">No labels yet</p>}
          </div>
          <form
            className="ct-label-add"
            onSubmit={(e) => {
              e.preventDefault()
              const name = newLabelName.trim()
              if (name) createLabelMutation.mutate(name)
            }}
          >
            <input
              className="ct-input ct-input-sm"
              aria-label="New label name"
              placeholder="New label…"
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
            />
            <button type="submit" className="ct-icon-btn ct-icon-btn-sm" aria-label="Create label" disabled={!newLabelName.trim()}>
              <IconTag width={15} height={15} />
            </button>
          </form>
        </div>

        <div className="ct-side-section ct-side-tools">
          <button type="button" className="ct-nav-item" onClick={() => { setShowImport(true); closeSidebarOnMobile() }}>
            <IconUpload /> <span>Import</span>
          </button>
          <button type="button" className="ct-nav-item" onClick={() => downloadExport('google_csv')}>
            <IconDownload /> <span>Export CSV</span>
          </button>
          <button type="button" className="ct-nav-item" onClick={() => downloadExport('vcard')}>
            <IconDownload /> <span>Export vCard</span>
          </button>
          <button type="button" className="ct-nav-item" onClick={() => { setShowDuplicates(true); closeSidebarOnMobile() }}>
            <IconMerge /> <span>Merge duplicates</span>
          </button>
        </div>

        <div className="ct-sidebar-footer">
          <div className="ct-user">
            <span className="ct-user-dot" />
            <span className="ct-user-email" title={user.email}>{user.displayName || user.email}</span>
          </div>
          <div className="ct-user-actions">
            <button type="button" className="ct-icon-btn" aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}>
              {theme === 'dark' ? <IconSun /> : <IconMoon />}
            </button>
            <button type="button" className="ct-link-btn" onClick={() => logoutMutation.mutate()}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="ct-sidebar-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden />}

      <main className="ct-main">
        <header className="ct-topbar">
          <button type="button" className="ct-icon-btn ct-menu-btn" aria-label="Open menu" onClick={() => setSidebarOpen(true)}>
            <IconMenu />
          </button>
          <div className="ct-search">
            <IconSearch width={17} height={17} />
            <input
              type="search"
              aria-label="Search contacts"
              placeholder="Search name, email, phone or company"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button type="button" className="ct-icon-btn ct-icon-btn-xs" aria-label="Clear search" onClick={() => setQuery('')}>
                <IconClose width={14} height={14} />
              </button>
            )}
          </div>
          <button type="button" className="ct-btn ct-btn-primary ct-topbar-new" onClick={() => setEditing({ contact: null })}>
            <IconPlus /> New contact
          </button>
        </header>

        <div className="ct-heading">
          <div>
            <h1>{filterTitle}</h1>
            <p className="ct-muted">
              {listQuery.isPending ? 'Loading…' : `${listQuery.data?.total ?? 0} contact${(listQuery.data?.total ?? 0) === 1 ? '' : 's'}`}
              {debouncedQuery ? ` matching “${debouncedQuery}”` : ''}
            </p>
          </div>
          {(filter.kind !== 'all' || debouncedQuery) && (
            <button type="button" className="ct-btn ct-btn-sm" onClick={() => { setFilter({ kind: 'all' }); setQuery('') }}>
              Clear filters
            </button>
          )}
        </div>

        {actionError && (
          <div className="ct-notice ct-notice-danger ct-inline-notice" role="alert">
            {actionError}
            <button type="button" className="ct-icon-btn ct-icon-btn-xs" aria-label="Dismiss" onClick={() => setActionError(null)}>
              <IconClose width={13} height={13} />
            </button>
          </div>
        )}
        {listQuery.isError && (
          <div className="ct-notice ct-notice-danger ct-inline-notice" role="alert">
            {listQuery.error instanceof ApiError ? listQuery.error.message : 'Could not load contacts.'}
            <button type="button" className="ct-btn ct-btn-sm" onClick={() => listQuery.refetch()}>Retry</button>
          </div>
        )}

        <section className="ct-content">
          <div className="ct-list" aria-label="Contacts list">
            {listQuery.isPending && (
              <div className="ct-empty">
                <p className="ct-muted">Loading contacts…</p>
              </div>
            )}
            {!listQuery.isPending && contacts.length === 0 && (
              <div className="ct-empty">
                <div className="ct-avatar ct-avatar-xl">
                  <IconUsers width={26} height={26} />
                </div>
                <h2>{allCount === 0 ? 'No contacts yet' : 'No matches'}</h2>
                <p className="ct-muted">
                  {allCount === 0
                    ? 'Create your first contact, or import your Google Contacts CSV / vCard file.'
                    : 'Try another search or clear the filters.'}
                </p>
                {allCount === 0 && (
                  <div className="ct-empty-actions">
                    <button type="button" className="ct-btn ct-btn-primary" onClick={() => setEditing({ contact: null })}>
                      <IconPlus /> New contact
                    </button>
                    <button type="button" className="ct-btn" onClick={() => setShowImport(true)}>
                      <IconUpload /> Import contacts
                    </button>
                  </div>
                )}
              </div>
            )}
            {groups.map((group) => (
              <div className="ct-group" key={group.letter}>
                <div className="ct-letter" aria-hidden>{group.letter}</div>
                {group.contacts.map((c) => (
                  <div
                    key={c.id}
                    className={`ct-row ${selectedId === c.id ? 'is-selected' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(c.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(c.id)
                      }
                    }}
                  >
                    <span className="ct-avatar ct-avatar-md" style={{ background: c.hasPhoto ? undefined : avatarColor(c.displayName) }}>
                      {c.hasPhoto ? (
                        <img src={photoUrl(c.id, c.photoUpdatedAt)} alt="" loading="lazy" />
                      ) : (
                        <span>{initialsOf(c.displayName)}</span>
                      )}
                    </span>
                    <span className="ct-row-text">
                      <span className="ct-row-name">{c.displayName}</span>
                      <span className="ct-row-sub">{contactSubtitle(c)}</span>
                    </span>
                    {c.labels.length > 0 && (
                      <span className="ct-row-labels" aria-hidden>
                        {c.labels.slice(0, 3).map((l) => (
                          <span key={l.id} className="ct-dot" style={{ background: l.color }} title={l.name} />
                        ))}
                      </span>
                    )}
                    <button
                      type="button"
                      className={`ct-icon-btn ct-row-star ${c.starred ? 'is-starred' : ''}`}
                      aria-label={c.starred ? `Unstar ${c.displayName}` : `Star ${c.displayName}`}
                      aria-pressed={c.starred}
                      onClick={(e) => {
                        e.stopPropagation()
                        starMutation.mutate({ id: c.id, starred: !c.starred })
                      }}
                    >
                      <IconStar filled={c.starred} width={16} height={16} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {selectedId ? (
            <DetailPanel
              key={selectedId}
              contactId={selectedId}
              onEdit={(c) => setEditing({ contact: c })}
              onDeleted={() => setSelectedId(null)}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <aside className="ct-detail ct-detail-empty" aria-hidden>
              <div className="ct-detail-empty-art">
                <IconUsers width={28} height={28} />
              </div>
              <h2>Select a contact</h2>
              <p className="ct-muted">Pick someone from the list to see their details, or create a new contact.</p>
            </aside>
          )}
        </section>
      </main>

      {editing && (
        <ContactEditor
          contact={editing.contact}
          labels={labels}
          onClose={() => setEditing(null)}
          onSaved={(contact) => {
            setEditing(null)
            setSelectedId(contact.id)
            queryClient.setQueryData(['contact', contact.id], { contact })
          }}
          onDeleted={() => {
            setEditing(null)
            setSelectedId(null)
          }}
        />
      )}
      {showImport && <ImportDialog onClose={() => setShowImport(false)} />}
      {showDuplicates && (
        <DuplicatesDialog
          onClose={() => setShowDuplicates(false)}
          onMerged={(id) => {
            setSelectedId(id)
            setShowDuplicates(false)
          }}
        />
      )}
    </div>
  )
}
