package dev.xeroneon.contactsx.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.ContactSummaryDto
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.ContactFilter
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtAvatar
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.components.LogoMark
import dev.xeroneon.contactsx.ui.theme.CtAmber
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCutSmall
import dev.xeroneon.contactsx.ui.theme.CtDisplay
import dev.xeroneon.contactsx.ui.theme.CtInk
import dev.xeroneon.contactsx.ui.theme.CtLime
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.CtSans
import dev.xeroneon.contactsx.ui.theme.LocalCt
import androidx.compose.runtime.CompositionLocalProvider

@Composable
fun ContactsListScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val grouped = remember(controller.contacts) { ContactRules.group(controller.contacts) }
    val token = controller.currentToken
    var selectionMode by remember { mutableStateOf(false) }
    var bulkLabelAdd by remember { mutableStateOf<Boolean?>(null) }
    var confirmBulkDelete by remember { mutableStateOf(false) }

    Box(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Column(modifier = Modifier.fillMaxSize()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .statusBarsPadding()
                    .padding(start = 12.dp, end = 12.dp, top = 10.dp, bottom = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                LogoMark(42.dp)
                Spacer(Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        "CONTACTS",
                        color = colors.text,
                        fontSize = 29.sp,
                        lineHeight = 30.sp,
                        fontFamily = CtDisplay,
                        letterSpacing = 0.4.sp,
                    )
                    Text(
                        if (controller.pendingCount > 0) "${controller.pendingCount} QUEUED · OFFLINE" else "PAPER SIGNAL / DIRECTORY",
                        color = colors.textSubtle,
                        fontSize = 8.5.sp,
                        fontFamily = CtMono,
                        letterSpacing = 0.6.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (controller.loading) {
                    CircularProgressIndicator(
                        color = CtInk,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(Modifier.width(6.dp))
                }
                Box(
                    modifier = Modifier
                        .clip(CtCutSmall)
                        .background(if (selectionMode) CtLime else colors.surface)
                        .border(1.dp, CtInk, CtCutSmall)
                        .clickable {
                            selectionMode = !selectionMode
                            controller.clearSelection()
                        }
                        .padding(horizontal = 9.dp, vertical = 8.dp),
                ) {
                    Text(
                        if (selectionMode) "CANCEL" else "SELECT",
                        color = CtInk,
                        fontSize = 9.sp,
                        fontFamily = CtMono,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.6.sp,
                    )
                }
                Spacer(Modifier.width(6.dp))
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CtCutSmall)
                        .background(colors.surface)
                        .border(1.dp, CtInk, CtCutSmall)
                        .clickable { controller.refresh() },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = CtInk, modifier = Modifier.size(19.dp))
                }
                Spacer(Modifier.width(6.dp))
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(CtCutSmall)
                        .background(colors.surface)
                        .border(1.dp, CtInk, CtCutSmall)
                        .clickable { controller.openSettings() },
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Default.Settings, contentDescription = "Settings", tint = CtInk, modifier = Modifier.size(19.dp))
                }
            }
            Box(Modifier.fillMaxWidth().height(1.5.dp).background(CtInk))

            OutlinedTextField(
                value = controller.query,
                onValueChange = { controller.updateQuery(it) },
                placeholder = { Text("Search name, email, phone or company", maxLines = 1) },
                leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = colors.textMuted) },
                trailingIcon = if (controller.query.isNotEmpty()) {
                    {
                        IconButton(onClick = { controller.updateQuery("") }) {
                            Icon(Icons.Default.Clear, contentDescription = "Clear search", tint = colors.textMuted)
                        }
                    }
                } else {
                    null
                },
                singleLine = true,
                shape = CtCutSmall,
                textStyle = androidx.compose.ui.text.TextStyle(fontFamily = CtMono, fontSize = 12.5.sp, color = colors.text),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = colors.text,
                    unfocusedTextColor = colors.text,
                    focusedContainerColor = colors.surface,
                    unfocusedContainerColor = colors.surface,
                    cursorColor = CtInk,
                    focusedBorderColor = CtInk,
                    unfocusedBorderColor = colors.borderStrong,
                    focusedPlaceholderColor = colors.textSubtle,
                    unfocusedPlaceholderColor = colors.textSubtle,
                ),
            )

            if (selectionMode) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        "${controller.selectedIds.size} selected",
                        color = colors.text,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        "All",
                        color = colors.accentStrong,
                        fontSize = 13.sp,
                        modifier = Modifier.clickable { controller.selectAllVisible() }.padding(vertical = 4.dp),
                    )
                    Text(
                        "Label",
                        color = colors.accentStrong,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .clickable(enabled = controller.selectedIds.isNotEmpty() && !controller.bulkBusy) { bulkLabelAdd = true }
                            .padding(vertical = 4.dp),
                    )
                    Text(
                        "Unlabel",
                        color = colors.textMuted,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .clickable(enabled = controller.selectedIds.isNotEmpty() && !controller.bulkBusy) { bulkLabelAdd = false }
                            .padding(vertical = 4.dp),
                    )
                    Text(
                        if (controller.bulkBusy) "Working…" else "Delete",
                        color = colors.danger,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .clickable(enabled = controller.selectedIds.isNotEmpty() && !controller.bulkBusy) { confirmBulkDelete = true }
                            .padding(vertical = 4.dp),
                    )
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                FilterPill(
                    label = "All",
                    selected = controller.filter is ContactFilter.All,
                    onClick = { controller.applyFilter(ContactFilter.All) },
                )
                FilterPill(
                    label = "Starred",
                    selected = controller.filter is ContactFilter.Starred,
                    onClick = { controller.applyFilter(ContactFilter.Starred) },
                )
                controller.labels.forEach { label ->
                    val selected = (controller.filter as? ContactFilter.Label)?.labelId == label.id
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(1.dp))
                            .background(if (selected) colors.accent else colors.surfaceRaised)
                            .border(
                                1.dp,
                                if (selected) colors.accent else colors.borderStrong,
                                RoundedCornerShape(1.dp),
                            )
                            .clickable { controller.applyFilter(ContactFilter.Label(label.id)) }
                            .padding(horizontal = 9.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Box(
                            Modifier
                                .size(7.dp)
                                .clip(RoundedCornerShape(1.dp))
                                .background(Color(ContactRules.parseHexColor(label.color))),
                        )
                        Text(
                            label.name.uppercase(),
                            color = if (selected) colors.onAccent else colors.textMuted,
                            fontSize = 9.sp,
                            fontFamily = CtMono,
                            letterSpacing = 0.4.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                        )
                    }
                }
            }

            if (controller.offline) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 2.dp)
                        .clip(RoundedCornerShape(1.dp))
                        .background(colors.surfaceRaised)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    Text(
                        "Offline — showing cached contacts",
                        color = colors.textMuted,
                        fontSize = 12.sp,
                    )
                }
            }
            controller.error?.let {
                Box(Modifier.padding(horizontal = 14.dp, vertical = 4.dp)) {
                    CtErrorBanner(it)
                }
            }

            when {
                grouped.isEmpty() && !controller.loading -> {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(32.dp),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            if (controller.query.isNotBlank() || controller.filter !is ContactFilter.All) "No matches"
                            else "No contacts yet",
                            color = colors.text,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            if (controller.query.isNotBlank() || controller.filter !is ContactFilter.All) "Try another search or filter."
                            else "Tap New contact to add your first contact.",
                            color = colors.textMuted,
                            fontSize = 13.sp,
                        )
                    }
                }
                else -> {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(
                            start = 10.dp,
                            end = 10.dp,
                            top = 2.dp,
                            bottom = 110.dp,
                        ),
                    ) {
                        grouped.forEach { group ->
                            item(key = "letter-${group.letter}") {
                                Text(
                                    group.letter,
                                    color = colors.accentStrong,
                                    fontSize = 10.sp,
                                    fontFamily = CtMono,
                                    fontWeight = FontWeight.SemiBold,
                                    letterSpacing = 1.sp,
                                    modifier = Modifier.padding(start = 10.dp, top = 10.dp, bottom = 4.dp),
                                )
                            }
                            items(group.contacts, key = { it.id }) { contact ->
                                ContactRow(
                                    contact = contact,
                                    controller = controller,
                                    token = token,
                                    selectionMode = selectionMode,
                                    selected = contact.id in controller.selectedIds,
                                )
                            }
                        }
                    }
                }
            }
        }

        // Floating "New contact" action.
        Row(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .navigationBarsPadding()
                .padding(end = 18.dp, bottom = 18.dp)
                .clip(RoundedCornerShape(1.dp))
                .background(colors.accent)
                .clickable { controller.startCreate() }
                .padding(horizontal = 16.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(Icons.Default.Add, contentDescription = null, tint = colors.onAccent)
            Text("NEW CONTACT", color = colors.onAccent, fontFamily = CtMono, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.6.sp)
        }
    }

    bulkLabelAdd?.let { add ->
        BulkLabelDialog(add = add, controller = controller, onDismiss = { bulkLabelAdd = null })
    }
    if (confirmBulkDelete) {
        AlertDialog(
            onDismissRequest = { if (!controller.bulkBusy) confirmBulkDelete = false },
            title = { Text("Move to trash?") },
            text = {
                Text(
                    "${controller.selectedIds.size} contact(s) will be moved to Trash. You can restore them for 30 days.",
                    color = colors.textMuted,
                )
            },
            confirmButton = {
                TextButton(
                    enabled = !controller.bulkBusy,
                    onClick = {
                        confirmBulkDelete = false
                        controller.bulkDelete()
                    },
                ) { Text("Move to trash", color = colors.danger) }
            },
            dismissButton = {
                TextButton(onClick = { confirmBulkDelete = false }) { Text("Cancel") }
            },
            containerColor = CtCard.bg,
            titleContentColor = CtCard.text,
            textContentColor = CtCard.textMuted,
        )
    }
}

