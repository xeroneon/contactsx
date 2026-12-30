package dev.xeroneon.contactsx.ui

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.xeroneon.contactsx.ContactsXApplication
import dev.xeroneon.contactsx.data.ApiJson
import dev.xeroneon.contactsx.data.AddressDto
import dev.xeroneon.contactsx.data.ApiResult
import dev.xeroneon.contactsx.data.ContactData
import dev.xeroneon.contactsx.data.ContactDto
import dev.xeroneon.contactsx.data.ContactEventDto
import dev.xeroneon.contactsx.data.DateDto
import dev.xeroneon.contactsx.data.EmailDto
import dev.xeroneon.contactsx.data.PendingOp
import dev.xeroneon.contactsx.data.PhoneDto
import dev.xeroneon.contactsx.data.RelationDto
import dev.xeroneon.contactsx.data.UrlDto
import dev.xeroneon.contactsx.data.ContactInput
import dev.xeroneon.contactsx.data.ContactSummaryDto
import dev.xeroneon.contactsx.data.ContactsListData
import dev.xeroneon.contactsx.data.DuplicateGroupDto
import dev.xeroneon.contactsx.data.ImportData
import dev.xeroneon.contactsx.data.LabelDto
import dev.xeroneon.contactsx.data.MeData
import dev.xeroneon.contactsx.data.PhotoCache
import dev.xeroneon.contactsx.data.SessionListItemDto
import dev.xeroneon.contactsx.data.TrashItemDto
import dev.xeroneon.contactsx.data.UserDto
import dev.xeroneon.contactsx.domain.ContactRules
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

sealed interface BootState {
    data object Checking : BootState
    data object SignedOut : BootState
    data object Ready : BootState
}

sealed interface ContactFilter {
    data object All : ContactFilter
    data object Starred : ContactFilter
    data class Label(val labelId: String) : ContactFilter
}

data class EditorTarget(val contact: ContactDto?, val prefill: ContactDto? = null)

data class PhotoChange(
    val bytes: ByteArray? = null,
    val mime: String = "image/jpeg",
    val remove: Boolean = false,
)

/** App state holder: session, contacts list/detail, filters and API mutations. */
class ContactsXController(private val app: ContactsXApplication) {
    private val api = app.api
    private val prefs = app.prefs
    private val tokens = app.tokens
    private val cache = app.cache
    private val queue = app.queue
    private val detailsStore = app.details
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val pendingOps = mutableListOf<PendingOp>()
    private val cachedDetails = LinkedHashMap<String, ContactDto>()
    private val cachedEvents = LinkedHashMap<String, List<ContactEventDto>>()
    private var detailRequestId = 0L
    private var flushing = false

    var bootState by mutableStateOf<BootState>(BootState.Checking)
        private set
    var origin by mutableStateOf(prefs.origin() ?: DEFAULT_ORIGIN)
        private set
    var email by mutableStateOf(prefs.email() ?: "")
        private set
    var user by mutableStateOf<UserDto?>(null)
        private set
    private var token: String? = null

    var contacts by mutableStateOf<List<ContactSummaryDto>>(emptyList())
        private set
    var labels by mutableStateOf<List<LabelDto>>(emptyList())
        private set
    var total by mutableStateOf(0)
        private set
    var filter by mutableStateOf<ContactFilter>(ContactFilter.All)
        private set
    var query by mutableStateOf("")
        private set
    var loading by mutableStateOf(false)
        private set
    var offline by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var detail by mutableStateOf<ContactDto?>(null)
        private set
    var detailLoading by mutableStateOf(false)
        private set
    var editor by mutableStateOf<EditorTarget?>(null)
        private set
    var settingsOpen by mutableStateOf(false)
        private set
    var themeMode by mutableStateOf(prefs.themeMode())
    var dynamicAccent by mutableStateOf(prefs.dynamicAccent())
        private set
    var loginBusy by mutableStateOf(false)
        private set
    var loginError by mutableStateOf<String?>(null)
        private set
    var notice by mutableStateOf<String?>(null)
        private set
    var trashOpen by mutableStateOf(false)
        private set
    var trash by mutableStateOf<List<TrashItemDto>>(emptyList())
        private set
    var trashLoading by mutableStateOf(false)
        private set
    var feedUrl by mutableStateOf<String?>(null)
        private set
    var sessions by mutableStateOf<List<SessionListItemDto>>(emptyList())
        private set
    var sessionsLoading by mutableStateOf(false)
        private set
    var mergeOpen by mutableStateOf(false)
        private set
    var duplicates by mutableStateOf<List<DuplicateGroupDto>>(emptyList())
        private set
    var duplicatesLoading by mutableStateOf(false)
        private set
    var mergeBusy by mutableStateOf(false)
        private set
    var mergeError by mutableStateOf<String?>(null)
        private set
    var selectedIds by mutableStateOf<Set<String>>(emptySet())
        private set
    var bulkBusy by mutableStateOf(false)
        private set
    var pendingCount by mutableStateOf(0)
        private set

