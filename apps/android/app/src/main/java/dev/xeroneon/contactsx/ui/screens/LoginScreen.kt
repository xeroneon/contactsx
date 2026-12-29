package dev.xeroneon.contactsx.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.ui.ContactsXController
import dev.xeroneon.contactsx.ui.components.CtErrorBanner
import dev.xeroneon.contactsx.ui.components.CtPrimaryButton
import dev.xeroneon.contactsx.ui.components.CtTextField
import dev.xeroneon.contactsx.ui.components.LogoMark
import dev.xeroneon.contactsx.ui.theme.CtCard
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtCutSmall
import dev.xeroneon.contactsx.ui.theme.CtDisplay
import dev.xeroneon.contactsx.ui.theme.CtInk
import dev.xeroneon.contactsx.ui.theme.CtLime
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.CtPaper
import dev.xeroneon.contactsx.ui.theme.CtPaperHi
import dev.xeroneon.contactsx.ui.theme.LocalCt

@Composable
fun LoginScreen(controller: ContactsXController) {
    val shell = LocalCt.current
    var server by remember { mutableStateOf(controller.origin) }
    var email by remember { mutableStateOf(controller.email) }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    Box(modifier = Modifier.fillMaxSize().background(CtPaper)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 22.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                LogoMark(size = 64.dp)
                Spacer(Modifier.width(13.dp))
                Column {
                    Text(
                        "CONTACTSX",
                        color = CtInk,
                        fontFamily = CtDisplay,
                        fontSize = 46.sp,
                        lineHeight = 46.sp,
                        letterSpacing = 0.8.sp,
                    )
                    Text(
                        "PRIVATE CONTACTS / PAPER SIGNAL",
                        color = shell.textMuted,
                        fontFamily = CtMono,
                        fontSize = 8.5.sp,
                        letterSpacing = 1.0.sp,
                    )
                }
            }
            Spacer(Modifier.height(16.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(CtCutSmall)
                    .background(CtInk)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(8.dp).background(CtLime))
                Spacer(Modifier.width(8.dp))
                Text(
                    "FILE BOX / AUTH",
                    color = CtLime,
                    fontFamily = CtMono,
                    fontSize = 8.5.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 0.7.sp,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    "NO. 01",
                    color = CtPaperHi.copy(alpha = 0.6f),
                    fontFamily = CtMono,
                    fontSize = 8.5.sp,
                    letterSpacing = 0.6.sp,
                )
            }
            Spacer(Modifier.height(22.dp))

            CompositionLocalProvider(LocalCt provides CtCard) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(CtCut)
                        .background(CtCard.bg)
                        .border(1.5.dp, CtCard.borderStrong, CtCut)
                        .padding(16.dp),
                ) {
                    Text(
                        "SIGN IN / ACCESS",
                        color = CtCard.textSubtle,
                        fontFamily = CtMono,
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.3.sp,
                    )
                    Spacer(Modifier.height(14.dp))
                    CtTextField(
                        value = server,
                        onValueChange = { server = it; controller.updateOriginInput(it) },
                        label = "Server URL",
                        placeholder = "https://contacts.example.com",
                        keyboardType = KeyboardType.Uri,
                        enabled = !controller.loginBusy,
                    )
                    Spacer(Modifier.height(12.dp))
                    CtTextField(
                        value = email,
                        onValueChange = { email = it; controller.updateEmailInput(it) },
                        label = "Email",
                        keyboardType = KeyboardType.Email,
                        enabled = !controller.loginBusy,
                    )
                    Spacer(Modifier.height(12.dp))
                    CtTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = "Password",
                        password = true,
                        passwordVisible = showPassword,
                        onTogglePassword = { showPassword = !showPassword },
                        keyboardType = KeyboardType.Password,
                        imeAction = ImeAction.Done,
                        onImeAction = { controller.signIn(server, email, password) },
                        enabled = !controller.loginBusy,
                    )
                    controller.loginError?.let { message ->
                        Spacer(Modifier.height(12.dp))
                        CtErrorBanner(message)
                    }
                    Spacer(Modifier.height(18.dp))
                    CtPrimaryButton(
                        text = "Sign in",
                        onClick = { controller.signIn(server, email, password) },
                        busy = controller.loginBusy,
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                    )
                }
            }

            Spacer(Modifier.height(18.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .background(CtLime)
                        .border(1.dp, CtInk),
                )
                Spacer(Modifier.width(7.dp))
                Text(
                    "SYNCED VIA CARDDAV · PRIVATE BY DEFAULT",
                    color = shell.textMuted,
                    fontFamily = CtMono,
                    fontSize = 8.5.sp,
                    letterSpacing = 0.4.sp,
                )
            }
            Spacer(Modifier.height(5.dp))
            Text(
                "SELF-HOSTED CONTACTS. THIS DEVICE ONLY HOLDS A REVOCABLE TOKEN.",
                color = shell.textSubtle,
                fontFamily = CtMono,
                fontSize = 8.5.sp,
                letterSpacing = 0.4.sp,
            )
        }
    }
}
