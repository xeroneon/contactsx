package dev.xeroneon.contactsx.ui.screens

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.AddressInput
import dev.xeroneon.contactsx.data.ContactDto
import dev.xeroneon.contactsx.data.ContactInput
import dev.xeroneon.contactsx.data.DateInput
import dev.xeroneon.contactsx.data.EmailInput
import dev.xeroneon.contactsx.data.PhoneInput
import dev.xeroneon.contactsx.data.RelationInput
import dev.xeroneon.contactsx.data.UrlInput
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.PhotoChange
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.components.CtPrimaryButton
import dev.xeroneon.contactsx.ui.components.CtTextField
import dev.xeroneon.contactsx.ui.theme.CtAmber
import dev.xeroneon.contactsx.ui.theme.CtInk
import dev.xeroneon.contactsx.ui.theme.CtLime
import dev.xeroneon.contactsx.ui.theme.CtPaperHi
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.LocalCt
import kotlinx.coroutines.launch

private data class EmailDraft(val key: Int, val label: String, val value: String, val primary: Boolean = false)
private data class PhoneDraft(val key: Int, val label: String, val value: String, val primary: Boolean = false)
private data class AddressDraft(
    val key: Int,
    val label: String,
    val street: String,
    val city: String,
    val region: String,
    val postalCode: String,
    val country: String,
    val primary: Boolean = false,
)
private data class UrlDraft(val key: Int, val label: String, val value: String)
private data class RelDraft(val key: Int, val label: String, val name: String)
private data class DateDraft(val key: Int, val label: String, val value: String)