    val currentToken: String?
        get() = token

    fun boot() {
        val saved = tokens.readToken()
        if (saved.isNullOrBlank()) {
            bootState = BootState.SignedOut
            return
        }
        token = saved
        origin = prefs.origin() ?: DEFAULT_ORIGIN
        loadPendingQueue()
        loadDetailCache()
        val cached = prefs.sessionJson()?.let {
            runCatching { ApiJson.decodeFromString(MeData.serializer(), it) }.getOrNull()
        }
        if (cached != null) {
            user = cached.user
            bootState = BootState.Ready
            showCached()
            scope.launch { refreshSessionAndContacts() }
        } else {
            scope.launch {
                when (val res = api.me(origin, saved)) {
                    is ApiResult.Ok -> {
                        user = res.value.user
                        prefs.saveSessionJson(ApiJson.encodeToString(MeData.serializer(), res.value))
                        bootState = BootState.Ready
                        loadContactsAsync()
                    }
                    is ApiResult.Err -> {
                        if (res.status == 401) signOutLocal() else {
                            loginError = res.message
                            bootState = BootState.SignedOut
                        }
                    }
                }
            }
        }
    }

    private fun showCached() {
        val cached = cache.load()
        if (cached != null) {
            contacts = cached.contacts
            labels = cached.labels
            total = cached.total
            offline = true
        }
    }

    private suspend fun refreshSessionAndContacts() {
        val t = token ?: return
        when (val res = api.me(origin, t)) {
            is ApiResult.Ok -> {
                user = res.value.user
                prefs.saveSessionJson(ApiJson.encodeToString(MeData.serializer(), res.value))
            }
            is ApiResult.Err -> {
                if (res.status == 401) {
                    signOutLocal()
                    return
                }
            }
        }
        loadContactsAsync()
    }

    fun updateOriginInput(value: String) {
        origin = value
    }

    fun updateEmailInput(value: String) {
        email = value
    }

    fun signIn(rawOrigin: String, emailInput: String, password: String) {
        if (loginBusy) return
        loginBusy = true
        loginError = null
        scope.launch {
            val normalized = ContactRules.normalizeOrigin(rawOrigin)
            if (normalized == null) {
                loginError = "Enter a valid server URL (for example https://contacts.example.com)."
                loginBusy = false
                return@launch
            }
            val cleanEmail = emailInput.trim()
            if (cleanEmail.isEmpty() || password.isEmpty()) {
                loginError = "Enter your email and password."
                loginBusy = false
                return@launch
            }
            when (val health = api.health(normalized)) {
                is ApiResult.Err -> {
                    loginError = if (health.network) "Can't reach that server. Check the URL and connection." else health.message
                    loginBusy = false
                    return@launch
                }
                is ApiResult.Ok -> {
                    if (health.value.name != "contactsx") {
                        loginError = "That server is not ContactsX."
                        loginBusy = false
                        return@launch
                    }
                }
            }
            when (val res = api.login(normalized, cleanEmail, password, android.os.Build.MODEL ?: "Android device")) {
                is ApiResult.Ok -> {
                    val newToken = res.value.token
                    if (newToken.isNullOrBlank()) {
                        loginError = "The server did not return a device token."
                        loginBusy = false
                        return@launch
                    }
                    token = newToken
                    tokens.saveToken(newToken)
                    origin = normalized
                    email = cleanEmail
                    prefs.saveOrigin(normalized)
                    prefs.saveEmail(cleanEmail)
                    user = res.value.user
                    prefs.saveSessionJson(
                        ApiJson.encodeToString(
                            MeData.serializer(),
                            MeData(res.value.user, res.value.session),
                        ),
                    )
                    loginBusy = false
                    loginError = null
                    bootState = BootState.Ready
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    loginError = res.message
                    loginBusy = false
                }
            }
        }
    }

