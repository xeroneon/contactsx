package dev.xeroneon.contactsx.data

import android.content.Context
import kotlinx.serialization.builtins.ListSerializer
import java.io.File

/** Persistent queue of contact edits made while offline, flushed when back online. */
class OfflineQueueStore(context: Context) {
    private val file = File(context.applicationContext.filesDir, "contactsx-queue.json")

    fun load(): List<PendingOp> = runCatching {
        if (!file.exists()) emptyList()
        else ApiJson.decodeFromString(ListSerializer(PendingOp.serializer()), file.readText())
    }.getOrDefault(emptyList())

    fun save(ops: List<PendingOp>) {
        runCatching {
            if (ops.isEmpty()) {
                file.delete()
            } else {
                file.writeText(ApiJson.encodeToString(ListSerializer(PendingOp.serializer()), ops))
            }
        }
    }

    fun clear() {
        runCatching { file.delete() }
    }
}
