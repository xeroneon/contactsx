package dev.xeroneon.contactsx

import dev.xeroneon.contactsx.data.ContactSummaryDto
import dev.xeroneon.contactsx.domain.ContactRules
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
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

    @Test
    fun sharedPlainTextParsesNameEmailPhoneAndNote() {
        val parsed = ContactRules.parseSharedContact(
            "Jane Doe\njane@example.com\n+1 (555) 010-0200\nMet at the conference",
            "text/plain",
        )
        assertNotNull(parsed)
        assertEquals("Jane Doe", parsed!!.displayName)
        assertEquals("jane@example.com", parsed.emails.firstOrNull()?.value)
        assertTrue(parsed.emails.first().primary)
        assertEquals("+1 (555) 010-0200", parsed.phones.firstOrNull()?.value)
        assertTrue(parsed.phones.first().primary)
        assertEquals("Met at the conference", parsed.notes)
    }

    @Test
    fun sharedVcardParsesCoreFieldsAndAddresses() {
        val vcard = listOf(
            "BEGIN:VCARD",
            "VERSION:3.0",
            "FN:Ada Lovelace",
            "N:Lovelace;Ada;;;",
            "ORG:Analytical Engines;Research",
            "TITLE:Mathematician",
            "EMAIL;TYPE=WORK:ada@example.org",
            "TEL;TYPE=CELL:+15550100",
            "ADR;TYPE=HOME:;;12 St James Sq;London;;SW1Y;United Kingdom",
            "BDAY:19900510",
            "URL:https://example.org",
            "NOTE:First programmer",
            "END:VCARD",
        ).joinToString("\r\n")
        val parsed = ContactRules.parseSharedContact(vcard, "text/x-vcard")
        assertNotNull(parsed)
        val c = parsed!!
        assertEquals("Ada Lovelace", c.displayName)
        assertEquals("Ada", c.givenName)
        assertEquals("Lovelace", c.familyName)
        assertEquals("Analytical Engines", c.company)
        assertEquals("Research", c.department)
        assertEquals("Mathematician", c.jobTitle)
        assertEquals("work", c.emails.first().label)
        assertEquals("mobile", c.phones.first().label)
        assertEquals("home", c.addresses.first().label)
        assertEquals("London", c.addresses.first().city)
        assertEquals("SW1Y", c.addresses.first().postalCode)
        assertEquals("1990-05-10", c.birthday)
        assertEquals("First programmer", c.notes)
        assertEquals("https://example.org", c.urls.first().value)
    }

    @Test
    fun sharedBlankTextReturnsNull() {
        assertNull(ContactRules.parseSharedContact("   ", "text/plain"))
    }

    @Test
    fun importFormatDetectedFromFileContents() {
        assertEquals("vcard", ContactRules.detectImportFormat("\nBEGIN:VCARD\nVERSION:3.0\nEND:VCARD"))
        assertEquals("google_csv", ContactRules.detectImportFormat("First Name,Last Name,Notes\nAda,Lovelace,hi"))
    }
}
