package dev.xeroneon.contactsx.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.LabelDto
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtOutlineButton
import dev.xeroneon.contactsx.ui.components.CtTextField
import dev.xeroneon.contactsx.ui.components.LogoMark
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
            Text("Settings", color = colors.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp)
                .padding(bottom = 32.dp),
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

            SettingsCard("Appearance") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("system" to "System", "dark" to "Dark", "light" to "Light").forEach { (mode, label) ->
                        val selected = controller.themeMode == mode
                        Text(
                            label,
                            color = if (selected) colors.accentStrong else colors.textMuted,
                            fontSize = 13.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) colors.accentSoft else colors.surfaceHover)
                                .border(1.dp, if (selected) colors.accent else colors.border, RoundedCornerShape(999.dp))
                                .clickable { controller.setTheme(mode) }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                        )
                    }
                }
            }

            SettingsCard("Data") {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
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
                        .clip(RoundedCornerShape(12.dp))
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

            SettingsCard("Labels") {
                controller.labels.forEach { label ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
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
                "ContactsX Android ${ContactsXController.APP_VERSION} · contact card logo on teal",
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
            containerColor = colors.surface,
            titleContentColor = colors.text,
            textContentColor = colors.textMuted,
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
            containerColor = colors.surface,
            titleContentColor = colors.text,
            textContentColor = colors.textMuted,
        )
    }
}

@Composable
private fun SettingsCard(title: String, content: @Composable () -> Unit) {
    val colors = LocalCt.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            title.uppercase(),
            color = colors.textSubtle,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.8.sp,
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
