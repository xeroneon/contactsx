package dev.xeroneon.contactsx.auth

import android.content.Context
import android.content.SharedPreferences

/**
 * Non-secret UI state: the verified server origin, last email typed, appearance
 * mode and the last signed-in session snapshot (used for offline start-up).
 * The bearer token itself lives in [TokenStore] (EncryptedSharedPreferences).
 */
class AppPrefs(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences("contactsx_prefs", Context.MODE_PRIVATE)

    fun origin(): String? = prefs.getString(KEY_ORIGIN, null)?.takeIf { it.isNotBlank() }

    fun saveOrigin(origin: String) {
        prefs.edit().putString(KEY_ORIGIN, origin).apply()
    }

    fun email(): String? = prefs.getString(KEY_EMAIL, null)?.takeIf { it.isNotBlank() }

    fun saveEmail(email: String) {
        prefs.edit().putString(KEY_EMAIL, email).apply()
    }

    fun themeMode(): String = prefs.getString(KEY_THEME, "system") ?: "system"

    fun saveThemeMode(mode: String) {
        prefs.edit().putString(KEY_THEME, mode).apply()
    }

    fun dynamicAccent(): Boolean = prefs.getBoolean(KEY_DYNAMIC_ACCENT, true)

    fun saveDynamicAccent(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_DYNAMIC_ACCENT, enabled).apply()
    }

    fun sessionJson(): String? = prefs.getString(KEY_SESSION, null)?.takeIf { it.isNotBlank() }

    fun saveSessionJson(json: String) {
        prefs.edit().putString(KEY_SESSION, json).apply()
    }

    fun clearSessionJson() {
        prefs.edit().remove(KEY_SESSION).apply()
    }

    private companion object {
        const val KEY_ORIGIN = "server_origin"
        const val KEY_EMAIL = "account_email"
        const val KEY_THEME = "theme_mode"
        const val KEY_DYNAMIC_ACCENT = "dynamic_accent"
        const val KEY_SESSION = "session_snapshot"
    }
}
