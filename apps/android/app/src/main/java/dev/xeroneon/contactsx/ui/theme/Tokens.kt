package dev.xeroneon.contactsx.ui.theme

import androidx.compose.foundation.shape.CutCornerShape
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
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

/** Paper Signal palette — shared with MailX (warm paper, carbon ink, acid lime). */
val CtPaper = Color(0xFFF2F0E8)
val CtPaperHi = Color(0xFFFBFAF4)
val CtPaperDim = Color(0xFFE6E3D7)
val CtInk = Color(0xFF0A0B09)
val CtLime = Color(0xFFC8FF14)
val CtLimeDeep = Color(0xFF9AC400)

val CtField = CtPaper
val CtFieldHi = CtPaperHi
val CtPanel = CtPaperDim
val CtPanelHi = Color(0xFFDDD9CB)
val CtRailLine = Color(0x2E0A0B09)
val CtRailStrong = Color(0x660A0B09)
val CtLine = Color(0x1F0A0B09)
val CtMint = CtLime
val CtMintHi = Color(0xFFD8FF5C)
val CtMintDeep = CtLimeDeep
val CtAmber = Color(0xFF6F8500)
val CtCoral = Color(0xFFC92F1C)
val CtCardBg = CtPaperHi
val CtCardHi = CtPaper
val CtCardDim = CtPaperDim
val CtCardLine = Color(0x2E0A0B09)
val CtCardInk = CtInk
val CtCardMuted = Color(0xFF43463E)
val CtCardSubtle = Color(0xFF6E7168)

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
val CtCut = CutCornerShape(topStart = 0.dp, topEnd = 14.dp, bottomEnd = 0.dp, bottomStart = 14.dp)
val CtCutSmall = CutCornerShape(topStart = 0.dp, topEnd = 9.dp, bottomEnd = 0.dp, bottomStart = 9.dp)
val CtCardCut = CutCornerShape(topStart = 0.dp, topEnd = 6.dp, bottomEnd = 0.dp, bottomStart = 6.dp)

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

/** Paper Signal shell — fixed light theme matching MailX. */
val CtSwitchboard = CtColors(
    dark = false,
    bg = CtPaper,
    surface = CtPaperHi,
    surfaceRaised = CtPaperDim,
    surfaceHover = Color(0xFFDDD9CB),
    border = CtRailLine,
    borderStrong = CtRailStrong,
    text = CtInk,
    textMuted = Color(0xFF43463E),
    textSubtle = Color(0xFF6E7168),
    accent = CtInk,
    accentStrong = CtInk,
    accentSoft = CtLime,
    onAccent = CtLime,
    danger = Color(0xFFC92F1C),
    dangerSoft = Color(0xFFF6DCD4),
    success = Color(0xFF3D6B2E),
    inputBg = CtPaperHi,
)

/** Paper sheet / card surface — same Paper Signal values on ink-on-paper cards. */
val CtCard = CtColors(
    dark = false,
    bg = CtPaperHi,
    surface = CtPaper,
    surfaceRaised = CtPaperDim,
    surfaceHover = Color(0xFFDDD9CB),
    border = CtCardLine,
    borderStrong = CtRailStrong,
    text = CtInk,
    textMuted = CtCardMuted,
    textSubtle = CtCardSubtle,
    accent = CtInk,
    accentStrong = CtInk,
    accentSoft = CtLime,
    onAccent = CtLime,
    danger = Color(0xFFC92F1C),
    dangerSoft = Color(0xFFF6DCD4),
    success = Color(0xFF3D6B2E),
    inputBg = CtPaperHi,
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
fun ContactsXTheme(theme: String = "paper", content: @Composable () -> Unit) {
    val colors = CtSwitchboard
    val scheme = lightColorScheme(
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
