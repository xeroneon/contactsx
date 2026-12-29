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
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.AddressDto
import dev.xeroneon.contactsx.data.ApiResult
import dev.xeroneon.contactsx.data.ContactEventDto
import dev.xeroneon.contactsx.data.ContactDto
import dev.xeroneon.contactsx.data.EmailDto
import dev.xeroneon.contactsx.data.PhoneDto
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtAvatar
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.components.CtLabelPill
import dev.xeroneon.contactsx.ui.theme.CtAmber
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtMint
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

    val readOnly = contact.sharedBy != null
    var events by remember(contact.id) { mutableStateOf<List<ContactEventDto>?>(null) }
    var eventsError by remember(contact.id) { mutableStateOf(false) }
    LaunchedEffect(contact.id, readOnly, token) {
        if (!readOnly && token != null) {
            when (val res = controller.apiClient().getContactEvents(controller.origin, token, contact.id)) {
                is ApiResult.Ok -> events = res.value.events
                is ApiResult.Err -> eventsError = true
            }
        }
    }
    val primaryEmail = contact.emails.firstOrNull { it.primary } ?: contact.emails.firstOrNull()
    val primaryPhone = contact.phones.firstOrNull { it.primary } ?: contact.phones.firstOrNull()

    Column(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 4.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller.closeDetail() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = colors.text)
            }
            Column {
                Text(
                    "CONTACT / CARD",
                    color = colors.accent,
                    fontSize = 9.sp,
                    fontFamily = CtMono,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 1.2.sp,
                )
                Text(
                    "DIRECTORY RECORD",
                    color = colors.textSubtle,
                    fontSize = 8.sp,
                    fontFamily = CtMono,
                    letterSpacing = 1.sp,
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 12.dp)
                .padding(top = 4.dp, bottom = 22.dp),
        ) {
            CompositionLocalProvider(LocalCt provides CtCard) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(end = 6.dp, bottom = 6.dp),
                ) {
                    // Mint hard offset shadow behind the record card.
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .offset(x = 6.dp, y = 6.dp)
                            .clip(CtCut)
                            .background(CtMint),
                    )
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(CtCut)
                            .background(CtCard.bg)
                            .drawBehind {
                                val radius = 1.4.dp.toPx()
                                val step = 46.dp.toPx()
                                val x = 11.dp.toPx()
                                var y = 36.dp.toPx()
                                while (y < size.height - 24.dp.toPx()) {
                                    drawCircle(
                                        color = Color(0xFF0B1614).copy(alpha = 0.55f),
                                        radius = radius,
                                        center = Offset(x, y),
                                    )
                                    y += step
                                }
                            }
                            .border(1.5.dp, CtCard.borderStrong, CtCut)
                            .padding(start = 26.dp, end = 15.dp, top = 13.dp, bottom = 24.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                "RECORD / ${contact.id.takeLast(4).uppercase()}",
                                color = CtCard.accentStrong,
                                fontSize = 9.sp,
                                fontFamily = CtMono,
                                fontWeight = FontWeight.SemiBold,
                                letterSpacing = 1.1.sp,
                            )
                            Spacer(Modifier.weight(1f))
                            if (!readOnly) {
                                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                    CardActionButton(
                                        icon = Icons.Default.Star,
                                        description = if (contact.starred) "Unstar" else "Star",
                                        tint = if (contact.starred) CtCard.text else CtCard.textMuted,
                                        background = if (contact.starred) CtAmber else CtCard.surface,
                                        onClick = { controller.toggleStarContact(contact) },
                                    )
                                    CardActionButton(
                                        icon = Icons.Default.Edit,
                                        description = "Edit",
                                        onClick = { controller.startEdit(contact) },
                                    )
                                    CardActionButton(
                                        icon = Icons.Default.Delete,
                                        description = "Delete",
                                        tint = CtCard.danger,
                                        onClick = { confirmDelete = true },
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(12.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(15.dp),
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
                                size = 86.dp,
                            )
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    contact.displayName.ifBlank { "Unnamed contact" },
                                    color = CtCard.text,
                                    fontSize = 26.sp,
                                    lineHeight = 29.sp,
                                    fontFamily = CtSans,
                                    fontWeight = FontWeight.Black,
                                    letterSpacing = (-0.5).sp,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                val role = listOf(contact.jobTitle, contact.company)
                                    .filter { it.isNotBlank() }
                                    .joinToString(", ")
                                if (role.isNotBlank()) {
                                    Text(
                                        role,
                                        color = CtCard.textMuted,
                                        fontSize = 12.5.sp,
                                        lineHeight = 17.sp,
                                        fontWeight = FontWeight.Medium,
                                        modifier = Modifier.padding(top = 4.dp),
                                    )
                                }
                                if (contact.labels.isNotEmpty()) {
                                    Row(
                                        modifier = Modifier
                                            .padding(top = 9.dp)
                                            .horizontalScroll(rememberScrollState()),
                                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    ) {
                                        contact.labels.forEach { label -> CtLabelPill(label.name, label.color) }
                                    }
                                }
                            }
                        }

                        contact.sharedBy?.let { owner ->
                            Spacer(Modifier.height(12.dp))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(1.dp))
                                    .background(CtCard.surface)
                                    .border(1.dp, CtCard.border, RoundedCornerShape(1.dp))
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    "SHARED BY $owner — READ ONLY",
                                    color = CtCard.textMuted,
                                    fontSize = 8.5.sp,
                                    fontFamily = CtMono,
                                    letterSpacing = 0.6.sp,
                                )
                            }
                        }

                        actionError?.let { err ->
                            Spacer(Modifier.height(10.dp))
                            CtErrorBanner(err)
                        }

                        Spacer(Modifier.height(14.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            if (primaryEmail != null) {
                                QuickAction(
                                    label = "Email",
                                    symbol = "✉",
                                    primary = true,
                                    modifier = Modifier.weight(1f),
                                    onClick = { mail(primaryEmail.value) },
                                )
                            }
                            if (primaryPhone != null) {
                                QuickAction(
                                    label = "Call",
                                    symbol = "☎",
                                    primary = primaryEmail == null,
                                    modifier = Modifier.weight(1f),
                                    onClick = { dial(primaryPhone.value) },
                                )
                            }
                            QuickAction(
                                label = "Share",
                                symbol = "↗",
                                primary = primaryEmail == null && primaryPhone == null,
                                modifier = Modifier.weight(1f),
                                onClick = { shareContact() },
                            )
                        }

                        if (contact.emails.isNotEmpty()) {
                            RecordSection("Email") {
                                contact.emails.forEach { email: EmailDto ->
                                    ActionRow(
                                        primary = email.value,
                                        meta = email.label + if (email.primary) " · primary" else "",
                                        action = "Mail",
                                        onClick = { mail(email.value) },
                                    )
                                }
                            }
                        }

                        if (contact.phones.isNotEmpty()) {
                            RecordSection("Phone") {
                                contact.phones.forEach { phone: PhoneDto ->
                                    ActionRow(
                                        primary = phone.value,
                                        meta = phone.label + if (phone.primary) " · primary" else "",
                                        action = "Call",
                                        onClick = { dial(phone.value) },
                                    )
                                }
                            }
                        }

                        val workItems = buildList {
                            if (contact.company.isNotBlank()) add("Company" to contact.company)
                            if (contact.jobTitle.isNotBlank()) add("Title" to contact.jobTitle)
                            if (contact.department.isNotBlank()) add("Department" to contact.department)
                        }
                        if (workItems.isNotEmpty()) {
                            RecordSection("Work") { InfoGrid(workItems) }
                        }

                        if (contact.addresses.isNotEmpty()) {
                            RecordSection("Address") {
                                contact.addresses.forEach { a: AddressDto ->
                                    val line = listOf(
                                        a.street,
                                        a.city,
                                        listOf(a.region, a.postalCode).filter { it.isNotBlank() }.joinToString(" "),
                                        a.country,
                                    ).filter { it.isNotBlank() }.joinToString(", ")
                                    ActionRow(
                                        primary = line.ifBlank { "Address" },
                                        meta = a.label + if (a.primary) " · primary" else "",
                                    )
                                }
                            }
                        }

                        if (contact.urls.isNotEmpty()) {
                            RecordSection("Websites") {
                                contact.urls.forEach { url ->
                                    ActionRow(
                                        primary = url.value,
                                        meta = url.label,
                                        action = "Open",
                                        onClick = { openUrl(url.value) },
                                    )
                                }
                            }
                        }

                        if (contact.relations.isNotEmpty()) {
                            RecordSection("Relations") {
                                contact.relations.forEach { rel ->
                                    ActionRow(primary = rel.name, meta = rel.label)
                                }
                            }
                        }

                        val detailItems = buildList {
                            if (contact.birthday.isNotBlank()) add("Birthday" to contact.birthday)
                            if (contact.anniversary.isNotBlank()) add("Anniversary" to contact.anniversary)
                            if (contact.nickname.isNotBlank()) add("Nickname" to contact.nickname)
                            contact.dates.forEach { d -> add(d.label to d.value) }
                            if (contact.gender.isNotBlank()) add("Gender" to contact.gender)
                            val phonetics = listOf(
                                contact.phoneticGivenName,
                                contact.phoneticMiddleName,
                                contact.phoneticFamilyName,
                            ).filter { it.isNotBlank() }.joinToString(" ")
                            if (phonetics.isNotBlank()) add("Phonetic" to phonetics)
                        }
                        if (detailItems.isNotEmpty()) {
                            RecordSection("Details") { InfoGrid(detailItems) }
                        }

                        if (contact.notes.isNotBlank()) {
                            RecordSection("Notes") {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(1.dp))
                                        .background(CtCard.surface)
                                        .border(1.dp, CtCard.border, RoundedCornerShape(1.dp))
                                        .padding(12.dp),
                                ) {
                                    Text(
                                        contact.notes,
                                        color = CtCard.text,
                                        fontSize = 13.5.sp,
                                        lineHeight = 20.sp,
                                    )
                                }
                            }
                        }

                        if (!readOnly) {
                            RecordSection("Activity") {
                                when {
                                    eventsError -> Text(
                                        "Could not load activity.",
                                        color = CtCard.textMuted,
                                        fontSize = 12.sp,
                                        fontFamily = CtMono,
                                    )
                                    events == null -> Text(
                                        "Loading activity…",
                                        color = CtCard.textMuted,
                                        fontSize = 12.sp,
                                        fontFamily = CtMono,
                                    )
                                    events.isNullOrEmpty() -> Text(
                                        "No activity recorded yet.",
                                        color = CtCard.textMuted,
                                        fontSize = 12.sp,
                                        fontFamily = CtMono,
                                    )
                                    else -> events!!.forEachIndexed { idx, ev ->
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(vertical = 7.dp),
                                            verticalAlignment = Alignment.Top,
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .padding(top = 5.dp)
                                                    .size(5.dp)
                                                    .background(CtCard.accentStrong),
                                            )
                                            Spacer(Modifier.width(9.dp))
                                            Column(modifier = Modifier.weight(1f)) {
                                                Text(
                                                    ev.note ?: ev.action,
                                                    color = CtCard.text,
                                                    fontSize = 12.5.sp,
                                                    fontWeight = FontWeight.Medium,
                                                )
                                                Text(
                                                    "${ev.actorName ?: ev.actorEmail ?: "system"} · " +
                                                        ev.createdAt.take(16).replace('T', ' '),
                                                    color = CtCard.textMuted,
                                                    fontSize = 8.5.sp,
                                                    fontFamily = CtMono,
                                                    letterSpacing = 0.4.sp,
                                                    modifier = Modifier.padding(top = 2.dp),
                                                )
                                            }
                                        }
                                        if (idx < events!!.lastIndex) {
                                            Box(
                                                Modifier
                                                    .fillMaxWidth()
                                                    .height(1.dp)
                                                    .background(CtCard.border.copy(alpha = 0.5f)),
                                            )
                                        }
                                    }
                                }
                            }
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
private fun CardActionButton(
    icon: ImageVector,
    description: String,
    tint: Color = CtCard.textMuted,
    background: Color = CtCard.surface,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(34.dp)
            .clip(RoundedCornerShape(1.dp))
            .background(background)
            .border(1.dp, CtCard.borderStrong, RoundedCornerShape(1.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = description, tint = tint, modifier = Modifier.size(18.dp))
    }
}

