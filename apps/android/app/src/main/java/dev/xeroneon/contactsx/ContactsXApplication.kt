package dev.xeroneon.contactsx

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.xeroneon.contactsx.auth.AppPrefs
import dev.xeroneon.contactsx.auth.TokenStore
import dev.xeroneon.contactsx.data.ApiClient
import dev.xeroneon.contactsx.data.OfflineCacheStore
import dev.xeroneon.contactsx.data.OfflineDetailStore
import dev.xeroneon.contactsx.data.OfflineQueueStore

data class SharedPayload(val text: String, val mimeType: String?)

class ContactsXApplication : Application() {
    /** Shared text / vCard handed over by the Android share sheet, consumed once signed in. */
    var pendingShare by mutableStateOf<SharedPayload?>(null)

    lateinit var prefs: AppPrefs
        private set
    lateinit var tokens: TokenStore
        private set
    lateinit var api: ApiClient
        private set
    lateinit var cache: OfflineCacheStore
        private set
    lateinit var queue: OfflineQueueStore
        private set
    lateinit var details: OfflineDetailStore
        private set

    override fun onCreate() {
        super.onCreate()
        prefs = AppPrefs(this)
        tokens = TokenStore(this)
        api = ApiClient()
        cache = OfflineCacheStore(this)
        queue = OfflineQueueStore(this)
        details = OfflineDetailStore(this)
    }
}
