import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { Contact, ContactSummary, Label, TrashedContactSummary } from '~/lib/api'
import {
  ApiError,
  apiBulkContacts,
  apiContact,
  apiContactEvents,
  apiContacts,
  apiCreateLabel,
  apiDeleteLabel,
  apiEmptyTrash,
  apiExport,
  apiLogout,
  apiPurgeContact,
  apiRestoreContact,
  apiStarContact,
  apiTrash,
  apiUpdateLabel,
  photoUrl,
} from '~/lib/api'
import { avatarColor, contactSubtitle, groupContacts, initialsOf } from '~/lib/format'
import { ContactEditor } from './ContactEditor'
import { DetailPanel } from './DetailPanel'
import { DuplicatesDialog } from './DuplicatesDialog'
import { ImportDialog } from './ImportDialog'
import { SettingsDialog } from './SettingsDialog'
import { IconClose, IconDownload, IconEdit, IconMenu, IconMerge, IconPlus, IconSearch, IconSettings, IconStar, IconTag, IconTrash, IconUndo, IconUpload, IconUsers } from './Icons'

type Filter =
  | { kind: 'all' }
  | { kind: 'starred' }
  | { kind: 'label'; labelId: string }
  | { kind: 'trash' }

export function AppShell({ user }: { user: { email: string; displayName: string; role: 'admin' | 'user' } }) {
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
  const [editingLabel, setEditingLabel] = useState<{
    id: string
    name: string
    color: string
    shared: boolean
  } | null>(null)
  const [sort, setSort] = useState<'name' | 'first' | 'last' | 'company'>('name')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkLabelId, setBulkLabelId] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [lastDeleted, setLastDeleted] = useState<{ id: string; displayName: string } | null>(null)

  useEffect(() => {
    try {
      const savedSort = window.localStorage.getItem('ct-sort')
      if (savedSort === 'name' || savedSort === 'first' || savedSort === 'last' || savedSort === 'company') {
        setSort(savedSort)
      }
    } catch {
      // ignore
    }
  }, [])
  useEffect(() => {
    try {
      window.localStorage.setItem('ct-sort', sort)
    } catch {
      // ignore
    }
  }, [sort])
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!lastDeleted) return
    const timer = window.setTimeout(() => setLastDeleted(null), 12000)
    return () => window.clearTimeout(timer)
  }, [lastDeleted])

  const isTrash = filter.kind === 'trash'
  const labelId = filter.kind === 'label' ? filter.labelId : undefined
  const starred = filter.kind === 'starred'
  const listQuery = useQuery({
    queryKey: ['contacts', filter.kind, debouncedQuery, labelId ?? '', starred ? '1' : '0', sort],
    queryFn: () => apiContacts({ q: debouncedQuery || undefined, labelId, starred, sort, details: true }),
    enabled: !isTrash,
  })
  const allQuery = useQuery({ queryKey: ['contacts-all'], queryFn: () => apiContacts({}) })
  const trashQuery = useQuery({ queryKey: ['trash'], queryFn: apiTrash, enabled: isTrash })

  const contacts: ContactSummary[] = isTrash ? [] : (listQuery.data?.contacts ?? [])
  useEffect(() => {
    setSelectedIds(new Set())
  }, [filter, debouncedQuery, sort])
  // The list response carries full records (?details=1): seed every detail query
  // so opening a contact paints from memory instead of waiting on a round-trip.
  const listDetails = listQuery.data?.details
  useEffect(() => {
    if (!listDetails?.length) return
    for (const contact of listDetails) {
      const existing = queryClient.getQueryData<{ contact: Contact }>(['contact', contact.id])
      if (!existing || existing.contact.updatedAt !== contact.updatedAt) {
        queryClient.setQueryData(['contact', contact.id], { contact })
      }
    }
  }, [listDetails, queryClient])
  const prefetchContact = (id: string, shared: boolean) => {
    void queryClient.prefetchQuery({
      queryKey: ['contact', id],
      queryFn: () => apiContact(id),
      staleTime: 60_000,
    })
    if (!shared) {
      void queryClient.prefetchQuery({
        queryKey: ['contact-events', id],
        queryFn: () => apiContactEvents(id),
        staleTime: 30_000,
      })
    }
  }
  const labels: Label[] = allQuery.data?.labels ?? listQuery.data?.labels ?? []
  const allCount = allQuery.data?.total ?? 0
  const trashCount = allQuery.data?.trashCount ?? 0
  const trashTotal = trashCount
  const starredCount = useMemo(
    () => (allQuery.data?.contacts ?? []).filter((c) => c.starred).length,
    [allQuery.data],
  )
  const groups = useMemo(() => groupContacts(contacts), [contacts])
  const trashContacts: TrashedContactSummary[] = useMemo(() => {
    const list = trashQuery.data?.contacts ?? []
    const q = debouncedQuery.toLowerCase()
    if (!q) return list
    return list.filter((c) =>
      [c.displayName, c.primaryEmail, c.primaryPhone, c.company].some((v) =>
        (v ?? '').toLowerCase().includes(q),
      ),
    )
  }, [trashQuery.data, debouncedQuery])

  async function refreshContacts() {
    await queryClient.invalidateQueries({ queryKey: ['contacts'] })
    await queryClient.invalidateQueries({ queryKey: ['trash'] })
    await queryClient.invalidateQueries({ queryKey: ['duplicates'] })
  }

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiRestoreContact(id),
    onSuccess: async (data) => {
      setLastDeleted(null)
      setFilter({ kind: 'all' })
      setSelectedId(data.contact.id)
      queryClient.setQueryData(['contact', data.contact.id], data)
      await refreshContacts()
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not restore contact.'),
  })
  const purgeMutation = useMutation({
    mutationFn: (id: string) => apiPurgeContact(id),
    onSuccess: async (_d, id) => {
      if (selectedId === id) setSelectedId(null)
      await refreshContacts()
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not delete contact permanently.'),
  })
  const emptyTrashMutation = useMutation({
    mutationFn: apiEmptyTrash,
    onSuccess: async () => {
      await refreshContacts()
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Could not empty trash.'),
  })

  async function undoDelete() {
    if (!lastDeleted) return
    const deleted = lastDeleted
    try {
      const data = await apiRestoreContact(deleted.id)
      setLastDeleted(null)
      setFilter({ kind: 'all' })
      setSelectedId(data.contact.id)
      queryClient.setQueryData(['contact', data.contact.id], data)
      await refreshContacts()
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not restore contact.')
    }
  }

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
    mutationFn: ({ id, name, color, shared }: { id: string; name: string; color: string; shared: boolean }) =>
      apiUpdateLabel(id, { name, color, shared }),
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

  const bulkMutation = useMutation({
    mutationFn: (input: {
      ids: string[]
      action: 'delete' | 'restore' | 'purge' | 'label_add' | 'label_remove'
      labelId?: string
    }) => apiBulkContacts(input),
    onSuccess: async () => {
      setSelectedIds(new Set())
      setActionError(null)
      await refreshContacts()
      await queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
    },
    onError: (err) => setActionError(err instanceof ApiError ? err.message : 'Bulk action failed.'),
  })

  const visibleIds = contacts.filter((c) => !c.sharedBy).map((c) => c.id)
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id))
  function toggleSelectAll() {
    setSelectedIds(allSelected ? new Set() : new Set(visibleIds))
  }
  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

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
        : filter.kind === 'trash'
          ? 'Trash'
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
          <button
            type="button"
            className={`ct-nav-item ${filter.kind === 'trash' ? 'is-active' : ''}`}
            onClick={() => { setFilter({ kind: 'trash' }); setSelectedId(null); setQuery(''); closeSidebarOnMobile() }}
          >
            <IconTrash /> <span>Trash</span> <span className="ct-count">{trashCount}</span>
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
                      if (name) {
                        updateLabelMutation.mutate({
                          id: l.id,
                          name,
                          color: editingLabel.color,
                          shared: editingLabel.shared,
                        })
                      }
                    }}
                  >
                    <input
                      className="ct-color-input"
                      type="color"
                      aria-label="Label color"
                      value={editingLabel.color}
                      onChange={(e) => setEditingLabel({ ...editingLabel, color: e.target.value })}
                    />
                    <input
                      className="ct-input ct-input-sm"
                      aria-label="Label name"
                      autoFocus
                      value={editingLabel.name}
                      onChange={(e) => setEditingLabel({ ...editingLabel, name: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Escape') setEditingLabel(null) }}
                    />
                    <label className="ct-share-check" title="Share contacts with this label with every user">
                      <input
                        type="checkbox"
                        checked={editingLabel.shared}
                        onChange={(e) => setEditingLabel({ ...editingLabel, shared: e.target.checked })}
                      />
                      Shared
                    </label>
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
                    {l.shared && <span className="ct-tag" title="Shared with all users">shared</span>}
                    <span className="ct-count">{l.contactCount}</span>
                  </button>
                  <span className="ct-label-tools">
                    <button type="button" className="ct-icon-btn ct-icon-btn-xs" aria-label={`Edit ${l.name}`} onClick={() => setEditingLabel({ id: l.id, name: l.name, color: l.color, shared: l.shared })}>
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
            <button type="button" className="ct-icon-btn" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
              <IconSettings />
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
              placeholder={isTrash ? 'Search trash' : 'Search name, email, phone or company'}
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
              {isTrash ? (
                trashQuery.isPending
                  ? 'Loading…'
                  : `${trashContacts.length} in trash · permanently deleted after 30 days`
              ) : (
                <>
                  {listQuery.isPending ? 'Loading…' : `${listQuery.data?.total ?? 0} contact${(listQuery.data?.total ?? 0) === 1 ? '' : 's'}`}
                  {debouncedQuery ? ` matching “${debouncedQuery}”` : ''}
                </>
              )}
            </p>
          </div>
          <div className="ct-heading-actions">
            {!isTrash && (
              <>
                <label className="ct-sort">
                  <span>Sort</span>
                  <select
                    className="ct-select ct-select-sm"
                    aria-label="Sort contacts"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as 'name' | 'first' | 'last' | 'company')}
                  >
                    <option value="name">Display name</option>
                    <option value="first">First name</option>
                    <option value="last">Last name</option>
                    <option value="company">Company</option>
                  </select>
                </label>
                {contacts.length > 0 && (
                  <label className="ct-select-all">
                    <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />
                    <span>Select all</span>
                  </label>
                )}
              </>
            )}
            {isTrash ? (
              trashContacts.length > 0 && (
                <button
                  type="button"
                  className="ct-btn ct-btn-sm ct-btn-danger"
                  disabled={emptyTrashMutation.isPending}
                  onClick={() => {
                    if (window.confirm(`Permanently delete all ${trashTotal} contact${trashTotal === 1 ? '' : 's'} in trash?`)) {
                      emptyTrashMutation.mutate()
                    }
                  }}
                >
                  {emptyTrashMutation.isPending ? 'Emptying…' : 'Empty trash'}
                </button>
              )
            ) : (
              (filter.kind !== 'all' || debouncedQuery) && (
                <button type="button" className="ct-btn ct-btn-sm" onClick={() => { setFilter({ kind: 'all' }); setQuery('') }}>
                  Clear filters
                </button>
              )
            )}
          </div>
        </div>

        {!isTrash && selectedIds.size > 0 && (
          <div className="ct-bulk-bar" role="region" aria-label="Bulk actions">
            <strong>{selectedIds.size} selected</strong>
            <select
              className="ct-select ct-select-sm"
              aria-label="Label for bulk action"
              value={bulkLabelId}
              onChange={(e) => setBulkLabelId(e.target.value)}
            >
              <option value="">Choose label…</option>
              {labels.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <button
              type="button"
              className="ct-btn ct-btn-sm"
              disabled={!bulkLabelId || bulkMutation.isPending}
              onClick={() => {
                if (!bulkLabelId) {
                  setActionError('Choose a label first.')
                  return
                }
                bulkMutation.mutate({ ids: [...selectedIds], action: 'label_add', labelId: bulkLabelId })
              }}
            >
              Add label
            </button>
            <button
              type="button"
              className="ct-btn ct-btn-sm"
              disabled={!bulkLabelId || bulkMutation.isPending}
              onClick={() => {
                if (!bulkLabelId) {
                  setActionError('Choose a label first.')
                  return
                }
                bulkMutation.mutate({ ids: [...selectedIds], action: 'label_remove', labelId: bulkLabelId })
              }}
            >
              Remove label
            </button>
            <button
              type="button"
              className="ct-btn ct-btn-sm ct-btn-danger"
              disabled={bulkMutation.isPending}
              onClick={() => {
                if (window.confirm(`Move ${selectedIds.size} contact${selectedIds.size === 1 ? '' : 's'} to trash?`)) {
                  bulkMutation.mutate({ ids: [...selectedIds], action: 'delete' })
                }
              }}
            >
              Move to trash
            </button>
            <button type="button" className="ct-link-btn" onClick={() => setSelectedIds(new Set())}>
              Clear
            </button>
          </div>
        )}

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
          {isTrash ? (
            <div className="ct-list" aria-label="Trash">
              {trashQuery.isPending && (
                <div className="ct-empty">
                  <p className="ct-muted">Loading trash…</p>
                </div>
              )}
              {trashQuery.isError && (
                <div className="ct-notice ct-notice-danger ct-inline-notice" role="alert">
                  {trashQuery.error instanceof ApiError ? trashQuery.error.message : 'Could not load trash.'}
                  <button type="button" className="ct-btn ct-btn-sm" onClick={() => trashQuery.refetch()}>
                    Retry
                  </button>
                </div>
              )}
              {!trashQuery.isPending && trashContacts.length === 0 && (
                <div className="ct-empty">
                  <div className="ct-avatar ct-avatar-xl">
                    <IconTrash width={26} height={26} />
                  </div>
                  <h2>Trash is empty</h2>
                  <p className="ct-muted">
                    Deleted contacts stay here for 30 days before they are permanently removed.
                  </p>
                </div>
              )}
              {trashContacts.map((t) => (
                <div className="ct-row ct-trash-row" key={t.id}>
                  <span
                    className="ct-avatar ct-avatar-md"
                    style={{ background: t.hasPhoto ? undefined : avatarColor(t.displayName) }}
                  >
                    {t.hasPhoto ? (
                      <img src={photoUrl(t.id, t.photoUpdatedAt)} alt="" loading="lazy" />
                    ) : (
                      <span>{initialsOf(t.displayName)}</span>
                    )}
                  </span>
                  <span className="ct-row-text">
                    <span className="ct-row-name">{t.displayName}</span>
                    <span className="ct-row-sub">
                      {contactSubtitle(t)} · deleted {new Date(t.deletedAt).toLocaleDateString()}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="ct-btn ct-btn-sm"
                    disabled={restoreMutation.isPending}
                    onClick={() => restoreMutation.mutate(t.id)}
                  >
                    <IconUndo width={14} height={14} /> Restore
                  </button>
                  <button
                    type="button"
                    className="ct-icon-btn ct-danger-icon"
                    aria-label={`Delete ${t.displayName} forever`}
                    disabled={purgeMutation.isPending}
                    onClick={() => {
                      if (window.confirm(`Permanently delete ${t.displayName}? This cannot be undone.`)) {
                        purgeMutation.mutate(t.id)
                      }
                    }}
                  >
                    <IconTrash width={16} height={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <>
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
                    className={`ct-row ${selectedId === c.id ? 'is-selected' : ''} ${selectedIds.has(c.id) ? 'is-checked' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedId(c.id)}
                    onPointerEnter={() => prefetchContact(c.id, Boolean(c.sharedBy))}
                    onTouchStart={() => prefetchContact(c.id, Boolean(c.sharedBy))}
                    onFocus={() => prefetchContact(c.id, Boolean(c.sharedBy))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedId(c.id)
                      }
                    }}
                  >
                    {!c.sharedBy && (
                      <input
                        type="checkbox"
                        className="ct-row-check"
                        aria-label={`Select ${c.displayName}`}
                        checked={selectedIds.has(c.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleSelect(c.id)}
                      />
                    )}
                    <span className="ct-avatar ct-avatar-md" style={{ background: c.hasPhoto ? undefined : avatarColor(c.displayName) }}>
                      {c.hasPhoto ? (
                        <img src={photoUrl(c.id, c.photoUpdatedAt)} alt="" loading="lazy" />
                      ) : (
                        <span>{initialsOf(c.displayName)}</span>
                      )}
                    </span>
                    <span className="ct-row-text">
                      <span className="ct-row-name">
                        {c.displayName}
                        {c.sharedBy && <span className="ct-tag"> shared</span>}
                      </span>
                      <span className="ct-row-sub">{contactSubtitle(c)}</span>
                    </span>
                    {c.labels.length > 0 && (
                      <span className="ct-row-labels" aria-hidden>
                        {c.labels.slice(0, 3).map((l) => (
                          <span key={l.id} className="ct-dot" style={{ background: l.color }} title={l.name} />
                        ))}
                      </span>
                    )}
                    {!c.sharedBy && (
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
                    )}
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
              onDeleted={(c) => {
                setSelectedId(null)
                setLastDeleted({ id: c.id, displayName: c.displayName })
                void queryClient.invalidateQueries({ queryKey: ['trash'] })
                void queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
              }}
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
            </>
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
          onDeleted={(c) => {
            setEditing(null)
            setSelectedId(null)
            if (c) setLastDeleted({ id: c.id, displayName: c.displayName })
            void queryClient.invalidateQueries({ queryKey: ['trash'] })
            void queryClient.invalidateQueries({ queryKey: ['contacts-all'] })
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
      {settingsOpen && <SettingsDialog email={user.email} role={user.role} onClose={() => setSettingsOpen(false)} />}
      {lastDeleted && (
        <div className="ct-toast" role="status">
          <span>“{lastDeleted.displayName}” moved to trash</span>
          <button type="button" className="ct-link-btn ct-toast-action" onClick={() => void undoDelete()}>
            <IconUndo width={14} height={14} /> Undo
          </button>
          <button
            type="button"
            className="ct-icon-btn ct-icon-btn-xs"
            aria-label="Dismiss"
            onClick={() => setLastDeleted(null)}
          >
            <IconClose width={13} height={13} />
          </button>
        </div>
      )}
    </div>
  )
}