    fun signOut() {
        val t = token
        if (t != null) scope.launch { api.logout(origin, t) }
        signOutLocal()
    }

    private fun signOutLocal() {
        token = null
        tokens.clear()
        prefs.clearSessionJson()
        cache.clear()
        PhotoCache.clear()
        cachedDetails.clear()
        cachedEvents.clear()
        detailRequestId++
        detailsStore.clear()
        user = null
        contacts = emptyList()
        labels = emptyList()
        total = 0
        filter = ContactFilter.All
        query = ""
        detail = null
        editor = null
        settingsOpen = false
        trashOpen = false
        trash = emptyList()
        feedUrl = null
        sessions = emptyList()
        mergeOpen = false
        duplicates = emptyList()
        mergeError = null
        selectedIds = emptySet()
        pendingOps.clear()
        pendingCount = 0
        queue.clear()
        notice = null
        error = null
        offline = false
        bootState = BootState.SignedOut
    }

    private fun hasNetwork(): Boolean {
        val cm = app.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }

    private fun loadDetailCache() {
        cachedDetails.clear()
        detailsStore.load().forEach { cachedDetails[it.id] = it }
    }

    private fun persistDetails() {
        detailsStore.save(cachedDetails.values.toList())
    }

    private fun cacheDetail(contact: ContactDto) {
        cachedDetails.remove(contact.id)
        cachedDetails[contact.id] = contact
        while (cachedDetails.size > 500) {
            cachedDetails.remove(cachedDetails.keys.first())
        }
        persistDetails()
    }

    /** Seed every detail carried by the list response; persists once for the whole batch. */
    private fun cacheDetails(contacts: List<ContactDto>) {
        if (contacts.isEmpty()) return
        for (contact in contacts) {
            cachedDetails.remove(contact.id)
            cachedDetails[contact.id] = contact
        }
        while (cachedDetails.size > 500) {
            cachedDetails.remove(cachedDetails.keys.first())
        }
        persistDetails()
    }

    fun cachedContactEvents(id: String): List<ContactEventDto>? = cachedEvents[id]

    fun cacheContactEvents(id: String, events: List<ContactEventDto>) {
        cachedEvents.remove(id)
        cachedEvents[id] = events
        while (cachedEvents.size > 100) {
            cachedEvents.remove(cachedEvents.keys.first())
        }
    }

    private fun removeCachedDetail(id: String) {
        cachedEvents.remove(id)
        if (cachedDetails.remove(id) != null) persistDetails()
    }

    private fun clearDetailCache() {
        cachedDetails.clear()
        detailsStore.clear()
    }

    suspend fun loadContactsAsync() {
        val t = token ?: return
        loading = true
        val labelId = (filter as? ContactFilter.Label)?.labelId
        val starred = filter is ContactFilter.Starred
        var reloadAfterFlush = false
        when (val res = api.listContacts(origin, t, query.trim().ifEmpty { null }, labelId, starred)) {
            is ApiResult.Ok -> {
                contacts = res.value.contacts
                labels = res.value.labels
                total = res.value.total
                offline = false
                error = null
                if (res.value.details.isNotEmpty()) cacheDetails(res.value.details)
                cache.save(res.value)
                if (pendingOps.isNotEmpty() && !flushing) {
                    val changed = flushPendingQueue(t)
                    reloadAfterFlush = changed && pendingOps.isEmpty()
                }
            }
            is ApiResult.Err -> {
                if (res.status == 401) {
                    signOutLocal()
                } else if (res.network) {
                    val cached = cache.load()
                    if (cached != null) {
                        contacts = cached.contacts
                        labels = cached.labels
                        total = cached.total
                        offline = true
                        error = null
                    } else {
                        error = res.message
                    }
                } else {
                    error = res.message
                }
            }
        }
        loading = false
        if (reloadAfterFlush) loadContactsAsync()
    }

    fun refresh() {
        scope.launch {
            val t = token
            if (t != null && pendingOps.isNotEmpty()) flushPendingQueue(t)
            loadContactsAsync()
        }
    }

    fun updateQuery(value: String) {
        query = value
        scope.launch {
            delay(280)
            loadContactsAsync()
        }
    }

    fun applyFilter(value: ContactFilter) {
        filter = value
        scope.launch { loadContactsAsync() }
    }

