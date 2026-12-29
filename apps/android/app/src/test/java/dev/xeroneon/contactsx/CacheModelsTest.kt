package dev.xeroneon.contactsx

import dev.xeroneon.contactsx.data.ApiEnvelope
import dev.xeroneon.contactsx.data.ApiJson
import dev.xeroneon.contactsx.data.ContactsListData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CacheModelsTest {
    @Test
    fun parsesListDetailsCarriedForInstantOpen() {
        val raw = """{"ok":true,"data":{"contacts":[{"id":"cnt_1","displayName":"Ada Lovelace","primaryEmail":"ada@example.org","updatedAt":"2026-01-01T00:00:00.000Z"}],"details":[{"id":"cnt_1","displayName":"Ada Lovelace","emails":[{"label":"work","value":"ada@example.org","primary":true}],"notes":"first programmer"}],"total":1,"labels":[]}}"""
        val env = ApiJson.decodeFromString(ApiEnvelope.serializer(ContactsListData.serializer()), raw)
        val data = env.data!!
        assertEquals(1, data.contacts.size)
        assertEquals(1, data.details.size)
        assertEquals("Ada Lovelace", data.details[0].displayName)
        assertEquals("ada@example.org", data.details[0].emails[0].value)
        assertEquals("first programmer", data.details[0].notes)
    }

    @Test
    fun decodesOlderListCacheWithoutDetails() {
        val raw = """{"ok":true,"data":{"contacts":[],"total":0,"labels":[]}}"""
        val env = ApiJson.decodeFromString(ApiEnvelope.serializer(ContactsListData.serializer()), raw)
        assertTrue(env.data!!.details.isEmpty())
    }
}
