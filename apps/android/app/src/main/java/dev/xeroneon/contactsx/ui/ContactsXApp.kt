package dev.xeroneon.contactsx.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.ContactsXApplication
import dev.xeroneon.contactsx.ui.components.LogoMark
import dev.xeroneon.contactsx.ui.screens.ContactDetailScreen
import dev.xeroneon.contactsx.ui.screens.ContactEditScreen
import dev.xeroneon.contactsx.ui.screens.ContactsListScreen
import dev.xeroneon.contactsx.ui.screens.LoginScreen
import dev.xeroneon.contactsx.ui.screens.MergeScreen
import dev.xeroneon.contactsx.ui.screens.SettingsScreen
import dev.xeroneon.contactsx.ui.screens.TrashScreen
import dev.xeroneon.contactsx.ui.theme.ContactsXTheme
import dev.xeroneon.contactsx.ui.theme.CtDisplay
import dev.xeroneon.contactsx.ui.theme.LocalCt

@Composable
fun ContactsXApp(app: ContactsXApplication) {
    val controller = remember { ContactsXController(app) }
    LaunchedEffect(Unit) { controller.boot() }

    val pendingShare = app.pendingShare
    LaunchedEffect(pendingShare, controller.bootState) {
        if (pendingShare != null && controller.bootState == BootState.Ready) {
            controller.openSharedContact(pendingShare.text, pendingShare.mimeType)
            app.pendingShare = null
        }
    }

    ContactsXTheme(controller.themeMode, dynamicAccent = controller.dynamicAccent) {
        Surface(modifier = Modifier.fillMaxSize(), color = LocalCt.current.bg) {
            when (controller.bootState) {
                BootState.Checking -> SplashScreen()
                BootState.SignedOut -> LoginScreen(controller)
                BootState.Ready -> {
                    val editor = controller.editor
                    val detail = controller.detail
                    when {
                        editor != null -> ContactEditScreen(controller)
                        controller.trashOpen -> TrashScreen(controller)
                        controller.mergeOpen -> MergeScreen(controller)
                        controller.settingsOpen -> SettingsScreen(controller)
                        detail != null || controller.detailLoading -> ContactDetailScreen(controller)
                        else -> ContactsListScreen(controller)
                    }
                }
            }
        }
    }
}

@Composable
private fun SplashScreen() {
    val colors = LocalCt.current
    Column(
        modifier = Modifier.fillMaxSize().background(colors.bg),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        LogoMark(56.dp)
        Spacer(Modifier.height(12.dp))
        Text("Loading ContactsX…", color = colors.textMuted, fontSize = 10.sp, fontFamily = CtDisplay)
    }
}