@Composable
fun ContactEditScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val scope = rememberCoroutineScope()
    val context = LocalContext.current
    val base: ContactDto? = controller.editor?.contact
    val initial: ContactDto? = base ?: controller.editor?.prefill
    val keyBase = base?.id ?: "new"

    var prefix by remember(keyBase) { mutableStateOf(initial?.prefix ?: "") }
    var givenName by remember(keyBase) { mutableStateOf(initial?.givenName ?: "") }
    var middleName by remember(keyBase) { mutableStateOf(initial?.middleName ?: "") }
    var familyName by remember(keyBase) { mutableStateOf(initial?.familyName ?: "") }
    var suffix by remember(keyBase) { mutableStateOf(initial?.suffix ?: "") }
    var displayName by remember(keyBase) { mutableStateOf(initial?.displayName ?: "") }
    var nickname by remember(keyBase) { mutableStateOf(initial?.nickname ?: "") }
    var company by remember(keyBase) { mutableStateOf(initial?.company ?: "") }
    var jobTitle by remember(keyBase) { mutableStateOf(initial?.jobTitle ?: "") }
    var department by remember(keyBase) { mutableStateOf(initial?.department ?: "") }
    var birthday by remember(keyBase) { mutableStateOf(initial?.birthday ?: "") }
    var anniversary by remember(keyBase) { mutableStateOf(initial?.anniversary ?: "") }
    var gender by remember(keyBase) { mutableStateOf(initial?.gender ?: "") }
    var phoneticGivenName by remember(keyBase) { mutableStateOf(initial?.phoneticGivenName ?: "") }
    var phoneticMiddleName by remember(keyBase) { mutableStateOf(initial?.phoneticMiddleName ?: "") }
    var phoneticFamilyName by remember(keyBase) { mutableStateOf(initial?.phoneticFamilyName ?: "") }
    var notes by remember(keyBase) { mutableStateOf(initial?.notes ?: "") }
    var starred by remember(keyBase) { mutableStateOf(initial?.starred ?: false) }
    val emails = remember(keyBase) {
        mutableStateListOf<EmailDraft>().apply {
            addAll(
                (initial?.emails ?: emptyList()).mapIndexed { i, e ->
                    EmailDraft(i + 1, e.label, e.value, e.primary || i == 0)
                },
            )
        }
    }
    val phones = remember(keyBase) {
        mutableStateListOf<PhoneDraft>().apply {
            addAll(
                (initial?.phones ?: emptyList()).mapIndexed { i, p ->
                    PhoneDraft(i + 1, p.label, p.value, p.primary || i == 0)
                },
            )
        }
    }
    val addresses = remember(keyBase) {
        mutableStateListOf<AddressDraft>().apply {
            addAll(
                (initial?.addresses ?: emptyList()).mapIndexed { i, a ->
                    AddressDraft(i + 1, a.label, a.street, a.city, a.region, a.postalCode, a.country, a.primary || i == 0)
                },
            )
        }
    }
    val urls = remember(keyBase) {
        mutableStateListOf<UrlDraft>().apply {
            addAll((initial?.urls ?: emptyList()).mapIndexed { i, u -> UrlDraft(i + 1, u.label, u.value) })
        }
    }
    val relations = remember(keyBase) {
        mutableStateListOf<RelDraft>().apply {
            addAll((initial?.relations ?: emptyList()).mapIndexed { i, r -> RelDraft(i + 1, r.label, r.name) })
        }
    }
    val dates = remember(keyBase) {
        mutableStateListOf<DateDraft>().apply {
            addAll((initial?.dates ?: emptyList()).mapIndexed { i, d -> DateDraft(i + 1, d.label, d.value) })
        }
    }
    val selectedLabels = remember(keyBase) {
        mutableStateListOf<String>().apply { addAll(initial?.labels?.map { it.id } ?: emptyList()) }
    }
    var keySeq by remember(keyBase) { mutableStateOf(100) }
    var error by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var photoBytes by remember(keyBase) { mutableStateOf<ByteArray?>(null) }
    var photoMime by remember(keyBase) { mutableStateOf("image/jpeg") }
    var removePhoto by remember(keyBase) { mutableStateOf(false) }

    val pickPhoto = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) {
            val bytes = runCatching {
                context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            }.getOrNull()
            when {
                bytes == null -> error = "Could not read that image."
                bytes.size > 3 * 1024 * 1024 -> error = "Photo must be 3 MB or smaller."
                else -> {
                    photoBytes = bytes
                    photoMime = context.contentResolver.getType(uri) ?: "image/jpeg"
                    removePhoto = false
                    error = null
                }
            }
        }
    }

    BackHandler { if (!busy) controller.closeEditor() }

    fun save() {
        if (busy) return
        val input = ContactInput(
            prefix = prefix.trim(),
            givenName = givenName.trim(),
            middleName = middleName.trim(),
            familyName = familyName.trim(),
            suffix = suffix.trim(),
            displayName = displayName.trim(),
            nickname = nickname.trim(),
            company = company.trim(),
            jobTitle = jobTitle.trim(),
            department = department.trim(),
            notes = notes.trim(),
            birthday = birthday.trim(),
            anniversary = anniversary.trim(),
            gender = gender.trim(),
            phoneticGivenName = phoneticGivenName.trim(),
            phoneticMiddleName = phoneticMiddleName.trim(),
            phoneticFamilyName = phoneticFamilyName.trim(),
            starred = starred,
            emails = emails
                .filter { it.value.isNotBlank() }
                .let { rows ->
                    val anyPrimary = rows.any { it.primary }
                    rows.mapIndexed { i, e ->
                        EmailInput(
                            e.label.trim().ifBlank { "other" },
                            e.value.trim(),
                            e.primary || (!anyPrimary && i == 0),
                        )
                    }
                },
            phones = phones
                .filter { it.value.isNotBlank() }
                .let { rows ->
                    val anyPrimary = rows.any { it.primary }
                    rows.mapIndexed { i, p ->
                        PhoneInput(
                            p.label.trim().ifBlank { "other" },
                            p.value.trim(),
                            p.primary || (!anyPrimary && i == 0),
                        )
                    }
                },
            addresses = addresses
                .filter { listOf(it.street, it.city, it.region, it.postalCode, it.country).any { v -> v.isNotBlank() } }
                .let { rows ->
                    val anyPrimary = rows.any { it.primary }
                    rows.mapIndexed { i, a ->
                        AddressInput(
                            label = a.label.trim().ifBlank { "other" },
                            street = a.street.trim(),
                            city = a.city.trim(),
                            region = a.region.trim(),
                            postalCode = a.postalCode.trim(),
                            country = a.country.trim(),
                            primary = a.primary || (!anyPrimary && i == 0),
                        )
                    }
                },
            urls = urls.filter { it.value.isNotBlank() }.map {
                UrlInput(it.label.trim().ifBlank { "website" }, it.value.trim())
            },
            relations = relations.filter { it.name.isNotBlank() }.map {
                RelationInput(it.label.trim().ifBlank { "relation" }, it.name.trim())
            },
            dates = dates.filter { it.value.isNotBlank() }.map {
                DateInput(it.label.trim().ifBlank { "date" }, it.value.trim())
            },
            labelIds = selectedLabels.toList(),
        )
        val hasIdentity = input.givenName.isNotBlank() || input.familyName.isNotBlank() ||
            input.displayName.isNotBlank() || input.company.isNotBlank() ||
            input.emails.isNotEmpty() || input.phones.isNotEmpty()
        if (!hasIdentity) {
            error = "Add a name, company, email or phone number."
            return
        }
        error = null
        busy = true
        val photoChange = when {
            photoBytes != null -> PhotoChange(photoBytes, photoMime, false)
            removePhoto -> PhotoChange(remove = true)
            else -> null
        }
        scope.launch {
            val err = controller.saveContact(input, base, photoChange)
            busy = false
            if (err != null) error = err
        }
    }

    Column(modifier = Modifier.fillMaxSize().background(colors.bg).imePadding()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CtInk)
                .statusBarsPadding()
                .padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { if (!busy) controller.closeEditor() }) {
                Icon(Icons.Default.Close, contentDescription = "Cancel", tint = CtPaperHi)
            }
            Box(Modifier.size(7.dp).background(CtLime))
            Spacer(Modifier.width(8.dp))
            Text(
                if (base == null) "NEW / CONTACT" else "EDIT / RECORD",
                color = CtLime,
                fontSize = 9.sp,
                fontFamily = CtMono,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.2.sp,
            )
            Spacer(Modifier.weight(1f))
            IconButton(onClick = { starred = !starred }) {
                Icon(
                    Icons.Default.Star,
                    contentDescription = if (starred) "Unstar" else "Star",
                    tint = if (starred) CtLime else CtPaperHi.copy(alpha = 0.7f),
                )
            }
            TextButton(onClick = { save() }, enabled = !busy) {
                Text(
                    if (busy) "Saving…" else "Save",
                    color = CtLime,
                    fontFamily = CtMono,
                    fontWeight = FontWeight.Bold,
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 14.dp)
                .padding(bottom = 28.dp),
        ) {
          androidx.compose.runtime.CompositionLocalProvider(LocalCt provides CtCard) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(CtCut)
                    .background(CtCard.bg)
                    .border(1.5.dp, CtCard.borderStrong, CtCut)
                    .padding(start = 18.dp, end = 14.dp, top = 16.dp, bottom = 18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
            error?.let { CtErrorBanner(it) }

            EditSection("Name") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CtTextField(prefix, { prefix = it }, "Prefix", modifier = Modifier.width(84.dp))
                    CtTextField(givenName, { givenName = it }, "First name", modifier = Modifier.weight(1f))
                }
                CtTextField(middleName, { middleName = it }, "Middle name")
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CtTextField(familyName, { familyName = it }, "Last name", modifier = Modifier.weight(1f))
                    CtTextField(suffix, { suffix = it }, "Suffix", modifier = Modifier.width(84.dp))
                }
                CtTextField(displayName, { displayName = it }, "Display name", placeholder = "Computed from names if empty")
                CtTextField(nickname, { nickname = it }, "Nickname")
            }

            EditSection("Photo") {
                val status = when {
                    photoBytes != null -> "New photo selected (${(photoBytes?.size ?: 0) / 1024} KB) — uploads on save"
                    removePhoto -> "Photo will be removed on save"
                    base?.hasPhoto == true -> "Current photo will be kept"
                    else -> "No photo"
                }
                Text(status, color = colors.textMuted, fontSize = 13.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = { pickPhoto.launch("image/*") }, enabled = !busy) {
                        Text("Choose photo", color = colors.accentStrong)
                    }
                    if (photoBytes != null || (base?.hasPhoto == true && !removePhoto)) {
                        TextButton(onClick = { photoBytes = null; removePhoto = true }) {
                            Text("Remove photo", color = colors.danger)
                        }
                    }
                }
            }

            EditSection("Email") {
                emails.forEachIndexed { index, draft ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        CtTextField(
                            draft.label,
                            { emails[index] = draft.copy(label = it) },
                            "Label",
                            modifier = Modifier.width(86.dp),
                        )
                        CtTextField(
                            draft.value,
                            { emails[index] = draft.copy(value = it) },
                            "Email",
                            keyboardType = KeyboardType.Email,
                            modifier = Modifier.weight(1f),
                        )
                        IconButton(onClick = {
                            for (i in emails.indices) {
                                emails[i] = emails[i].copy(primary = i == index)
                            }
                        }) {
                            Icon(
                                Icons.Default.Star,
                                contentDescription = if (draft.primary) "Primary email" else "Make primary email",
                                tint = if (draft.primary) CtAmber else colors.textSubtle,
                            )
                        }
                        IconButton(onClick = { emails.removeAt(index) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove email", tint = colors.textMuted)
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    emails.add(EmailDraft(keySeq, "home", "", primary = emails.none { it.primary }))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add email", color = colors.accentStrong)
                }
            }

            EditSection("Phone") {
                phones.forEachIndexed { index, draft ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        CtTextField(
                            draft.label,
                            { phones[index] = draft.copy(label = it) },
                            "Label",
                            modifier = Modifier.width(86.dp),
                        )
                        CtTextField(
                            draft.value,
                            { phones[index] = draft.copy(value = it) },
                            "Phone",
                            keyboardType = KeyboardType.Phone,
                            modifier = Modifier.weight(1f),
                        )
                        IconButton(onClick = {
                            for (i in phones.indices) {
                                phones[i] = phones[i].copy(primary = i == index)
                            }
                        }) {
                            Icon(
                                Icons.Default.Star,
                                contentDescription = if (draft.primary) "Primary phone" else "Make primary phone",
                                tint = if (draft.primary) CtAmber else colors.textSubtle,
                            )
                        }
                        IconButton(onClick = { phones.removeAt(index) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove phone", tint = colors.textMuted)
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    phones.add(PhoneDraft(keySeq, "mobile", "", primary = phones.none { it.primary }))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add phone", color = colors.accentStrong)
                }
            }

            EditSection("Company") {
                CtTextField(company, { company = it }, "Company")
                CtTextField(jobTitle, { jobTitle = it }, "Job title")
                CtTextField(department, { department = it }, "Department")
            }

            EditSection("Addresses") {
                addresses.forEachIndexed { index, draft ->
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CtTextField(draft.label, { addresses[index] = draft.copy(label = it) }, "Label", modifier = Modifier.width(86.dp))
                            CtTextField(draft.street, { addresses[index] = draft.copy(street = it) }, "Street", modifier = Modifier.weight(1f))
                            IconButton(onClick = {
                                for (i in addresses.indices) {
                                    addresses[i] = addresses[i].copy(primary = i == index)
                                }
                            }) {
                                Icon(
                                    Icons.Default.Star,
                                    contentDescription = if (draft.primary) "Primary address" else "Make primary address",
                                    tint = if (draft.primary) CtAmber else colors.textSubtle,
                                )
                            }
                            IconButton(onClick = { addresses.removeAt(index) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Remove address", tint = colors.textMuted)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CtTextField(draft.city, { addresses[index] = draft.copy(city = it) }, "City", modifier = Modifier.weight(1f))
                            CtTextField(draft.region, { addresses[index] = draft.copy(region = it) }, "Region", modifier = Modifier.weight(1f))
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            CtTextField(draft.postalCode, { addresses[index] = draft.copy(postalCode = it) }, "Postal code", modifier = Modifier.weight(1f))
                            CtTextField(draft.country, { addresses[index] = draft.copy(country = it) }, "Country", modifier = Modifier.weight(1f))
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    addresses.add(AddressDraft(keySeq, "home", "", "", "", "", "", primary = addresses.none { it.primary }))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add address", color = colors.accentStrong)
                }
            }

            EditSection("Websites") {
                urls.forEachIndexed { index, draft ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        CtTextField(draft.label, { urls[index] = draft.copy(label = it) }, "Label", modifier = Modifier.width(86.dp))
                        CtTextField(draft.value, { urls[index] = draft.copy(value = it) }, "URL", modifier = Modifier.weight(1f))
                        IconButton(onClick = { urls.removeAt(index) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove website", tint = colors.textMuted)
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    urls.add(UrlDraft(keySeq, "website", ""))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add website", color = colors.accentStrong)
                }
            }

            EditSection("Relations") {
                relations.forEachIndexed { index, draft ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        CtTextField(draft.label, { relations[index] = draft.copy(label = it) }, "Label", modifier = Modifier.width(86.dp))
                        CtTextField(draft.name, { relations[index] = draft.copy(name = it) }, "Name", modifier = Modifier.weight(1f))
                        IconButton(onClick = { relations.removeAt(index) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove relation", tint = colors.textMuted)
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    relations.add(RelDraft(keySeq, "friend", ""))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add relation", color = colors.accentStrong)
                }
            }

            EditSection("Details") {
                CtTextField(birthday, { birthday = it }, "Birthday", placeholder = "YYYY-MM-DD")
                CtTextField(anniversary, { anniversary = it }, "Anniversary", placeholder = "YYYY-MM-DD")
                CtTextField(gender, { gender = it }, "Gender (female / male / other)")
                CtTextField(phoneticGivenName, { phoneticGivenName = it }, "Phonetic first name")
                CtTextField(phoneticMiddleName, { phoneticMiddleName = it }, "Phonetic middle name")
                CtTextField(phoneticFamilyName, { phoneticFamilyName = it }, "Phonetic last name")
            }

            EditSection("Other dates") {
                dates.forEachIndexed { index, draft ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        CtTextField(
                            draft.label,
                            { dates[index] = draft.copy(label = it) },
                            "Label",
                            modifier = Modifier.width(100.dp),
                        )
                        CtTextField(
                            draft.value,
                            { dates[index] = draft.copy(value = it) },
                            "YYYY-MM-DD",
                            modifier = Modifier.weight(1f),
                        )
                        IconButton(onClick = { dates.removeAt(index) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Remove date", tint = colors.textMuted)
                        }
                    }
                }
                TextButton(onClick = {
                    keySeq += 1
                    dates.add(DateDraft(keySeq, "date", ""))
                }) {
                    Icon(Icons.Default.Add, contentDescription = null, tint = colors.accentStrong)
                    Spacer(Modifier.width(4.dp))
                    Text("Add date", color = colors.accentStrong)
                }
            }

            if (controller.labels.isNotEmpty()) {
                EditSection("Labels") {
                    controller.labels.forEach { label ->
                        val checked = selectedLabels.contains(label.id)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable {
                                    if (checked) selectedLabels.remove(label.id) else selectedLabels.add(label.id)
                                }
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Checkbox(
                                checked = checked,
                                onCheckedChange = {
                                    if (checked) selectedLabels.remove(label.id) else selectedLabels.add(label.id)
                                },
                                colors = CheckboxDefaults.colors(checkedColor = colors.accent),
                            )
                            Box(
                                Modifier
                                    .size(8.dp)
                                    .clip(RoundedCornerShape(1.dp))
                                    .background(Color(dev.xeroneon.contactsx.domain.ContactRules.parseHexColor(label.color))),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(label.name, color = colors.text, fontSize = 14.sp)
                        }
                    }
                }
            }

            EditSection("Notes") {
                CtTextField(
                    notes,
                    { notes = it },
                    "Notes",
                    singleLine = false,
                    minLines = 4,
                )
            }

            CtPrimaryButton(
                text = if (base == null) "Create contact" else "Save changes",
                onClick = { save() },
                busy = busy,
                modifier = Modifier.fillMaxWidth().height(48.dp),
            )
            }
          }
        }
    }
}

@Composable
private fun EditSection(title: String, content: @Composable () -> Unit) {
    val colors = LocalCt.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(1.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            title.uppercase(),
            color = colors.textMuted,
            fontSize = 9.sp,
            fontFamily = CtMono,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 1.sp,
        )
        content()
    }
}
