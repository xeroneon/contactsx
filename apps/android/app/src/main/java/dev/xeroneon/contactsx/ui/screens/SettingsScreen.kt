package dev.xeroneon.contactsx.ui.screens

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import android.os.Build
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
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.ApiResult
import dev.xeroneon.contactsx.data.LabelDto
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtOutlineButton
import dev.xeroneon.contactsx.ui.components.CtTextField
import dev.xeroneon.contactsx.ui.components.LogoMark
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.LocalCt
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val scope = rememberCoroutineScope()
    val clipboard = LocalClipboardManager.current
    var newLabelName by remember { mutableStateOf("") }
    var labelError by remember { mutableStateOf<String?>(null) }
    var pendingDeleteLabel by remember { mutableStateOf<LabelDto?>(null) }
    var editingLabel by remember { mutableStateOf<LabelDto?>(null) }
    var editLabelName by remember { mutableStateOf("") }
    var editLabelColor by remember { mutableStateOf("#14b8a6") }
    var copied by remember { mutableStateOf(false) }
    var currentPassword by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var showCurrentPassword by remember { mutableStateOf(false) }
    var showNewPassword by remember { mutableStateOf(false) }
    var pwBusy by remember { mutableStateOf(false) }
    var pwError by remember { mutableStateOf<String?>(null) }
    var pwNotice by remember { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    var importBusy by remember { mutableStateOf(false) }
    var exportBusy by remember { mutableStateOf(false) }
    var ioNotice by remember { mutableStateOf<String?>(null) }
    var ioError by remember { mutableStateOf<String?>(null) }

    fun writeExport(uri: android.net.Uri, format: String) {
        val t = controller.currentToken
        if (t == null) {
            ioError = "Not signed in."
            return
        }
        ioNotice = null
        ioError = null
        scope.launch {
            exportBusy = true
            when (val res = controller.apiClient().exportContacts(controller.origin, t, format)) {
                is ApiResult.Ok -> {
                    val written = runCatching {
                        val out = context.contentResolver.openOutputStream(uri)
                            ?: throw IllegalStateException("Could not open the destination file.")
                        out.use { it.write(res.value) }
                    }
                    if (written.isSuccess) {
                        ioNotice = "Exported ${res.value.size / 1024} KB."
                    } else {
                        ioError = written.exceptionOrNull()?.message ?: "Could not write the export file."
                    }
                }
                is ApiResult.Err -> {
                    if (res.status == 401) controller.signOut() else ioError = res.message
                }
            }
            exportBusy = false
        }
    }

    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) {
            ioNotice = null
            ioError = null
            val bytes = runCatching {
                context.contentResolver.openInputStream(uri)?.use { input ->
                    val buf = input.readBytes()
                    buf
                }
            }.getOrNull()
            when {
                bytes == null -> ioError = "Could not read that file."
                bytes.size > 8 * 1024 * 1024 -> ioError = "Import file must be 8 MB or smaller."
                bytes.isEmpty() -> ioError = "That file is empty."
                else -> {
                    val text = bytes.decodeToString()
                    if (text.isBlank()) {
                        ioError = "That file is empty."
                    } else {
                        val format = ContactRules.detectImportFormat(text)
                        scope.launch {
                            importBusy = true
                            when (val res = controller.importContacts(format, text)) {
                                is ApiResult.Ok -> {
                                    ioNotice = buildString {
                                        append("Imported ${res.value.imported} new contact")
                                        if (res.value.imported != 1) append("s")
                                        append(", merged ${res.value.merged}")
                                        if (res.value.skipped > 0) append(", skipped ${res.value.skipped}")
                                        append(".")
                                        if (res.value.labelsCreated.isNotEmpty()) {
                                            append(" Labels created: ${res.value.labelsCreated.joinToString(", ")}.")
                                        }
                                    }
                                }
                                is ApiResult.Err -> {
                                    if (res.status == 401) controller.signOut() else ioError = res.message
                                }
                            }
                            importBusy = false
                        }
                    }
                }
            }
        }
    }
    val exportVcardLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("text/vcard"),
    ) { uri -> if (uri != null) writeExport(uri, "vcard") }
    val exportCsvLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("text/csv"),
    ) { uri -> if (uri != null) writeExport(uri, "google_csv") }

    BackHandler { controller.closeSettings() }
    LaunchedEffect(Unit) {
        controller.loadCalendarFeed()
        controller.refreshSessions()
    }

    Column(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller.closeSettings() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = colors.text)
            }
            Text("SETTINGS / SYSTEM", color = colors.accent, fontSize = 9.sp, fontFamily = CtMono, fontWeight = FontWeight.SemiBold, letterSpacing = 1.2.sp)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = 14.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SettingsCard("Account") {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    LogoMark(40.dp)
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            controller.user?.displayName?.ifBlank { controller.user?.email } ?: "Signed in",
                            color = colors.text,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            controller.user?.email ?: controller.email,
                            color = colors.textMuted,
                            fontSize = 12.5.sp,
                        )
                        Text(controller.origin, color = colors.textSubtle, fontSize = 12.sp)
                    }
                }
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                SettingsCard("Appearance") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(1.dp))
                            .background(colors.surfaceRaised)
                            .clickable { controller.updateDynamicAccent(!controller.dynamicAccent) }
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Material You accent", color = colors.text, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                            Text(
                                "Use your wallpaper colour for the lime accent; paper and ink stay Paper Signal.",
                                color = colors.textMuted,
                                fontSize = 12.sp,
                            )
                        }
                        Spacer(Modifier.width(8.dp))
                        Text(
                            if (controller.dynamicAccent) "On" else "Off",
                            color = colors.accentStrong,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
            }

            SettingsCard("Data") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(1.dp))
                        .background(colors.surfaceRaised)
                        .clickable { controller.openTrash() }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Trash", color = colors.text, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                        Text(
                            "Restore or permanently delete removed contacts (kept 30 days)",
                            color = colors.textMuted,
                            fontSize = 12.sp,
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Text("Open", color = colors.accentStrong, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(1.dp))
                        .background(colors.surfaceRaised)
                        .clickable { controller.openMerge() }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Merge duplicates", color = colors.text, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                        Text(
                            "Review contacts sharing an email, phone or name and merge them",
                            color = colors.textMuted,
                            fontSize = 12.sp,
                        )
                    }
                    Spacer(Modifier.width(8.dp))
                    Text("Open", color = colors.accentStrong, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            SettingsCard("Import & export") {
                Text(
                    "Import a vCard (.vcf) or Google Contacts CSV; existing contacts are merged by email or phone. Export the whole address book as vCard or Google CSV.",
                    color = colors.textMuted,
                    fontSize = 13.sp,
                )
                ioError?.let { Text(it, color = colors.danger, fontSize = 12.5.sp) }
                ioNotice?.let { Text(it, color = colors.success, fontSize = 12.5.sp) }
                CtOutlineButton(
                    text = if (importBusy) "Importing…" else "Import contacts (.vcf / Google CSV)",
                    enabled = !importBusy && !exportBusy,
                    onClick = { importLauncher.launch(arrayOf("*/*")) },
                    modifier = Modifier.fillMaxWidth(),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    CtOutlineButton(
                        text = if (exportBusy) "Exporting…" else "Export vCard",
                        enabled = !importBusy && !exportBusy,
                        onClick = { exportVcardLauncher.launch("contacts.vcf") },
                        modifier = Modifier.weight(1f),
                    )
                    CtOutlineButton(
                        text = "Export CSV",
                        enabled = !importBusy && !exportBusy,
                        onClick = { exportCsvLauncher.launch("contacts-google.csv") },
                        modifier = Modifier.weight(1f),
                    )
                }
            }

            SettingsCard("Labels") {
                controller.labels.forEach { label ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(1.dp))
                            .clickable {
                                editingLabel = label
                                editLabelName = label.name
                                editLabelColor = label.color
                                labelError = null
                            }
                            .padding(vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(Color(ContactRules.parseHexColor(label.color))),
                        )
                        Spacer(Modifier.width(9.dp))
                        Text(label.name, color = colors.text, fontSize = 14.sp, modifier = Modifier.weight(1f))
                        Text("${label.contactCount}", color = colors.textSubtle, fontSize = 12.sp)
                        IconButton(onClick = { pendingDeleteLabel = label }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete label", tint = colors.textMuted)
                        }
                    }
                }
                if (controller.labels.isEmpty()) {
                    Text("No labels yet", color = colors.textMuted, fontSize = 13.sp)
                }
                labelError?.let { Text(it, color = colors.danger, fontSize = 12.sp) }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(modifier = Modifier.weight(1f)) {
                        CtTextField(
                            value = newLabelName,
                            onValueChange = { newLabelName = it },
                            label = "New label",
                        )
                    }
                    TextButton(
                        onClick = {
                            scope.launch {
                                val err = controller.addLabel(newLabelName)
                                if (err == null) {
                                    newLabelName = ""
                                    labelError = null
                                } else {
                                    labelError = err
                                }
                            }
                        },
                    ) {
                        Text("Add", color = colors.accentStrong, fontWeight = FontWeight.SemiBold)
                    }
                }
            }

            SettingsCard("Calendar feed") {
                Text(
                    "Subscribe from CalendarX or any calendar app to see birthdays and anniversaries.",
                    color = colors.textMuted,
                    fontSize = 13.sp,
                )
                val url = controller.feedUrl
                if (url != null) {
                    Text(url, color = colors.textSubtle, fontSize = 11.5.sp)
                    Text(
                        "Keep this URL private — anyone with it can read those dates.",
                        color = colors.textSubtle,
                        fontSize = 11.5.sp,
                    )
                    CtOutlineButton(
                        text = if (copied) "Copied" else "Copy feed URL",
                        onClick = {
                            clipboard.setText(AnnotatedString(url))
                            copied = true
                        },
                        modifier = Modifier.fillMaxWidth(),
                    )
                } else {
                    Text("Loading feed URL…", color = colors.textMuted, fontSize = 12.5.sp)
                }
            }

            SettingsCard("Devices & sessions") {
                if (controller.sessionsLoading && controller.sessions.isEmpty()) {
                    Text("Loading sessions…", color = colors.textMuted, fontSize = 13.sp)
                }
                if (controller.sessions.isEmpty() && !controller.sessionsLoading) {
                    Text("No active sessions", color = colors.textMuted, fontSize = 13.sp)
                }
                controller.sessions.forEach { session ->
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                session.deviceName?.takeIf { it.isNotBlank() }
                                    ?: if (session.kind == "device") "Android device" else "Browser session",
                                color = colors.text,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                "${session.kind} · last used ${formatSessionTime(session.lastUsedAt)}",
                                color = colors.textMuted,
                                fontSize = 12.sp,
                            )
                        }
                        if (session.current) {
                            Text("This device", color = colors.accentStrong, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        } else {
                            TextButton(onClick = { controller.revokeSession(session.id) }) {
                                Text("Sign out", color = colors.danger, fontSize = 13.sp)
                            }
                        }
                    }
                }
                if (controller.sessions.size > 1) {
                    Spacer(Modifier.height(2.dp))
                    CtOutlineButton(
                        text = "Sign out other devices",
                        onClick = { controller.revokeOtherSessions() },
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }

            SettingsCard("Change password") {
                CtTextField(
                    value = currentPassword,
                    onValueChange = { currentPassword = it },
                    label = "Current password",
                    password = true,
                    passwordVisible = showCurrentPassword,
                    onTogglePassword = { showCurrentPassword = !showCurrentPassword },
                )
                CtTextField(
                    value = newPassword,
                    onValueChange = { newPassword = it },
                    label = "New password (min 8 characters)",
                    password = true,
                    passwordVisible = showNewPassword,
                    onTogglePassword = { showNewPassword = !showNewPassword },
                )
                CtTextField(
                    value = confirmPassword,
                    onValueChange = { confirmPassword = it },
                    label = "Confirm new password",
                    password = true,
                    passwordVisible = showNewPassword,
                    onTogglePassword = { showNewPassword = !showNewPassword },
                )
                pwError?.let { Text(it, color = colors.danger, fontSize = 12.5.sp) }
                pwNotice?.let { Text(it, color = colors.success, fontSize = 12.5.sp) }
                CtOutlineButton(
                    text = if (pwBusy) "Changing…" else "Change password",
                    enabled = !pwBusy,
                    onClick = {
                        pwError = null
                        pwNotice = null
                        when {
                            currentPassword.isEmpty() -> pwError = "Enter your current password."
                            newPassword.length < 8 -> pwError = "New password must be at least 8 characters."
                            newPassword != confirmPassword -> pwError = "New passwords do not match."
                            else -> scope.launch {
                                pwBusy = true
                                val err = controller.changePassword(currentPassword, newPassword)
                                pwBusy = false
                                if (err != null) {
                                    pwError = err
                                } else {
                                    pwNotice = "Password changed. Other devices were signed out."
                                    currentPassword = ""
                                    newPassword = ""
                                    confirmPassword = ""
                                }
                            }
                        }
                    },
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            SettingsCard("Sync & cache") {
                Text(
                    "${controller.contacts.size} contacts in the current view · ${controller.total} total",
                    color = colors.textMuted,
                    fontSize = 13.sp,
                )
                Text(
                    "Offline cache: ${formatBytes(controller.cachedBytes())}",
                    color = colors.textMuted,
                    fontSize = 13.sp,
                )
                Spacer(Modifier.height(4.dp))
                CtOutlineButton(
                    text = "Refresh contacts",
                    onClick = { controller.refresh() },
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            CtOutlineButton(
                text = "Sign out",
                onClick = { controller.signOut() },
                modifier = Modifier.fillMaxWidth().height(48.dp),
            )

            Text(
                "ContactsX Android ${ContactsXController.APP_VERSION} · Paper Signal",
                color = colors.textSubtle,
                fontSize = 12.sp,
                modifier = Modifier.padding(top = 4.dp),
            )
        }
    }

    editingLabel?.let { label ->
        val palette = listOf("#14b8a6", "#0ea5e9", "#6366f1", "#8b5cf6", "#ec4899", "#f97316", "#eab308", "#22c55e")
        AlertDialog(
            onDismissRequest = { editingLabel = null },
            title = { Text("Edit label") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    CtTextField(
                        value = editLabelName,
                        onValueChange = { editLabelName = it },
                        label = "Label name",
                    )
                    Text("Color", color = colors.textMuted, fontSize = 12.5.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        palette.forEach { hex ->
                            val selected = editLabelColor.equals(hex, ignoreCase = true)
                            Box(
                                modifier = Modifier
                                    .size(if (selected) 30.dp else 26.dp)
                                    .clip(CircleShape)
                                    .background(Color(ContactRules.parseHexColor(hex)))
                                    .border(
                                        width = if (selected) 2.dp else 1.dp,
                                        color = if (selected) colors.text else colors.borderStrong,
                                        shape = CircleShape,
                                    )
                                    .clickable { editLabelColor = hex },
                            )
                        }
                    }
                    labelError?.let { Text(it, color = colors.danger, fontSize = 12.sp) }
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    scope.launch {
                        val err = controller.updateLabel(label.id, editLabelName, editLabelColor)
                        if (err == null) {
                            editingLabel = null
                            labelError = null
                        } else {
                            labelError = err
                        }
                    }
                }) { Text("Save", color = colors.accentStrong) }
            },
            dismissButton = { TextButton(onClick = { editingLabel = null }) { Text("Cancel") } },
            containerColor = CtCard.bg,
            titleContentColor = CtCard.text,
            textContentColor = CtCard.textMuted,
        )
    }

    pendingDeleteLabel?.let { label ->
        AlertDialog(
            onDismissRequest = { pendingDeleteLabel = null },
            title = { Text("Delete label?") },
            text = { Text("Label “${label.name}” will be removed from ${label.contactCount} contact(s). Contacts stay.") },
            confirmButton = {
                TextButton(onClick = {
                    pendingDeleteLabel = null
                    scope.launch {
                        val err = controller.removeLabel(label.id)
                        labelError = err
                    }
                }) { Text("Delete", color = colors.danger) }
            },
            dismissButton = { TextButton(onClick = { pendingDeleteLabel = null }) { Text("Cancel") } },
            containerColor = CtCard.bg,
            titleContentColor = CtCard.text,
            textContentColor = CtCard.textMuted,
        )
    }
}

@Composable
private fun SettingsCard(title: String, content: @Composable () -> Unit) {
    val colors = LocalCt.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(1.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            title.uppercase(),
            color = colors.accentStrong,
            fontSize = 9.sp,
            fontFamily = CtMono,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 1.sp,
        )
        content()
    }
}

private fun formatSessionTime(iso: String): String =
    if (iso.length >= 16) iso.replace('T', ' ').take(16) else iso.ifBlank { "unknown" }

private fun formatBytes(bytes: Long): String = when {
    bytes < 1024 -> "$bytes B"
    bytes < 1024 * 1024 -> "${bytes / 1024} KB"
    else -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
}
