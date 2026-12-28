package dev.xeroneon.contactsx

import android.app.Application
import dev.xeroneon.contactsx.auth.AppPrefs
import dev.xeroneon.contactsx.auth.TokenStore
import dev.xeroneon.contactsx.data.ApiClient
import dev.xeroneon.contactsx.data.OfflineCacheStore

class ContactsXApplication : Application() {
    lateinit var prefs: AppPrefs
        private set
    lateinit var tokens: TokenStore
        private set
    lateinit var api: ApiClient
        private set
    lateinit var cache: OfflineCacheStore
        private set

    override fun onCreate() {
        super.onCreate()
        prefs = AppPrefs(this)
        tokens = TokenStore(this)
        api = ApiClient()
        cache = OfflineCacheStore(this)
    }
}
