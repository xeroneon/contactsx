package dev.xeroneon.contactsx.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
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
import dev.xeroneon.contactsx.ui.theme.LocalCt

@Composable
fun LoginScreen(controller: ContactsXController) {
    val colors = LocalCt.current
    var server by remember { mutableStateOf(controller.origin) }
    var email by remember { mutableStateOf(controller.email) }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF0C1B19), colors.bg, colors.bg),
                ),
            ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            LogoMark(64.dp)
            Spacer(Modifier.height(14.dp))
            Text("ContactsX", color = colors.text, fontSize = 24.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text("Your own contacts.", color = colors.textMuted, fontSize = 13.sp)
            Spacer(Modifier.height(22.dp))

            Column(
                modifier = Modifier
                    .widthIn(max = 440.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(colors.surface)
                    .border(1.dp, colors.borderStrong, RoundedCornerShape(24.dp))
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(
                    "Sign in",
                    color = colors.text,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                controller.loginError?.let { CtErrorBanner(it) }
                CtTextField(
                    value = server,
                    onValueChange = { server = it; controller.updateOriginInput(it) },
                    label = "Server URL",
                    placeholder = "https://contacts.example.com",
                    keyboardType = KeyboardType.Uri,
                    enabled = !controller.loginBusy,
                )
                CtTextField(
                    value = email,
                    onValueChange = { email = it; controller.updateEmailInput(it) },
                    label = "Email",
                    keyboardType = KeyboardType.Email,
                    enabled = !controller.loginBusy,
                )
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
                Spacer(Modifier.height(2.dp))
                CtPrimaryButton(
                    text = "Sign in",
                    onClick = { controller.signIn(server, email, password) },
                    busy = controller.loginBusy,
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                )
                Text(
                    "Use the account for your ContactsX server. Self-hosting? Enter your own server URL.",
                    color = colors.textSubtle,
                    fontSize = 12.sp,
                )
            }
        }
    }
}
