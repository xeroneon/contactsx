package dev.xeroneon.contactsx.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.TrashItemDto
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtAvatar
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.LocalCt

@Composable
fun TrashScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val token = controller.currentToken
    var pendingPurge by remember { mutableStateOf<TrashItemDto?>(null) }
    var confirmEmpty by remember { mutableStateOf(false) }

    BackHandler { controller.closeTrash() }

    Column(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller.closeTrash() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = colors.text)
            }
            Text("TRASH / 30 DAYS", color = colors.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.weight(1f))
            if (controller.trash.isNotEmpty()) {
                TextButton(onClick = { confirmEmpty = true }) {
                    Text("Empty trash", color = colors.danger)
                }
            }
        }

        controller.error?.let {
            Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) { CtErrorBanner(it) }
        }

        when {
            controller.trashLoading && controller.trash.isEmpty() -> {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = colors.accentStrong)
                }
            }
            controller.trash.isEmpty() -> {
                Column(
                    modifier = Modifier.fillMaxSize().padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("Trash is empty", color = colors.text, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.padding(top = 6.dp))
                    Text(
                        "Deleted contacts stay here for 30 days before they are permanently removed.",
                        color = colors.textMuted,
                        fontSize = 13.sp,
                    )
                }
            }
            else -> {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(
                        start = 12.dp,
                        end = 12.dp,
                        top = 6.dp,
                        bottom = 24.dp,
                    ),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    items(controller.trash, key = { it.id }) { item ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(1.dp))
                                .background(colors.surface)
                                .padding(start = 10.dp, end = 6.dp, top = 9.dp, bottom = 9.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            CtAvatar(
                                name = item.displayName,
                                photoKey = if (item.hasPhoto) "photo|${item.id}|${item.photoUpdatedAt}" else null,
                                loadPhoto = if (item.hasPhoto && token != null) {
                                    {
                                        controller.apiClient().fetchPhoto(
                                            controller.origin,
                                            token,
                                            item.id,
                                            item.photoUpdatedAt,
                                        )
                                    }
                                } else {
                                    null
                                },
                                size = 42.dp,
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    item.displayName.ifBlank { "Unnamed contact" },
                                    color = colors.text,
                                    fontSize = 15.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    listOf(item.primaryEmail, item.primaryPhone, item.company)
                                        .filter { it.isNotBlank() }
                                        .joinToString(" · ")
                                        .ifBlank { "Deleted ${item.deletedAt.take(10)}" },
                                    color = colors.textMuted,
                                    fontSize = 12.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    "Deleted ${item.deletedAt.take(10)}",
                                    color = colors.textSubtle,
                                    fontSize = 11.sp,
                                )
                            }
                            TextButton(onClick = { controller.restoreTrashItem(item.id) }) {
                                Text("Restore", color = colors.accentStrong, fontWeight = FontWeight.SemiBold)
                            }
                            IconButton(onClick = { pendingPurge = item }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete forever", tint = colors.textMuted)
                            }
                        }
                    }
                }
            }
        }
    }

    pendingPurge?.let { item ->
        AlertDialog(
            onDismissRequest = { pendingPurge = null },
            title = { Text("Delete permanently?") },
            text = { Text("${item.displayName} will be permanently deleted. This cannot be undone.") },
            confirmButton = {
                TextButton(onClick = {
                    pendingPurge = null
                    controller.purgeTrashItem(item.id)
                }) { Text("Delete forever", color = colors.danger) }
            },
            dismissButton = { TextButton(onClick = { pendingPurge = null }) { Text("Cancel") } },
            containerColor = colors.surface,
            titleContentColor = colors.text,
            textContentColor = colors.textMuted,
        )
    }
    if (confirmEmpty) {
        AlertDialog(
            onDismissRequest = { confirmEmpty = false },
            title = { Text("Empty trash?") },
            text = { Text("Permanently delete all ${controller.trash.size} contact(s) in trash. This cannot be undone.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmEmpty = false
                    controller.emptyTrash()
                }) { Text("Empty trash", color = colors.danger) }
            },
            dismissButton = { TextButton(onClick = { confirmEmpty = false }) { Text("Cancel") } },
            containerColor = colors.surface,
            titleContentColor = colors.text,
            textContentColor = colors.textMuted,
        )
    }
}
