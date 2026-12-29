package dev.xeroneon.contactsx.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.AddressDto
import dev.xeroneon.contactsx.data.ContactDto
import dev.xeroneon.contactsx.data.EmailDto
import dev.xeroneon.contactsx.data.PhoneDto
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtAvatar
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.components.CtLabelPill
import dev.xeroneon.contactsx.ui.components.CtSectionCard
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.CtSans
import dev.xeroneon.contactsx.ui.theme.LocalCt
import kotlinx.coroutines.launch

@Composable
fun ContactDetailScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val contact = controller.detail
    var confirmDelete by remember(contact?.id) { mutableStateOf(false) }
    var deleteBusy by remember { mutableStateOf(false) }
    var actionError by remember { mutableStateOf<String?>(null) }
    val token = controller.currentToken

    BackHandler { controller.closeDetail() }

    if (controller.detailLoading && contact == null) {
        Box(
            modifier = Modifier.fillMaxSize().background(colors.bg),
            contentAlignment = Alignment.Center,
        ) {
            CircularProgressIndicator(color = colors.accentStrong)
        }
        return
    }
    if (contact == null) {
        Box(
            modifier = Modifier.fillMaxSize().background(colors.bg),
            contentAlignment = Alignment.Center,
        ) {
            Text("Contact not found", color = colors.textMuted)
        }
        return
    }

    fun dial(value: String) {
        runCatching {
            context.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:${Uri.encode(value)}")))
        }
    }

    fun mail(value: String) {
        runCatching {
            context.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:${Uri.encode(value)}")))
        }
    }

    fun openUrl(value: String) {
        runCatching {
            val url = if (value.startsWith("http")) value else "https://$value"
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    fun shareContact() {
        runCatching {
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/x-vcard"
                putExtra(Intent.EXTRA_SUBJECT, contact.displayName)
                putExtra(Intent.EXTRA_TEXT, ContactRules.toVcard(contact))
            }
            context.startActivity(Intent.createChooser(send, "Share contact"))
        }
    }

    Column(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller.closeDetail() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = colors.text)
            }
            Text("RECORD / CONTACT", color = colors.accent, fontSize = 9.sp, fontFamily = CtMono, fontWeight = FontWeight.SemiBold, letterSpacing = 1.2.sp)
            Spacer(Modifier.weight(1f))
            val readOnly = contact.sharedBy != null
            if (!readOnly) {
                IconButton(onClick = { controller.toggleStarContact(contact) }) {
                    Icon(
                        Icons.Default.Star,
                        contentDescription = if (contact.starred) "Unstar" else "Star",
                        tint = if (contact.starred) Color(0xFFFFB020) else colors.textMuted,
                    )
                }
            }
            IconButton(onClick = { shareContact() }) {
                Icon(Icons.Default.Share, contentDescription = "Share contact", tint = colors.textMuted)
            }
            if (!readOnly) {
                IconButton(onClick = { controller.startEdit(contact) }) {
                    Icon(Icons.Default.Edit, contentDescription = "Edit", tint = colors.textMuted)
                }
                IconButton(onClick = { confirmDelete = true }) {
                    Icon(Icons.Default.Delete, contentDescription = "Delete", tint = colors.textMuted)
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 14.dp)
                .padding(bottom = 24.dp),
        ) {
            CompositionLocalProvider(LocalCt provides CtCard) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(CtCut)
                    .background(CtCard.bg)
                    .border(1.5.dp, CtCard.borderStrong, CtCut)
                    .padding(start = 20.dp, end = 16.dp, top = 16.dp, bottom = 20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
            actionError?.let { CtErrorBanner(it) }
            contact.sharedBy?.let { owner ->
                Text(
                    "Shared by $owner — read only",
                    color = CtCard.textMuted,
                    fontSize = 11.sp,
                    fontFamily = CtMono,
                )
            }
            Column(
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                CtAvatar(
                    name = contact.displayName,
                    photoKey = if (contact.hasPhoto) "photo|${contact.id}|${contact.photoUpdatedAt}" else null,
                    loadPhoto = if (contact.hasPhoto && token != null) {
                        {
                            controller.apiClient().fetchPhoto(
                                controller.origin,
                                token,
                                contact.id,
                                contact.photoUpdatedAt,
                            )
                        }
                    } else {
                        null
                    },
                    size = 92.dp,
                )
                Spacer(Modifier.height(12.dp))
                Text(
                    contact.displayName.ifBlank { "Unnamed contact" },
                    color = CtCard.text,
                    fontSize = 28.sp,
                    lineHeight = 32.sp,
                    fontFamily = CtSans,
                    fontWeight = FontWeight.Black,
                    letterSpacing = (-0.5).sp,
                    textAlign = TextAlign.Center,
                )
                val role = listOf(contact.jobTitle, contact.company).filter { it.isNotBlank() }.joinToString(", ")
                if (role.isNotBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        if (contact.department.isNotBlank()) "$role · ${contact.department}" else role,
                        color = colors.textMuted,
                        fontSize = 13.sp,
                        textAlign = TextAlign.Center,
                    )
                }
                if (contact.labels.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        contact.labels.forEach { label -> CtLabelPill(label.name, label.color) }
                    }
                }
            }

            if (contact.emails.isNotEmpty()) {
                CtSectionCard("Email") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        contact.emails.forEach { email: EmailDto ->
                            DetailRow(
                                primary = email.value,
                                secondary = email.label + if (email.primary) " · primary" else "",
                                onClick = { mail(email.value) },
                            )
                        }
                    }
                }
            }
            if (contact.phones.isNotEmpty()) {
                CtSectionCard("Phone") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        contact.phones.forEach { phone: PhoneDto ->
                            DetailRow(
                                primary = phone.value,
                                secondary = phone.label + if (phone.primary) " · primary" else "",
                                onClick = { dial(phone.value) },
                            )
                        }
                    }
                }
            }
            if (contact.company.isNotBlank() || contact.jobTitle.isNotBlank() || contact.department.isNotBlank()) {
                CtSectionCard("Work") {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        if (contact.company.isNotBlank()) DetailText(contact.company, "Company")
                        if (contact.jobTitle.isNotBlank()) DetailText(contact.jobTitle, "Title")
                        if (contact.department.isNotBlank()) DetailText(contact.department, "Department")
                    }
                }
            }
            if (contact.addresses.isNotEmpty()) {
                CtSectionCard("Address") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        contact.addresses.forEach { a: AddressDto ->
                            val line = listOf(
                                a.street,
                                a.city,
                                listOf(a.region, a.postalCode).filter { it.isNotBlank() }.joinToString(" "),
                                a.country,
                            ).filter { it.isNotBlank() }.joinToString(", ")
                            DetailRow(
                                primary = line.ifBlank { "Address" },
                                secondary = a.label + if (a.primary) " · primary" else "",
                            )
                        }
                    }
                }
            }
            if (contact.urls.isNotEmpty()) {
                CtSectionCard("Websites") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        contact.urls.forEach { url ->
                            DetailRow(
                                primary = url.value,
                                secondary = url.label,
                                onClick = { openUrl(url.value) },
                            )
                        }
                    }
                }
            }
            if (contact.relations.isNotEmpty()) {
                CtSectionCard("Relations") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        contact.relations.forEach { rel ->
                            DetailText(rel.name, rel.label)
                        }
                    }
                }
            }
            if (contact.birthday.isNotBlank() || contact.anniversary.isNotBlank() || contact.nickname.isNotBlank() || contact.dates.isNotEmpty() || contact.gender.isNotBlank() || contact.phoneticGivenName.isNotBlank() || contact.phoneticFamilyName.isNotBlank()) {
                CtSectionCard("Details") {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (contact.birthday.isNotBlank()) DetailText(contact.birthday, "Birthday")
                        if (contact.anniversary.isNotBlank()) DetailText(contact.anniversary, "Anniversary")
                        if (contact.nickname.isNotBlank()) DetailText(contact.nickname, "Nickname")
                        contact.dates.forEach { d -> DetailText(d.value, d.label) }
                        if (contact.gender.isNotBlank()) DetailText(contact.gender, "Gender")
                        val phonetics = listOf(contact.phoneticGivenName, contact.phoneticMiddleName, contact.phoneticFamilyName)
                            .filter { it.isNotBlank() }.joinToString(" ")
                        if (phonetics.isNotBlank()) DetailText(phonetics, "Phonetic")
                    }
                }
            }
            if (contact.notes.isNotBlank()) {
                CtSectionCard("Notes") {
                    Text(contact.notes, color = CtCard.text, fontSize = 14.sp, lineHeight = 21.sp)
                }
            }
            }
            }
        }
    }

    if (confirmDelete) {
        AlertDialog(
            onDismissRequest = { if (!deleteBusy) confirmDelete = false },
            title = { Text("Delete contact?") },
            text = { Text("${contact.displayName} will be permanently deleted.") },
            confirmButton = {
                TextButton(
                    enabled = !deleteBusy,
                    onClick = {
                        deleteBusy = true
                        scope.launch {
                            val err = controller.deleteContact(contact.id)
                            deleteBusy = false
                            confirmDelete = false
                            if (err != null) actionError = err
                        }
                    },
                ) {
                    Text("Delete", color = colors.danger)
                }
            },
            dismissButton = {
                TextButton(enabled = !deleteBusy, onClick = { confirmDelete = false }) { Text("Cancel") }
            },
            containerColor = CtCard.bg,
            titleContentColor = CtCard.text,
            textContentColor = CtCard.textMuted,
        )
    }
}

@Composable
private fun DetailRow(primary: String, secondary: String, onClick: (() -> Unit)? = null) {
    val colors = LocalCt.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(primary, color = colors.text, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold)
            if (secondary.isNotBlank()) {
                Text(secondary.uppercase(), color = colors.textMuted, fontSize = 8.5.sp, fontFamily = CtMono, letterSpacing = 0.6.sp)
            }
        }
    }
}

@Composable
private fun DetailText(value: String, label: String) {
    val colors = LocalCt.current
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp)) {
        Text(value, color = colors.text, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold)
        Text(label.uppercase(), color = colors.textMuted, fontSize = 8.5.sp, fontFamily = CtMono, letterSpacing = 0.6.sp)
    }
}
