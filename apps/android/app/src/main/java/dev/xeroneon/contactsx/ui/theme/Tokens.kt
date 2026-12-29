package dev.xeroneon.contactsx.ui.theme

import androidx.compose.foundation.shape.CutCornerShape
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.xeroneon.contactsx.R

/** Switchboard (Graphic Realism) palette — fixed across the ContactsX app. */
val CtField = Color(0xFF05110F)
val CtFieldHi = Color(0xFF081A17)
val CtPanel = Color(0xFF0B211D)
val CtPanelHi = Color(0xFF0F2B25)
val CtRailLine = Color(0xFF21443D)
val CtRailStrong = Color(0xFF35605A)
val CtLine = Color(0xFF1D3D36)
val CtMint = Color(0xFF5CF2D6)
val CtMintHi = Color(0xFF8FF7E3)
val CtMintDeep = Color(0xFF0E7668)
val CtAmber = Color(0xFFFFB020)
val CtCoral = Color(0xFFFF6A4A)
val CtCardBg = Color(0xFFEDE6D2)
val CtCardHi = Color(0xFFF8F3E5)
val CtCardDim = Color(0xFFC8BDA2)
val CtCardLine = Color(0xFFB9AE92)
val CtCardInk = Color(0xFF0B1614)
val CtCardMuted = Color(0xFF3F514B)
val CtCardSubtle = Color(0xFF53645F)

val CtSans = FontFamily(
    Font(R.font.archivo, FontWeight.Normal),
    Font(R.font.archivo, FontWeight.Medium),
    Font(R.font.archivo, FontWeight.SemiBold),
    Font(R.font.archivo, FontWeight.Bold),
    Font(R.font.archivo, FontWeight.Black),
)

val CtMono = FontFamily(
    Font(R.font.plex_mono_regular, FontWeight.Normal),
    Font(R.font.plex_mono_medium, FontWeight.Medium),
    Font(R.font.plex_mono_semibold, FontWeight.SemiBold),
    Font(R.font.plex_mono_semibold, FontWeight.Bold),
)

val CtDisplay = FontFamily(Font(R.font.anton))

/** Chamfer used on cards, buttons and pills. */
val CtCut = CutCornerShape(topStart = 0.dp, topEnd = 0.dp, bottomEnd = 16.dp, bottomStart = 0.dp)
val CtCutSmall = CutCornerShape(topStart = 0.dp, topEnd = 0.dp, bottomEnd = 9.dp, bottomStart = 0.dp)
val CtCardCut = CutCornerShape(topStart = 0.dp, topEnd = 0.dp, bottomEnd = 0.dp, bottomStart = 0.dp)

@Immutable
data class CtColors(
    val dark: Boolean,
    val bg: Color,
    val surface: Color,
    val surfaceRaised: Color,
    val surfaceHover: Color,
    val border: Color,
    val borderStrong: Color,
    val text: Color,
    val textMuted: Color,
    val textSubtle: Color,
    val accent: Color,
    val accentStrong: Color,
    val accentSoft: Color,
    val onAccent: Color,
    val danger: Color,
    val dangerSoft: Color,
    val success: Color,
    val inputBg: Color,
)

/** Dark switchboard shell: deep teal field, mint signal, amber star. */
val CtSwitchboard = CtColors(
    dark = true,
    bg = CtField,
    surface = CtFieldHi,
    surfaceRaised = CtPanel,
    surfaceHover = CtPanelHi,
    border = CtRailLine,
    borderStrong = CtRailStrong,
    text = Color(0xFFE8EFE7),
    textMuted = Color(0xFFA9C0B9),
    textSubtle = Color(0xFF8EA8A1),
    accent = CtMint,
    accentStrong = CtMint,
    accentSoft = Color(0x245CF2D6),
    onAccent = CtField,
    danger = CtCoral,
    dangerSoft = Color(0x24FF6A4A),
    success = CtMint,
    inputBg = CtPanel,
)

/** Cream record card / modal surface — wrap card content in this palette. */
val CtCard = CtColors(
    dark = false,
    bg = CtCardBg,
    surface = CtCardHi,
    surfaceRaised = CtCardHi,
    surfaceHover = Color(0xFFE0D6BD),
    border = CtCardLine,
    borderStrong = CtCardInk,
    text = CtCardInk,
    textMuted = CtCardMuted,
    textSubtle = CtCardSubtle,
    accent = CtMintDeep,
    accentStrong = Color(0xFF0A6154),
    accentSoft = Color(0x140B1614),
    onAccent = CtField,
    danger = Color(0xFFB5371E),
    dangerSoft = Color(0xFFF6D8CE),
    success = Color(0xFF0A6154),
    inputBg = CtCardHi,
)

val CtDark = CtSwitchboard
val CtLight = CtSwitchboard

val LocalCt = staticCompositionLocalOf { CtSwitchboard }

private val CtTypography = Typography(
    bodyLarge = TextStyle(fontFamily = CtSans, fontSize = 15.sp, lineHeight = 21.sp),
    bodyMedium = TextStyle(fontFamily = CtSans, fontSize = 13.sp, lineHeight = 18.sp),
    bodySmall = TextStyle(fontFamily = CtSans, fontSize = 12.sp, lineHeight = 16.sp),
    titleLarge = TextStyle(fontFamily = CtSans, fontSize = 22.sp, fontWeight = FontWeight.Black, letterSpacing = (-0.5).sp),
    titleMedium = TextStyle(fontFamily = CtSans, fontSize = 16.sp, fontWeight = FontWeight.Bold),
    labelLarge = TextStyle(fontFamily = CtMono, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.6.sp),
    labelSmall = TextStyle(fontFamily = CtMono, fontSize = 9.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.7.sp),
)

@Composable
fun ContactsXTheme(theme: String = "switchboard", content: @Composable () -> Unit) {
    val colors = CtSwitchboard
    val scheme = darkColorScheme(
        primary = colors.accent,
        onPrimary = colors.onAccent,
        background = colors.bg,
        onBackground = colors.text,
        surface = colors.surface,
        onSurface = colors.text,
        surfaceVariant = colors.surfaceRaised,
        onSurfaceVariant = colors.textMuted,
        outline = colors.borderStrong,
        error = colors.danger,
    )
    CompositionLocalProvider(
        LocalCt provides colors,
        LocalTextStyle provides TextStyle(fontFamily = CtSans, color = colors.text),
    ) {
        MaterialTheme(colorScheme = scheme, typography = CtTypography, content = content)
    }
}
