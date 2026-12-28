package dev.xeroneon.contactsx.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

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

val CtDark = CtColors(
    dark = true,
    bg = Color(0xFF080C0C),
    surface = Color(0xFF0F1515),
    surfaceRaised = Color(0xFF141C1C),
    surfaceHover = Color(0xFF1A2424),
    border = Color(0x14FFFFFF),
    borderStrong = Color(0x24FFFFFF),
    text = Color(0xFFF2F6F5),
    textMuted = Color(0xFFA3B4B2),
    textSubtle = Color(0xFF869795),
    accent = Color(0xFF14B8A6),
    accentStrong = Color(0xFF2DD4BF),
    accentSoft = Color(0x2914B8A6),
    onAccent = Color(0xFF04201D),
    danger = Color(0xFFF87171),
    dangerSoft = Color(0x1FF87171),
    success = Color(0xFF34D399),
    inputBg = Color(0xB8090E0E),
)

val CtLight = CtColors(
    dark = false,
    bg = Color(0xFFF6F9F8),
    surface = Color(0xFFFFFFFF),
    surfaceRaised = Color(0xFFFFFFFF),
    surfaceHover = Color(0xFFEEF4F3),
    border = Color(0x1708201D),
    borderStrong = Color(0x2908201D),
    text = Color(0xFF0C1A18),
    textMuted = Color(0xFF4C615E),
    textSubtle = Color(0xFF617572),
    accent = Color(0xFF0D9488),
    accentStrong = Color(0xFF0F766E),
    accentSoft = Color(0x1F0D9488),
    onAccent = Color(0xFFFFFFFF),
    danger = Color(0xFFDC2626),
    dangerSoft = Color(0x12DC2626),
    success = Color(0xFF059669),
    inputBg = Color(0xFFFFFFFF),
)

val LocalCt = staticCompositionLocalOf { CtDark }

@Composable
fun ContactsXTheme(theme: String = "system", content: @Composable () -> Unit) {
    val dark = when (theme) {
        "dark" -> true
        "light" -> false
        else -> isSystemInDarkTheme()
    }
    val colors = if (dark) CtDark else CtLight
    val scheme = if (colors.dark) {
        darkColorScheme(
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
    } else {
        lightColorScheme(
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
    }
    CompositionLocalProvider(LocalCt provides colors) {
        MaterialTheme(colorScheme = scheme, content = content)
    }
}
