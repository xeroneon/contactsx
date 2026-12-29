package dev.xeroneon.contactsx

import dev.xeroneon.contactsx.data.ApiJson
import dev.xeroneon.contactsx.data.ContactInput
import dev.xeroneon.contactsx.data.PendingOp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class OfflineQueueModelTest {
    @Test
    fun pendingOpRoundTripsThroughJson() {
        val op = PendingOp(
            id = "op_1",
            type = "update",
            contactId = "cnt_abc",
            input = ContactInput(
                givenName = "Ada",
                familyName = "Lovelace",
                dates = emptyList(),
            ),
        )
        val json = ApiJson.encodeToString(PendingOp.serializer(), op)
        val decoded = ApiJson.decodeFromString(PendingOp.serializer(), json)
        assertEquals("update", decoded.type)
        assertEquals("cnt_abc", decoded.contactId)
        assertEquals("Ada", decoded.input?.givenName)
        assertTrue(json.contains("cnt_abc"))
    }
}