@Composable
private fun QuickAction(
    label: String,
    symbol: String,
    primary: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val background = if (primary) CtMint else CtCard.surface
    val foreground = if (primary) CtCard.onAccent else CtCard.text
    Box(
        modifier = modifier
            .height(46.dp)
            .clip(RoundedCornerShape(1.dp))
            .background(background)
            .border(1.dp, CtCard.borderStrong, RoundedCornerShape(1.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(symbol, color = foreground, fontSize = 16.sp)
            Text(
                label.uppercase(),
                color = foreground,
                fontSize = 10.sp,
                fontFamily = CtMono,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 0.5.sp,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun RecordSection(
    title: String,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 10.dp),
    ) {
        Box(
            Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(CtCard.border),
        )
        Spacer(Modifier.height(11.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                Modifier
                    .size(5.dp)
                    .background(CtCard.accentStrong),
            )
            Spacer(Modifier.width(7.dp))
            Text(
                title.uppercase(),
                color = CtCard.textMuted,
                fontSize = 9.sp,
                fontFamily = CtMono,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 1.1.sp,
            )
        }
        Spacer(Modifier.height(4.dp))
        Column(content = content)
    }
}

@Composable
private fun ActionRow(
    primary: String,
    meta: String,
    action: String? = null,
    onClick: (() -> Unit)? = null,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (onClick != null) {
                    Modifier
                        .clip(RoundedCornerShape(1.dp))
                        .clickable(onClick = onClick)
                } else {
                    Modifier
                },
            )
            .padding(vertical = 9.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                primary,
                color = CtCard.text,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                lineHeight = 19.sp,
            )
            if (meta.isNotBlank()) {
                Text(
                    meta.uppercase(),
                    color = CtCard.textMuted,
                    fontSize = 8.5.sp,
                    fontFamily = CtMono,
                    letterSpacing = 0.5.sp,
                    modifier = Modifier.padding(top = 2.dp),
                )
            }
        }
        if (action != null) {
            Box(
                modifier = Modifier
                    .border(1.dp, CtCard.borderStrong, RoundedCornerShape(1.dp))
                    .padding(horizontal = 8.dp, vertical = 5.dp),
            ) {
                Text(
                    action.uppercase(),
                    color = CtCard.accentStrong,
                    fontSize = 8.5.sp,
                    fontFamily = CtMono,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = 0.5.sp,
                )
            }
        }
    }
}

@Composable
private fun InfoGrid(items: List<Pair<String, String>>) {
    Column {
        items.chunked(2).forEach { row ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                row.forEach { (label, value) ->
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .padding(vertical = 9.dp),
                    ) {
                        Text(
                            label.uppercase(),
                            color = CtCard.textMuted,
                            fontSize = 8.5.sp,
                            fontFamily = CtMono,
                            letterSpacing = 0.6.sp,
                        )
                        Text(
                            value,
                            color = CtCard.text,
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            lineHeight = 18.sp,
                            modifier = Modifier.padding(top = 2.dp),
                        )
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
    }
}