    fun openContact(id: String) {
        val t = token ?: return
        detailRequestId++
        val requestId = detailRequestId
        val cached = cachedDetails[id]
        if (!hasNetwork()) {
            if (cached != null) {
                detail = cached
                error = null
                detailLoading = false
            } else {
                error = "This contact isn't cached for offline viewing yet. Connect once and open it to cache it."
                detailLoading = false
            }
            return
        }
        // Paint the cached record immediately, then refresh silently in the background.
        if (cached != null) {
            detail = cached
            error = null
            detailLoading = false
        } else {
            detail = null
            detailLoading = true
        }
        scope.launch {
            when (val res = api.getContact(origin, t, id)) {
                is ApiResult.Ok -> {
                    if (requestId != detailRequestId) return@launch
                    detail = res.value.contact
                    error = null
                    cacheDetail(res.value.contact)
                }
                is ApiResult.Err -> {
                    if (requestId != detailRequestId) return@launch
                    if (res.status == 401) {
                        signOutLocal()
                        return@launch
                    } else if (res.network && cached != null) {
                        detail = cached
                        error = null
                    } else {
                        error = res.message
                    }
                }
            }
            if (requestId == detailRequestId) detailLoading = false
        }
    }

    fun closeDetail() {
        detailRequestId++
        detail = null
        detailLoading = false
    }

    fun startCreate() {
        editor = EditorTarget(null)
    }

    fun startEdit(contact: ContactDto) {
        editor = EditorTarget(contact)
    }

    /** Share sheet / process-text handoff: prefill a new-contact editor. */
    fun openSharedContact(text: String, mimeType: String?) {
        val parsed = ContactRules.parseSharedContact(text, mimeType)
        if (parsed == null) {
            error = "Could not read the shared text."
            return
        }
        error = null
        detail = null
        trashOpen = false
        mergeOpen = false
        settingsOpen = false
        editor = EditorTarget(null, parsed)
    }

    fun closeEditor() {
        editor = null
    }

