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
    var copied by remember { mutableStateOf(false) }

    BackHandler { controller.closeSettings() }
    LaunchedEffect(Unit) { controller.loadCalendarFeed() }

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
            }

            SettingsCard("Labels") {
                controller.labels.forEach { label ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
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

private fun formatBytes(bytes: Long): String = when {
    bytes < 1024 -> "$bytes B"
    bytes < 1024 * 1024 -> "${bytes / 1024} KB"
    else -> String.format("%.1f MB", bytes / (1024.0 * 1024.0))
}