@Composable
private fun FilterPill(label: String, selected: Boolean, onClick: () -> Unit) {
    val colors = LocalCt.current
    Text(
        label.uppercase(),
        color = if (selected) CtLime else colors.textMuted,
        fontSize = 9.sp,
        fontFamily = CtMono,
        letterSpacing = 0.4.sp,
        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
        modifier = Modifier
            .clip(CtCutSmall)
            .background(if (selected) CtInk else colors.surface)
            .border(1.dp, if (selected) CtInk else colors.borderStrong, CtCutSmall)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp),
    )
}

@Composable
private fun ContactRow(
    contact: ContactSummaryDto,
    controller: ContactsXController,
    token: String?,
    selectionMode: Boolean,
    selected: Boolean,
) {
    val shell = LocalCt.current
    val colors = shell
    val shared = contact.sharedBy != null
    val selectable = selectionMode && !shared
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 3.dp)
            .clip(CtCutSmall)
            .background(if (selected) CtLime else shell.surface)
            .border(1.dp, if (selected) CtInk else colors.borderStrong, CtCutSmall)
            .clickable {
                if (selectionMode && !shared) controller.toggleSelected(contact.id)
                else controller.openContact(contact.id)
            }
            .padding(start = if (selectable) 4.dp else 10.dp, end = 6.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CompositionLocalProvider(LocalCt provides colors) {
        if (selectable) {
            Checkbox(
                checked = selected,
                onCheckedChange = { controller.toggleSelected(contact.id) },
                colors = CheckboxDefaults.colors(checkedColor = colors.accent),
            )
        }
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
            size = 44.dp,
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(
                contact.displayName.ifBlank { "Unnamed contact" } + if (shared) " · shared" else "",
                color = colors.text,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                ContactRules.subtitle(contact),
                color = colors.textMuted,
                fontSize = 11.5.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (contact.labels.isNotEmpty()) {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                contact.labels.take(3).forEach { label ->
                    Box(
                        Modifier
                            .size(6.dp)
                            .clip(RoundedCornerShape(1.dp))
                            .background(Color(ContactRules.parseHexColor(label.color))),
                    )
                }
            }
            Spacer(Modifier.width(4.dp))
        }
        if (!selectionMode && !shared) {
            IconButton(onClick = { controller.toggleStarSummary(contact) }) {
                Icon(
                    Icons.Default.Star,
                    contentDescription = if (contact.starred) "Unstar" else "Star",
                    tint = if (contact.starred) CtAmber else colors.textSubtle,
                    modifier = Modifier.size(19.dp),
                )
            }
        }
        }
    }
}

@Composable
private fun BulkLabelDialog(
    add: Boolean,
    controller: ContactsXController,
    onDismiss: () -> Unit,
) {
    val colors = LocalCt.current
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (add) "Add label to selected" else "Remove label from selected") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                if (controller.labels.isEmpty()) {
                    Text("No labels yet.", color = colors.textMuted, fontSize = 13.sp)
                }
                controller.labels.forEach { label ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable {
                                controller.bulkLabel(label.id, add)
                                onDismiss()
                            }
                            .padding(vertical = 9.dp, horizontal = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Box(
                            Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(Color(ContactRules.parseHexColor(label.color))),
                        )
                        Text(label.name, color = colors.text, fontSize = 14.sp)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Cancel", color = colors.accentStrong) }
        },
        containerColor = CtCard.bg,
        titleContentColor = CtCard.text,
        textContentColor = CtCard.textMuted,
    )
}