    suspend fun saveContact(
        input: ContactInput,
        existing: ContactDto?,
        photo: PhotoChange? = null,
    ): String? {
        val t = token ?: return "Not signed in."
        if (!hasNetwork()) {
            if (photo != null) return "Photo uploads need a connection. Save the rest of the contact first."
            queueSaveOffline(input, existing)
            return null
        }
        val res = if (existing == null) api.createContact(origin, t, input) else api.updateContact(origin, t, existing.id, input)
        return when (res) {
            is ApiResult.Ok -> {
                var saved = res.value.contact
                var photoError: String? = null
                if (photo?.remove == true && existing != null) {
                    when (val r = api.deletePhoto(origin, t, saved.id)) {
                        is ApiResult.Ok -> {}
                        is ApiResult.Err -> photoError = r.message
                    }
                } else if (photo?.bytes != null) {
                    when (val r = api.uploadPhoto(origin, t, saved.id, photo.bytes, photo.mime)) {
                        is ApiResult.Ok -> {}
                        is ApiResult.Err -> photoError = r.message
                    }
                }
                if (photoError == null && photo != null && (photo.remove || photo.bytes != null)) {
                    when (val fresh = api.getContact(origin, t, saved.id)) {
                        is ApiResult.Ok -> saved = fresh.value.contact
                        is ApiResult.Err -> {}
                    }
                }
                cacheDetail(saved)
                editor = null
                detailRequestId++
                detail = saved
                scope.launch { loadContactsAsync() }
                if (photoError != null) {
                    error = "Contact saved, but photo failed: $photoError"
                }
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) {
                    signOutLocal()
                    null
                } else if (res.network && photo == null) {
                    queueSaveOffline(input, existing)
                    null
                } else {
                    res.message
                }
            }
        }
    }

    fun openTrash() {
        trashOpen = true
        loadTrash()
    }

    fun closeTrash() {
        trashOpen = false
    }

    private fun loadTrash() {
        val t = token ?: return
        scope.launch {
            trashLoading = true
            when (val res = api.listTrash(origin, t)) {
                is ApiResult.Ok -> trash = res.value.contacts
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
            trashLoading = false
        }
    }

    fun restoreTrashItem(id: String) {
        val t = token ?: return
        scope.launch {
            when (val res = api.restoreContact(origin, t, id)) {
                is ApiResult.Ok -> {
                    trashOpen = false
                    filter = ContactFilter.All
                    query = ""
                    detail = res.value.contact
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    fun purgeTrashItem(id: String) {
        val t = token ?: return
        scope.launch {
            when (val res = api.purgeContact(origin, t, id)) {
                is ApiResult.Ok -> {
                    trash = trash.filter { it.id != id }
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    fun emptyTrash() {
        val t = token ?: return
        scope.launch {
            when (val res = api.emptyTrash(origin, t)) {
                is ApiResult.Ok -> {
                    trash = emptyList()
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    suspend fun addLabel(name: String): String? {
        val t = token ?: return "Not signed in."
        val clean = name.trim()
        if (clean.isEmpty()) return "Enter a label name."
        return when (val res = api.createLabel(origin, t, clean)) {
            is ApiResult.Ok -> {
                labels = labels + res.value.label
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) signOutLocal()
                res.message
            }
        }
    }

    suspend fun updateLabel(id: String, name: String, color: String): String? {
        val t = token ?: return "Not signed in."
        val clean = name.trim()
        if (clean.isEmpty()) return "Enter a label name."
        return when (val res = api.updateLabel(origin, t, id, clean, color)) {
            is ApiResult.Ok -> {
                labels = labels.map { if (it.id == id) res.value.label else it }
                contacts = contacts.map { c ->
                    c.copy(labels = c.labels.map { if (it.id == id) res.value.label else it })
                }
                detail = detail?.let { c ->
                    c.copy(labels = c.labels.map { if (it.id == id) res.value.label else it })
                }
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) signOutLocal()
                res.message
            }
        }
    }

    fun refreshSessions() {
        val t = token ?: return
        scope.launch {
            sessionsLoading = true
            when (val res = api.sessions(origin, t)) {
                is ApiResult.Ok -> sessions = res.value.sessions
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
            sessionsLoading = false
        }
    }

    fun revokeSession(id: String) {
        val t = token ?: return
        scope.launch {
            when (val res = api.revokeSession(origin, t, id)) {
                is ApiResult.Ok -> sessions = sessions.filter { it.id != id }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    fun revokeOtherSessions() {
        val t = token ?: return
        scope.launch {
            when (val res = api.revokeOtherSessions(origin, t)) {
                is ApiResult.Ok -> {
                    notice = "Signed out ${res.value.revoked} other session(s)."
                    refreshSessions()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    suspend fun changePassword(currentPassword: String, newPassword: String): String? {
        val t = token ?: return "Not signed in."
        if (currentPassword.isEmpty()) return "Enter your current password."
        if (newPassword.length < 8) return "New password must be at least 8 characters."
        return when (val res = api.changePassword(origin, t, currentPassword, newPassword)) {
            is ApiResult.Ok -> {
                notice = "Password changed. Other devices were signed out."
                refreshSessions()
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) signOutLocal()
                res.message
            }
        }
    }

    fun openMerge() {
        mergeOpen = true
        mergeError = null
        loadDuplicates()
    }

    fun closeMerge() {
        mergeOpen = false
        mergeError = null
    }

    suspend fun importContacts(format: String, data: String): ApiResult<ImportData> {
        val t = token ?: return ApiResult.Err("Not signed in.")
        val res = api.importContacts(origin, t, format, data)
        if (res is ApiResult.Ok) {
            refresh()
        }
        return res
    }

    fun loadDuplicates() {
        val t = token ?: return
        scope.launch {
            duplicatesLoading = true
            mergeError = null
            when (val res = api.duplicates(origin, t)) {
                is ApiResult.Ok -> duplicates = res.value.groups
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else mergeError = res.message
                }
            }
            duplicatesLoading = false
        }
    }

    fun mergeDuplicates(primaryId: String, mergeIds: List<String>) {
        if (mergeBusy) return
        val t = token ?: return
        scope.launch {
            mergeBusy = true
            mergeError = null
            when (val res = api.mergeContacts(origin, t, primaryId, mergeIds)) {
                is ApiResult.Ok -> {
                    mergeOpen = false
                    settingsOpen = false
                    detail = res.value.contact
                    notice = "Merged into ${res.value.contact.displayName}"
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else mergeError = res.message
                }
            }
            mergeBusy = false
        }
    }

    suspend fun removeLabel(id: String): String? {
        val t = token ?: return "Not signed in."
        return when (val res = api.deleteLabel(origin, t, id)) {
            is ApiResult.Ok -> {
                labels = labels.filter { it.id != id }
                contacts = contacts.map { c -> c.copy(labels = c.labels.filter { it.id != id }) }
                detail = detail?.let { c -> c.copy(labels = c.labels.filter { it.id != id }) }
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) signOutLocal()
                res.message
            }
        }
    }

    fun loadCalendarFeed() {
        val t = token ?: return
        scope.launch {
            when (val res = api.calendarFeed(origin, t)) {
                is ApiResult.Ok -> feedUrl = res.value.url
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
        }
    }

    suspend fun deleteContact(id: String): String? {
        val t = token ?: return "Not signed in."
        if (!hasNetwork()) {
            queueDeleteOffline(id)
            return null
        }
        return when (val res = api.deleteContact(origin, t, id)) {
            is ApiResult.Ok -> {
                removeCachedDetail(id)
                editor = null
                detail = null
                scope.launch { loadContactsAsync() }
                null
            }
            is ApiResult.Err -> {
                if (res.status == 401) {
                    signOutLocal()
                    null
                } else if (res.network) {
                    queueDeleteOffline(id)
                    null
                } else {
                    res.message
                }
            }
        }
    }

    private fun queueDeleteOffline(id: String) {
        enqueue(PendingOp("op_${System.currentTimeMillis()}", "delete", contactId = id))
        contacts = contacts.filter { it.id != id }
        total = (total - 1).coerceAtLeast(0)
        if (detail?.id == id) detail = null
        editor = null
        removeCachedDetail(id)
        saveCache()
        notice = "Deleted offline — will sync when online."
    }

    fun toggleStarSummary(summary: ContactSummaryDto) {
        scope.launch { setStar(summary.id, !summary.starred) }
    }

    fun toggleStarContact(contact: ContactDto) {
        scope.launch { setStar(contact.id, !contact.starred) }
    }

    private suspend fun setStar(id: String, starred: Boolean) {
        val t = token ?: return
        if (!hasNetwork()) {
            queueStarOffline(id, starred)
            return
        }
        when (val res = api.starContact(origin, t, id, starred)) {
            is ApiResult.Ok -> {
                val updated = res.value.contact
                if (detail?.id == id) {
                    detail = updated
                    cacheDetail(updated)
                }
                contacts = contacts.map { if (it.id == id) it.copy(starred = updated.starred) else it }
                if (filter is ContactFilter.Starred && !updated.starred) {
                    contacts = contacts.filter { it.id != id }
                    total = (total - 1).coerceAtLeast(0)
                }
            }
            is ApiResult.Err -> {
                if (res.status == 401) {
                    signOutLocal()
                } else if (res.network) {
                    queueStarOffline(id, starred)
                } else {
                    error = res.message
                }
            }
        }
    }

    private fun queueStarOffline(id: String, starred: Boolean) {
        enqueue(PendingOp("op_${System.currentTimeMillis()}", "star", contactId = id, starred = starred))
        if (detail?.id == id) {
            detail?.let { d ->
                detail = d.copy(starred = starred)
                cacheDetail(d.copy(starred = starred))
            }
        }
        contacts = contacts.map { if (it.id == id) it.copy(starred = starred) else it }
        saveCache()
        notice = "Star change saved offline — will sync."
    }

    // ── Bulk selection/actions ──────────────────────────────────────────────
    fun toggleSelected(id: String) {
        selectedIds = if (id in selectedIds) selectedIds - id else selectedIds + id
    }

    fun clearSelection() {
        selectedIds = emptySet()
    }

    fun selectAllVisible() {
        val all = contacts.filter { it.sharedBy == null }.map { it.id }.toSet()
        selectedIds = all
    }

    fun bulkDelete() {
        if (bulkBusy || selectedIds.isEmpty()) return
        val t = token ?: return
        val ids = selectedIds.toList()
        scope.launch {
            bulkBusy = true
            when (val res = api.bulkContacts(origin, t, ids, "delete")) {
                is ApiResult.Ok -> {
                    selectedIds = emptySet()
                    notice = "Moved ${res.value.affected} contact(s) to trash."
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
            bulkBusy = false
        }
    }

    fun bulkLabel(labelId: String, add: Boolean) {
        if (bulkBusy || selectedIds.isEmpty()) return
        val t = token ?: return
        val ids = selectedIds.toList()
        scope.launch {
            bulkBusy = true
            when (
                val res = api.bulkContacts(
                    origin,
                    t,
                    ids,
                    if (add) "label_add" else "label_remove",
                    labelId,
                )
            ) {
                is ApiResult.Ok -> {
                    selectedIds = emptySet()
                    notice = if (add) "Added label to ${res.value.affected} contact(s)." else "Removed label from ${res.value.affected} contact(s)."
                    loadContactsAsync()
                }
                is ApiResult.Err -> {
                    if (res.status == 401) signOutLocal() else error = res.message
                }
            }
            bulkBusy = false
        }
    }

    // ── Offline queue for edits ─────────────────────────────────────────────
    private fun loadPendingQueue() {
        pendingOps.clear()
        pendingOps.addAll(queue.load())
        pendingCount = pendingOps.size
    }

    private fun persistQueue() {
        queue.save(pendingOps.toList())
        pendingCount = pendingOps.size
    }

    private fun enqueue(op: PendingOp) {
        pendingOps.add(op)
        persistQueue()
    }

    private fun saveCache() {
        cache.save(
            ContactsListData(contacts = contacts, total = total, labels = labels),
        )
    }

    private fun summaryFromInput(id: String, input: ContactInput): ContactSummaryDto {
        val primaryEmail = input.emails.firstOrNull { it.primary }?.value ?: input.emails.firstOrNull()?.value ?: ""
        val primaryPhone = input.phones.firstOrNull { it.primary }?.value ?: input.phones.firstOrNull()?.value ?: ""
        val name = input.displayName.trim().ifBlank {
            listOf(input.givenName, input.familyName).filter { it.isNotBlank() }.joinToString(" ")
                .ifBlank { input.company.ifBlank { primaryEmail.ifBlank { primaryPhone.ifBlank { "Unnamed contact" } } } }
        }
        return ContactSummaryDto(
            id = id,
            displayName = name,
            givenName = input.givenName,
            familyName = input.familyName,
            company = input.company,
            primaryEmail = primaryEmail,
            primaryPhone = primaryPhone,
            starred = input.starred,
            labels = input.labelIds.mapNotNull { lid -> labels.firstOrNull { it.id == lid } },
        )
    }

    private fun contactFromInput(id: String, input: ContactInput): ContactDto {
        val summary = summaryFromInput(id, input)
        return ContactDto(
            id = id,
            displayName = summary.displayName,
            prefix = input.prefix,
            givenName = input.givenName,
            middleName = input.middleName,
            familyName = input.familyName,
            suffix = input.suffix,
            nickname = input.nickname,
            company = input.company,
            jobTitle = input.jobTitle,
            department = input.department,
            notes = input.notes,
            birthday = input.birthday,
            anniversary = input.anniversary,
            gender = input.gender,
            phoneticGivenName = input.phoneticGivenName,
            phoneticMiddleName = input.phoneticMiddleName,
            phoneticFamilyName = input.phoneticFamilyName,
            starred = input.starred,
            emails = input.emails.map { EmailDto(label = it.label, value = it.value, primary = it.primary) },
            phones = input.phones.map { PhoneDto(label = it.label, value = it.value, primary = it.primary) },
            addresses = input.addresses.map {
                AddressDto(
                    label = it.label,
                    street = it.street,
                    city = it.city,
                    region = it.region,
                    postalCode = it.postalCode,
                    country = it.country,
                    primary = it.primary,
                )
            },
            urls = input.urls.map { UrlDto(label = it.label, value = it.value) },
            relations = input.relations.map { RelationDto(label = it.label, name = it.name) },
            dates = input.dates.map { DateDto(label = it.label, value = it.value) },
            labels = input.labelIds.mapNotNull { lid -> labels.firstOrNull { it.id == lid } },
        )
    }

    private fun queueSaveOffline(input: ContactInput, existing: ContactDto?) {
        if (existing == null) {
            val tempId = "local_${System.currentTimeMillis()}"
            enqueue(PendingOp("op_${System.currentTimeMillis()}", "create", contactId = tempId, input = input))
            contacts = contacts + summaryFromInput(tempId, input)
            total += 1
            val local = contactFromInput(tempId, input)
            detail = local
            cacheDetail(local)
            editor = null
            saveCache()
            notice = "Saved offline — will sync when online."
        } else {
            enqueue(PendingOp("op_${System.currentTimeMillis()}", "update", contactId = existing.id, input = input))
            val summary = summaryFromInput(existing.id, input)
            contacts = contacts.map {
                if (it.id == existing.id) summary.copy(hasPhoto = it.hasPhoto, photoUpdatedAt = it.photoUpdatedAt, useCount = it.useCount) else it
            }
            if (detail?.id == existing.id) {
                val local = contactFromInput(existing.id, input).copy(
                    hasPhoto = existing.hasPhoto,
                    photoUpdatedAt = existing.photoUpdatedAt,
                )
                detail = local
                cacheDetail(local)
            } else {
                cachedDetails[existing.id]?.let { cacheDetail(contactFromInput(existing.id, input)) }
            }
            editor = null
            saveCache()
            notice = "Changes saved offline — will sync when online."
        }
    }

    /** Replay queued offline edits in order; stops on the next network failure. */
    private suspend fun flushPendingQueue(t: String): Boolean {
        if (flushing || !hasNetwork()) return false
        flushing = true
        var changed = false
        val working = pendingOps.toMutableList()
        val idx = working.iterator()
        var stopped = false
        while (idx.hasNext()) {
            val op = idx.next()
            val res: ApiResult<ContactData>? = when (op.type) {
                "create" -> if (op.input != null) api.createContact(origin, t, op.input) else null
                "update" -> if (op.contactId != null && op.input != null) api.updateContact(origin, t, op.contactId, op.input) else null
                "star" -> if (op.contactId != null && op.starred != null) api.starContact(origin, t, op.contactId, op.starred) else null
                else -> null
            }
            if (op.type == "delete" && op.contactId != null) {
                when (val resDel = api.deleteContact(origin, t, op.contactId)) {
                    is ApiResult.Ok -> {
                        removeCachedDetail(op.contactId)
                        idx.remove()
                        changed = true
                    }
                    is ApiResult.Err -> {
                        if (resDel.status == 401) {
                            stoppingSignOut = true
                            stopped = true
                            break
                        }
                        if (resDel.network) {
                            stopped = true
                            break
                        }
                        idx.remove()
                        changed = true
                        notice = resDel.message
                    }
                }
                continue
            }
            if (res == null) {
                idx.remove()
                changed = true
                continue
            }
            when (res) {
                is ApiResult.Ok -> {
                    val saved = res.value.contact
                    val tempId = op.contactId
                    if (op.type == "create" && tempId != null) {
                        // Map the temporary local id to the server id in queued ops and cached data.
                        for (i in working.indices) {
                            if (working[i].contactId == tempId) working[i] = working[i].copy(contactId = saved.id)
                        }
                        contacts = contacts.map { if (it.id == tempId) summaryFromInput(saved.id, op.input!!).copy(hasPhoto = saved.hasPhoto, photoUpdatedAt = saved.photoUpdatedAt) else it }
                        if (detail?.id == tempId) detail = saved
                        removeCachedDetail(tempId)
                        cacheDetail(saved)
                    } else if (op.type == "update") {
                        if (saved.id == detail?.id) detail = saved
                        cacheDetail(saved)
                    } else if (op.type == "star") {
                        if (saved.id == detail?.id) detail = saved
                        cacheDetail(saved)
                        contacts = contacts.map { if (it.id == saved.id) it.copy(starred = saved.starred) else it }
                    }
                    idx.remove()
                    changed = true
                }
                is ApiResult.Err -> {
                    if (res.status == 401) {
                        stoppingSignOut = true
                        stopped = true
                        break
                    }
                    if (res.network) {
                        stopped = true
                        break
                    }
                    idx.remove()
                    changed = true
                    notice = res.message
                }
            }
        }
        pendingOps.clear()
        pendingOps.addAll(working)
        persistQueue()
        if (changed) saveCache()
        flushing = false
        if (stoppingSignOut) signOutLocal()
        if (changed && !stopped) notice = "Synced offline changes."
        return changed
    }

    private var stoppingSignOut = false

    fun openSettings() {
        settingsOpen = true
    }

    fun closeSettings() {
        settingsOpen = false
    }

    fun setTheme(mode: String) {
        themeMode = mode
        prefs.saveThemeMode(mode)
    }

    fun updateDynamicAccent(enabled: Boolean) {
        dynamicAccent = enabled
        prefs.saveDynamicAccent(enabled)
    }

    fun dismissNotice() {
        notice = null
    }

    fun dismissError() {
        error = null
    }

    fun cachedBytes(): Long = cache.sizeBytes()

    fun apiClient() = api

    companion object {
        const val DEFAULT_ORIGIN = "https://contacts.xeroneon.dev"
        const val APP_VERSION = "1.8.0"
    }
}
