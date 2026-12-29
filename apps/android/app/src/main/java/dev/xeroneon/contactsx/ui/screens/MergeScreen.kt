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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.data.DuplicateGroupDto
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtAvatar
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.LocalCt

@Composable
fun MergeScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    val token = controller.currentToken
    val chosen = remember { mutableStateMapOf<String, String>() }

    BackHandler { controller.closeMerge() }

    Column(modifier = Modifier.fillMaxSize().background(colors.bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 6.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(onClick = { controller.closeMerge() }) {
                Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = colors.text)
            }
            Text("Merge duplicates", color = colors.text, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.weight(1f))
            Text(
                "${controller.duplicates.size} group${if (controller.duplicates.size == 1) "" else "s"}",
                color = colors.textSubtle,
                fontSize = 12.sp,
                modifier = Modifier.padding(end = 10.dp),
            )
        }

        controller.mergeError?.let {
            Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) { CtErrorBanner(it) }
        }
        controller.notice?.let {
            Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                Text(it, color = colors.success, fontSize = 13.sp)
            }
        }

        when {
            controller.duplicatesLoading && controller.duplicates.isEmpty() -> {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = colors.accentStrong)
                }
            }
            controller.duplicates.isEmpty() -> {
                Column(
                    modifier = Modifier.fillMaxSize().padding(32.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text("No duplicates found", color = colors.text, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.padding(top = 6.dp))
                    Text(
                        "Contacts sharing an email, phone or display name show up here.",
                        color = colors.textMuted,
                        fontSize = 13.sp,
                    )
                    Spacer(Modifier.padding(top = 8.dp))
                    TextButton(onClick = { controller.loadDuplicates() }) {
                        Text("Scan again", color = colors.accentStrong)
                    }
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
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    items(controller.duplicates, key = { "${it.reason}:${it.key}" }) { group ->
                        MergeGroupCard(group, chosen, token, controller)
                    }
                }
            }
        }
    }
}

@Composable
private fun MergeGroupCard(
    group: DuplicateGroupDto,
    chosen: MutableMap<String, String>,
    token: String?,
    controller: ContactsXController,
) {
    val colors = LocalCt.current
    val groupKey = "${group.reason}:${group.key}"
    val primaryId = chosen[groupKey] ?: group.contacts.firstOrNull()?.id ?: ""
    val label = when (group.reason) {
        "email" -> "Same email"
        "phone" -> "Same phone"
        else -> "Same name"
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .background(colors.surface)
            .border(1.dp, colors.border, RoundedCornerShape(1.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(label, color = colors.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Text(group.key, color = colors.textSubtle, fontSize = 12.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            TextButton(
                enabled = !controller.mergeBusy && group.contacts.size > 1,
                onClick = {
                    val others = group.contacts.map { it.id }.filter { it != primaryId }
                    controller.mergeDuplicates(primaryId, others)
                },
            ) {
                Text(
                    if (controller.mergeBusy) "Merging…" else "Merge",
                    color = colors.accentStrong,
                    fontWeight = FontWeight.SemiBold,
                )
            }
        }
        group.contacts.forEach { c ->
            val selected = c.id == primaryId
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(1.dp))
                    .clickable { chosen[groupKey] = c.id }
                    .padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                RadioButton(
                    selected = selected,
                    onClick = { chosen[groupKey] = c.id },
                    colors = RadioButtonDefaults.colors(selectedColor = colors.accentStrong),
                )
                CtAvatar(
                    name = c.displayName,
                    photoKey = if (c.hasPhoto) "photo|${c.id}|${c.photoUpdatedAt}" else null,
                    loadPhoto = if (c.hasPhoto && token != null) {
                        {
                            controller.apiClient().fetchPhoto(
                                controller.origin,
                                token,
                                c.id,
                                c.photoUpdatedAt,
                            )
                        }
                    } else {
                        null
                    },
                    size = 36.dp,
                )
                Spacer(Modifier.width(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        c.displayName.ifBlank { "Unnamed contact" },
                        color = colors.text,
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        listOf(c.primaryEmail, c.primaryPhone, c.company).filter { it.isNotBlank() }
                            .joinToString(" · ").ifBlank { "No contact details" },
                        color = colors.textMuted,
                        fontSize = 12.sp,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (selected) {
                    Text("keep", color = colors.accentStrong, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Text(
            "Pick the contact to keep; the others merge into it and move to Trash.",
            color = colors.textSubtle,
            fontSize = 11.5.sp,
        )
    }
}
