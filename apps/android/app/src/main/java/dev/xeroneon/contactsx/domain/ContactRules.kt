package dev.xeroneon.contactsx.domain

import dev.xeroneon.contactsx.data.ContactSummaryDto
import java.text.Normalizer

data class ContactGroup(val letter: String, val contacts: List<ContactSummaryDto>)

/** Pure, JVM-tested contact presentation and login-input rules. */
object ContactRules {
    private val AVATAR_COLORS = intArrayOf(
        0xFF14B8A6.toInt(),
        0xFF0EA5E9.toInt(),
        0xFF6366F1.toInt(),
        0xFF8B5CF6.toInt(),
        0xFFD946EF.toInt(),
        0xFFEC4899.toInt(),
        0xFFF97316.toInt(),
        0xFFEAB308.toInt(),
        0xFF22C55E.toInt(),
        0xFF10B981.toInt(),
    )

    fun sortKey(name: String): String {
        val normalized = Normalizer.normalize(name.trim(), Normalizer.Form.NFD)
            .replace(Regex("\\p{M}+"), "")
            .lowercase()
        return normalized.replace(Regex("^[^a-z0-9]+"), "").ifEmpty { normalized }
    }

    fun initial(name: String): String {
        val ch = sortKey(name).firstOrNull()?.uppercaseChar()
        return if (ch != null && ch in 'A'..'Z') ch.toString() else "#"
    }

    fun initials(name: String): String {
        val words = name.trim().split(Regex("\\s+")).filter { it.isNotBlank() }
        if (words.isEmpty()) return "?"
        if (words.size == 1) return words[0].take(2).uppercase()
        return (words.first().first().uppercaseChar()).toString() + words.last().first().uppercaseChar()
    }

    fun subtitle(c: ContactSummaryDto): String =
        c.primaryEmail.ifBlank { c.primaryPhone }.ifBlank { c.company }.ifBlank { "No contact details" }

    fun group(contacts: List<ContactSummaryDto>): List<ContactGroup> {
        val sorted = contacts.sortedWith(
            compareBy<ContactSummaryDto> { sortKey(it.displayName) }.thenBy { it.displayName.lowercase() },
        )
        val groups = mutableListOf<ContactGroup>()
        for (c in sorted) {
            val letter = initial(c.displayName)
            if (groups.isNotEmpty() && groups.last().letter == letter) {
                val last = groups.removeAt(groups.size - 1)
                groups.add(last.copy(contacts = last.contacts + c))
            } else {
                groups.add(ContactGroup(letter, listOf(c)))
            }
        }
        return groups
    }

    fun avatarColor(name: String): Int {
        var hash = 0
        for (ch in name) hash = (hash * 31 + ch.code)
        return AVATAR_COLORS[(hash and 0x7fffffff) % AVATAR_COLORS.size]
    }

    fun parseHexColor(hex: String, fallback: Int = 0xFF14B8A6.toInt()): Int {
        val cleaned = hex.trim().removePrefix("#")
        if (cleaned.length != 6) return fallback
        val value = cleaned.toLongOrNull(16) ?: return fallback
        return (0xFF000000L or value).toInt()
    }

    /** Normalise a user-typed server origin: default https, strip path/trailing slash. */
    fun normalizeOrigin(raw: String): String? {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || trimmed.any { it.isWhitespace() }) return null
        val withScheme = if (trimmed.contains("://")) trimmed else "https://$trimmed"
        val scheme = withScheme.substringBefore("://").lowercase()
        if (scheme != "https" && scheme != "http") return null
        val rest = withScheme.substringAfter("://")
        val host = rest.substringBefore("/").substringBefore("?").substringBefore("#")
        if (host.isEmpty()) return null
        return "$scheme://$host"
    }
}
