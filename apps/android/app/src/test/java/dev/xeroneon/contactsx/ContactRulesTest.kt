package dev.xeroneon.contactsx

import dev.xeroneon.contactsx.data.ContactSummaryDto
import dev.xeroneon.contactsx.domain.ContactRules
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ContactRulesTest {
    private fun summary(id: String, name: String, email: String = "", phone: String = "", company: String = "") =
        ContactSummaryDto(
            id = id,
            displayName = name,
            primaryEmail = email,
            primaryPhone = phone,
            company = company,
        )

    @Test
    fun initialsHandleOneAndManyWords() {
        assertEquals("AL", ContactRules.initials("Ada Lovelace"))
        assertEquals("AD", ContactRules.initials("Ada"))
        assertEquals("?", ContactRules.initials("   "))
    }

    @Test
    fun sortKeyStripsDiacriticsAndLeadingPunctuation() {
        assertEquals("elodie durand", ContactRules.sortKey("  Élodie Durand"))
        assertEquals("a corp", ContactRules.sortKey("A Corp"))
        assertEquals("E", ContactRules.initial("Élodie"))
        assertEquals("#", ContactRules.initial("42"))
    }

    @Test
    fun groupingSortsALettersWithHashLast() {
        val groups = ContactRules.group(
            listOf(
                summary("1", "Zoe"),
                summary("2", "adam"),
                summary("3", "42 Co"),
                summary("4", "Amy"),
            ),
        )
        assertEquals(listOf("#", "A", "Z"), groups.map { it.letter })
        assertEquals(listOf("adam", "Amy"), groups[1].contacts.map { it.displayName })
    }

    @Test
    fun subtitleFallsBackThroughEmailPhoneCompany() {
        assertEquals("a@b.co", ContactRules.subtitle(summary("1", "A", email = "a@b.co", company = "X")))
        assertEquals("555", ContactRules.subtitle(summary("1", "A", phone = "555", company = "X")))
        assertEquals("X", ContactRules.subtitle(summary("1", "A", company = "X")))
        assertEquals("No contact details", ContactRules.subtitle(summary("1", "A")))
    }

    @Test
    fun avatarColorIsDeterministic() {
        assertEquals(ContactRules.avatarColor("Ada"), ContactRules.avatarColor("Ada"))
    }

    @Test
    fun originNormalizationAcceptsHostsAndDefaultsHttps() {
        assertEquals("https://contacts.xeroneon.dev", ContactRules.normalizeOrigin("contacts.xeroneon.dev/"))
        assertEquals("https://contacts.xeroneon.dev", ContactRules.normalizeOrigin("https://contacts.xeroneon.dev/some/path"))
        assertEquals("http://192.168.1.108:3310", ContactRules.normalizeOrigin("http://192.168.1.108:3310/"))
        assertNull(ContactRules.normalizeOrigin(""))
        assertNull(ContactRules.normalizeOrigin("ftp://example.org"))
        assertNull(ContactRules.normalizeOrigin("has space"))
        assertTrue(ContactRules.normalizeOrigin("localhost:3310") != null)
    }

    @Test
    fun hexColorsParseWithFallback() {
        assertEquals(0xFF14B8A6.toInt(), ContactRules.parseHexColor("#14b8a6"))
        assertEquals(ContactRules.parseHexColor("#zzzzzz"), 0xFF14B8A6.toInt())
    }

    @Test
    fun vcardSerialisesNameEmailPhoneAndLabels() {
        val contact = dev.xeroneon.contactsx.data.ContactDto(
            id = "cnt_1",
            displayName = "Ada Lovelace",
            givenName = "Ada",
            familyName = "Lovelace",
            emails = listOf(dev.xeroneon.contactsx.data.EmailDto(label = "work", value = "ada@example.org", primary = true)),
            phones = listOf(dev.xeroneon.contactsx.data.PhoneDto(label = "mobile", value = "+1 555 0100", primary = true)),
            labels = listOf(dev.xeroneon.contactsx.data.LabelDto(id = "l1", name = "ICE", color = "#14b8a6")),
        )
        val vcard = ContactRules.toVcard(contact)
        assertTrue(vcard.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n"))
        assertTrue(vcard.contains("FN:Ada Lovelace"))
        assertTrue(vcard.contains("EMAIL;TYPE=WORK:ada@example.org"))
        assertTrue(vcard.contains("TEL;TYPE=CELL:+1 555 0100"))
        assertTrue(vcard.contains("CATEGORIES:ICE"))
        assertTrue(vcard.endsWith("END:VCARD\r\n"))
    }
}
