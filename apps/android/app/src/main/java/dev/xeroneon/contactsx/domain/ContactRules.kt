package dev.xeroneon.contactsx.domain

import dev.xeroneon.contactsx.data.AddressDto
import dev.xeroneon.contactsx.data.ContactDto
import dev.xeroneon.contactsx.data.ContactSummaryDto
import dev.xeroneon.contactsx.data.EmailDto
import dev.xeroneon.contactsx.data.PhoneDto
import dev.xeroneon.contactsx.data.UrlDto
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

    private fun vcardEscape(value: String): String = value
        .replace("\\", "\\\\")
        .replace("\n", "\\n")
        .replace(",", "\\,")
        .replace(";", "\\;")

    private fun vcardType(label: String): String = when (label.lowercase()) {
        "home" -> "HOME"
        "work" -> "WORK"
        "mobile", "cell" -> "CELL"
        "main" -> "MAIN"
        "fax" -> "FAX"
        else -> "X-" + label.uppercase().replace(Regex("[^A-Z0-9]"), "-")
    }

    /** Serialise a contact to vCard 3.0 for the Android share sheet. */
    fun toVcard(c: ContactDto): String {
        val lines = mutableListOf(
            "BEGIN:VCARD",
            "VERSION:3.0",
            "FN:" + vcardEscape(c.displayName.ifBlank { "Unnamed contact" }),
            "N:" + vcardEscape(c.familyName) + ";" + vcardEscape(c.givenName) + ";" +
                vcardEscape(c.middleName) + ";" + vcardEscape(c.prefix) + ";" + vcardEscape(c.suffix),
        )
        if (c.nickname.isNotBlank()) lines += "NICKNAME:" + vcardEscape(c.nickname)
        if (c.company.isNotBlank() || c.department.isNotBlank()) {
            lines += "ORG:" + vcardEscape(c.company) + ";" + vcardEscape(c.department)
        }
        if (c.jobTitle.isNotBlank()) lines += "TITLE:" + vcardEscape(c.jobTitle)
        c.emails.forEach { lines += "EMAIL;TYPE=" + vcardType(it.label) + ":" + vcardEscape(it.value) }
        c.phones.forEach { lines += "TEL;TYPE=" + vcardType(it.label) + ":" + vcardEscape(it.value) }
        c.addresses.forEach {
            lines += "ADR;TYPE=" + vcardType(it.label) + ":;;" + vcardEscape(it.street) + ";" +
                vcardEscape(it.city) + ";" + vcardEscape(it.region) + ";" +
                vcardEscape(it.postalCode) + ";" + vcardEscape(it.country)
        }
        c.urls.forEach { lines += "URL:" + vcardEscape(it.value) }
        if (c.birthday.isNotBlank()) lines += "BDAY:" + c.birthday
        if (c.anniversary.isNotBlank()) lines += "ANNIVERSARY:" + c.anniversary
        if (c.notes.isNotBlank()) lines += "NOTE:" + vcardEscape(c.notes)
        if (c.labels.isNotEmpty()) {
            lines += "CATEGORIES:" + c.labels.joinToString(",") { vcardEscape(it.name) }
        }
        lines += "END:VCARD"
        return lines.joinToString("\r\n") + "\r\n"
    }

    private fun vcardUnescape(value: String): String = value
        .replace("\\n", "\n")
        .replace("\\N", "\n")
        .replace("\\,", ",")
        .replace("\\;", ";")
        .replace("\\\\", "\\")

    private fun typeLabel(params: String, fallback: String): String {
        val match = Regex("TYPE=([^;:]+)", RegexOption.IGNORE_CASE).find(params)?.groupValues?.get(1)
            ?: Regex(";([A-Z]+)(?:;|$)").find(";$params")?.groupValues?.get(1)
            ?: return fallback
        return when (match.trim().uppercase()) {
            "CELL" -> "mobile"
            "VOICE" -> "main"
            "WORK" -> "work"
            "HOME" -> "home"
            "MAIN" -> "main"
            "FAX" -> "fax"
            else -> match.trim().lowercase()
        }
    }

    private fun normalizeBirthday(value: String): String {
        val clean = value.trim()
        return if (Regex("^\\d{8}$").matches(clean)) {
            clean.substring(0, 4) + "-" + clean.substring(4, 6) + "-" + clean.substring(6, 8)
        } else {
            clean
        }
    }

    private fun parseVcardShared(raw: String): ContactDto? {
        val unfolded = mutableListOf<String>()
        for (line in raw.replace("\r\n", "\n").replace("\r", "\n").split("\n")) {
            if (line.startsWith(" ") && unfolded.isNotEmpty()) {
                unfolded[unfolded.size - 1] = unfolded.last() + line.substring(1)
            } else {
                unfolded.add(line)
            }
        }
        var displayName = ""
        var givenName = ""
        var middleName = ""
        var familyName = ""
        var prefix = ""
        var suffix = ""
        var company = ""
        var jobTitle = ""
        var department = ""
        var notes = ""
        var birthday = ""
        val emails = mutableListOf<EmailDto>()
        val phones = mutableListOf<PhoneDto>()
        val addresses = mutableListOf<AddressDto>()
        val urls = mutableListOf<UrlDto>()
        for (line in unfolded) {
            val colon = line.indexOf(':')
            if (colon <= 0) continue
            val head = line.substring(0, colon)
            val value = vcardUnescape(line.substring(colon + 1).trim())
            val prop = head.substringBefore(';').uppercase()
            val params = head.substringAfter(';', "")
            when (prop) {
                "FN" -> displayName = value
                "N" -> {
                    val parts = value.split(';')
                    familyName = parts.getOrElse(0) { "" }
                    givenName = parts.getOrElse(1) { "" }
                    middleName = parts.getOrElse(2) { "" }
                    prefix = parts.getOrElse(3) { "" }
                    suffix = parts.getOrElse(4) { "" }
                }
                "EMAIL" -> if (value.isNotBlank() && emails.none { it.value.equals(value, true) }) {
                    emails += EmailDto(label = typeLabel(params, "other"), value = value, primary = emails.isEmpty())
                }
                "TEL" -> if (value.isNotBlank() && phones.none { it.value.equals(value, true) }) {
                    phones += PhoneDto(label = typeLabel(params, "mobile"), value = value, primary = phones.isEmpty())
                }
                "ORG" -> {
                    val parts = value.split(';')
                    company = parts.getOrElse(0) { "" }.trim()
                    if (department.isBlank()) department = parts.getOrElse(1) { "" }.trim()
                    if (department.isBlank() && parts.size > 2) department = parts.drop(1).joinToString("; ").trim()
                }
                "TITLE" -> jobTitle = value
                "NOTE" -> notes = if (notes.isBlank()) value else notes + "\n" + value
                "BDAY" -> birthday = normalizeBirthday(value)
                "URL" -> if (value.isNotBlank()) urls += UrlDto(label = "website", value = value)
                "ADR" -> {
                    val parts = value.split(';')
                    if (parts.any { it.isNotBlank() }) {
                        addresses += AddressDto(
                            label = typeLabel(params, "other"),
                            street = parts.getOrElse(2) { "" },
                            city = parts.getOrElse(3) { "" },
                            region = parts.getOrElse(4) { "" },
                            postalCode = parts.getOrElse(5) { "" },
                            country = parts.getOrElse(6) { "" },
                            primary = addresses.isEmpty(),
                        )
                    }
                }
            }
        }
        if (displayName.isBlank()) {
            displayName = listOf(givenName, familyName).filter { it.isNotBlank() }.joinToString(" ")
        }
        if (displayName.isBlank()) {
            displayName = emails.firstOrNull()?.value?.substringBefore('@') ?: phones.firstOrNull()?.value ?: "Shared contact"
        }
        return ContactDto(
            id = "",
            displayName = displayName,
            prefix = prefix,
            givenName = givenName,
            middleName = middleName,
            familyName = familyName,
            suffix = suffix,
            company = company,
            jobTitle = jobTitle,
            department = department,
            notes = notes,
            birthday = birthday,
            emails = emails,
            phones = phones,
            addresses = addresses,
            urls = urls,
        )
    }

    private fun parsePlainShared(raw: String): ContactDto? {
        var working = raw.trim()
        if (working.isEmpty()) return null
        val emails = mutableListOf<EmailDto>()
        val phoneMatches = mutableListOf<String>()
        val emailRegex = Regex("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}")
        for (m in emailRegex.findAll(working).toList()) {
            val value = m.value.trimEnd('.', ',', ';', ')')
            if (emails.none { it.value.equals(value, true) }) {
                emails += EmailDto(label = "other", value = value, primary = emails.isEmpty())
            }
        }
        working = emailRegex.replace(working) { " " }
        val urlRegex = Regex("https?://[^\\s<>\"']+")
        val urls = urlRegex.findAll(working).map { UrlDto(label = "website", value = it.value.trimEnd('.', ',', ';')) }.distinctBy { it.value }.toList()
        working = urlRegex.replace(working) { " " }
        val phoneRegex = Regex("(?<![A-Za-z0-9])[+]?[0-9][0-9().\\-\\s]{5,}[0-9]")
        for (m in phoneRegex.findAll(working).toList()) {
            val value = m.value.trim()
            val digits = value.count { it.isDigit() }
            if (digits >= 7 && phoneMatches.none { it == value }) {
                phoneMatches += value
            }
        }
        for (value in phoneMatches) {
            working = working.replaceFirst(value, " ")
        }
        val phones = phoneMatches.mapIndexed { i, value -> PhoneDto(label = "mobile", value = value, primary = i == 0) }
        val leftover = working.split('\n').map { it.trim().trim(';', ',', '-', ':') }.filter { it.isNotBlank() }
        val nameLine = leftover.firstOrNull { line ->
            line.length <= 80 && line.any { it.isLetter() } && !line.startsWith("Name:", ignoreCase = true)
        } ?: leftover.firstOrNull { it.length <= 80 && it.any { ch -> ch.isLetter() } }
        var displayName = nameLine?.removePrefix("Name:")?.removePrefix("name:")?.trim().orEmpty()
        val rest = leftover.filter { it != nameLine }.joinToString("\n").trim()
        if (displayName.isBlank()) {
            displayName = emails.firstOrNull()?.value?.substringBefore('@')?.replaceFirstChar { it.uppercase() }
                ?: phones.firstOrNull()?.value
                ?: "Shared contact"
        }
        return ContactDto(
            id = "",
            displayName = displayName,
            notes = rest,
            emails = emails,
            phones = phones,
            urls = urls,
        )
    }

    /** Parse shared text or a vCard (share sheet / process text) into a contact prefill. */
    fun parseSharedContact(raw: String, mimeType: String? = null): ContactDto? {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return null
        if (trimmed.contains("BEGIN:VCARD", ignoreCase = true) || mimeType.orEmpty().contains("vcard", ignoreCase = true)) {
            return parseVcardShared(trimmed)
        }
        return parsePlainShared(trimmed)
    }

    /** Pick the import format from file contents (vCard vs Google Contacts CSV). */
    fun detectImportFormat(text: String): String =
        if (text.trimStart().startsWith("BEGIN:VCARD", ignoreCase = true)) "vcard" else "google_csv"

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
