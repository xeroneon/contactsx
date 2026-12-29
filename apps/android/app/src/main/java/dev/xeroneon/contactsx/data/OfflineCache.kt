package dev.xeroneon.contactsx.data

import android.content.Context
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.builtins.serializer
import java.io.File

/** Last successful contacts list, so the app opens with cached data offline. */
class OfflineCacheStore(context: Context) {
    private val file = File(context.applicationContext.filesDir, "contactsx-cache.json")

    fun save(data: ContactsListData) {
        runCatching {
            file.writeText(ApiJson.encodeToString(ContactsListData.serializer(), data.copy(details = emptyList())))
        }
    }

    fun load(): ContactsListData? = runCatching {
        if (!file.exists()) null
        else ApiJson.decodeFromString(ContactsListData.serializer(), file.readText())
    }.getOrNull()

    fun clear() {
        runCatching { file.delete() }
    }

    fun sizeBytes(): Long = if (file.exists()) file.length() else 0L
}

/** Persisted contact details read while online, so contacts can be opened and edited offline. */
class OfflineDetailStore(context: Context) {
    private val file = File(context.applicationContext.filesDir, "contactsx-details.json")

    fun save(contacts: List<ContactDto>) {
        runCatching {
            file.writeText(ApiJson.encodeToString(ListSerializer(ContactDto.serializer()), contacts))
        }
    }

    fun load(): List<ContactDto> = runCatching {
        if (!file.exists()) emptyList()
        else ApiJson.decodeFromString(ListSerializer(ContactDto.serializer()), file.readText())
    }.getOrDefault(emptyList())

    fun clear() {
        runCatching { file.delete() }
    }
}

/** Simple in-memory photo cache for contact avatars (auth-protected bytes). */
object PhotoCache {
    private val cache = object : LinkedHashMap<String, ByteArray>(32, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, ByteArray>?): Boolean = size > 80
    }

    fun get(key: String): ByteArray? = synchronized(cache) { cache[key] }

    fun put(key: String, bytes: ByteArray) {
        synchronized(cache) { cache[key] = bytes }
    }

    fun clear() {
        synchronized(cache) { cache.clear() }
    }
}

@Suppress("unused")
private val keepSerializers = ListSerializer(String.serializer())
