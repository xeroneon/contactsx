package dev.xeroneon.contactsx.ui.components

import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.Image
import dev.xeroneon.contactsx.data.PhotoCache
import dev.xeroneon.contactsx.domain.ContactRules
import dev.xeroneon.contactsx.ui.theme.CtCut
import dev.xeroneon.contactsx.ui.theme.CtCutSmall
import dev.xeroneon.contactsx.ui.theme.CtDisplay
import dev.xeroneon.contactsx.ui.theme.CtMono
import dev.xeroneon.contactsx.ui.theme.CtSans
import dev.xeroneon.contactsx.ui.theme.LocalCt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * The ContactsX mark drawn from the same 108-unit geometry as
 * docs/icon-concepts/generate.py (teal plate + white contact-card glyph).
 */
@Composable
fun LogoMark(size: Dp = 64.dp) {
    Canvas(Modifier.size(size)) {
        val s = this.size.minDimension
        val u = s / 108f
        // Deep teal field with rounded web tile corners.
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF0E3B35), Color(0xFF05110F)),
                start = Offset.Zero,
                end = Offset(s, s),
            ),
            topLeft = Offset.Zero,
            size = Size(s, s),
            cornerRadius = CornerRadius(s * 0.18f, s * 0.18f),
        )
        drawRoundRect(
            color = Color(0x595CF2D6),
            topLeft = Offset(1.5f * u, 1.5f * u),
            size = Size(s - 3f * u, s - 3f * u),
            cornerRadius = CornerRadius(s * 0.16f, s * 0.16f),
            style = Stroke(width = 1.5f * u),
        )
        fun poly(points: List<Pair<Float, Float>>, color: Color, stroke: Color? = null, sw: Float = 0f) {
            val path = Path().apply {
                moveTo(points[0].first * u, points[0].second * u)
                for (i in 1 until points.size) lineTo(points[i].first * u, points[i].second * u)
                close()
            }
            drawPath(path, color)
            if (stroke != null) drawPath(path, stroke, style = Stroke(width = sw * u, join = StrokeJoin.Round))
        }
        // Mint hard shadow behind the index card.
        poly(listOf(37f to 40f, 77f to 40f, 77f to 66f, 65f to 78f, 37f to 78f), Color(0xFF5CF2D6))
        // Mint index tab.
        poly(listOf(38f to 30f, 57f to 30f, 61f to 34f, 61f to 37f, 38f to 37f), Color(0xFF5CF2D6), Color(0xFF0B1614), 1.6f)
        // Cream card with clipped bottom-right corner.
        poly(listOf(34f to 37f, 74f to 37f, 74f to 63f, 62f to 75f, 34f to 75f), Color(0xFFEDE6D2), Color(0xFF0B1614), 1.8f)
        drawLine(Color(0xFFF8F3E5), Offset(34f * u, 41f * u), Offset(74f * u, 41f * u), 1.2f * u)
        // Punched holes.
        listOf(38.2f to 45f, 38.2f to 54f, 38.2f to 63f).forEach { (hx, hy) ->
            drawCircle(Color(0xFF0B1614), radius = 1.15f * u, center = Offset(hx * u, hy * u))
        }
        val ink = Color(0xFF0B1614)
        val glyphStroke = Stroke(width = 3.1f * u, cap = StrokeCap.Round, join = StrokeJoin.Round)
        // Shoulders.
        val shoulders = Path().apply {
            moveTo(41f * u, 67f * u)
            lineTo(41f * u, 63f * u)
            quadraticBezierTo(41f * u, 58f * u, 47f * u, 58f * u)
            quadraticBezierTo(53f * u, 58f * u, 53f * u, 63f * u)
            lineTo(53f * u, 67f * u)
        }
        drawPath(shoulders, ink, style = glyphStroke)
        // Head.
        drawCircle(ink, radius = 4.4f * u, center = Offset(47f * u, 50.5f * u), style = Stroke(width = 3.1f * u))
        // Text lines.
        drawLine(ink, Offset(59f * u, 48f * u), Offset(71f * u, 48f * u), 3.1f * u, StrokeCap.Round)
        drawLine(ink, Offset(59f * u, 57f * u), Offset(67.5f * u, 57f * u), 3.1f * u, StrokeCap.Round)
        // Amber signal dot.
        drawCircle(Color(0xFFFFB020), radius = 1.3f * u, center = Offset(36.8f * u, 71.8f * u))
    }
}

@Composable
fun EyeGlyph(
    visible: Boolean,
    modifier: Modifier = Modifier.size(20.dp),
    tint: Color = LocalCt.current.textMuted,
) {
    Canvas(modifier) {
        val w = this.size.width
        val h = this.size.height
        val stroke = Stroke(width = w * 0.09f, cap = StrokeCap.Round)
        drawOval(
            color = tint,
            topLeft = Offset(w * 0.08f, h * 0.27f),
            size = Size(w * 0.84f, h * 0.46f),
            style = stroke,
        )
        drawCircle(color = tint, radius = w * 0.13f, center = Offset(w * 0.5f, h * 0.5f))
        if (!visible) {
            drawLine(
                color = tint,
                start = Offset(w * 0.16f, h * 0.84f),
                end = Offset(w * 0.84f, h * 0.16f),
                strokeWidth = w * 0.09f,
                cap = StrokeCap.Round,
            )
        }
    }
}

/** Avatar with optional auth-loaded photo; falls back to deterministic coloured initials. */
@Composable
fun CtAvatar(
    name: String,
    photoKey: String?,
    loadPhoto: (suspend () -> ByteArray?)? = null,
    size: Dp = 44.dp,
) {
    var bitmap by remember(photoKey) { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(photoKey) {
        if (photoKey != null && loadPhoto != null) {
            val cached = PhotoCache.get(photoKey)
            val bytes = cached ?: withContext(Dispatchers.IO) { loadPhoto() }?.also { PhotoCache.put(photoKey, it) }
            if (bytes != null) {
                bitmap = withContext(Dispatchers.IO) {
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                }
            }
        }
    }
    val colors = LocalCt.current
    val boxBg = if (colors.dark) Color(0xFF12312B) else colors.accent
    val boxInk = if (colors.dark) Color(0xFFDFF2EC) else colors.onAccent
    val boxBorder = if (colors.dark) Color(0xFF2A544C) else colors.borderStrong
    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(2.dp))
            .background(if (bitmap != null) colors.surfaceRaised else boxBg)
            .border(1.dp, boxBorder, RoundedCornerShape(2.dp)),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap!!,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(size),
            )
        } else {
            Text(
                ContactRules.initials(name),
                color = boxInk,
                fontFamily = CtSans,
                fontSize = (size.value * 0.36f).sp,
                fontWeight = FontWeight.Black,
                letterSpacing = (-0.5).sp,
            )
        }
    }
}

@Composable
fun CtTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    isError: Boolean = false,
    singleLine: Boolean = true,
    minLines: Int = 1,
    password: Boolean = false,
    passwordVisible: Boolean = false,
    onTogglePassword: (() -> Unit)? = null,
    keyboardType: KeyboardType = KeyboardType.Text,
    imeAction: ImeAction = ImeAction.Next,
    onImeAction: (() -> Unit)? = null,
    placeholder: String? = null,
) {
    val colors = LocalCt.current
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label, fontFamily = CtMono, fontSize = 10.5.sp, letterSpacing = 0.5.sp) },
        placeholder = placeholder?.let { { Text(it, fontFamily = CtSans, fontSize = 14.sp) } },
        textStyle = androidx.compose.ui.text.TextStyle(fontFamily = CtSans, fontSize = 14.sp, color = colors.text),
        shape = RoundedCornerShape(1.dp),
        singleLine = singleLine,
        minLines = minLines,
        enabled = enabled,
        isError = isError,
        modifier = modifier.fillMaxWidth(),
        keyboardOptions = KeyboardOptions(keyboardType = keyboardType, imeAction = imeAction),
        keyboardActions = KeyboardActions(
            onDone = { onImeAction?.invoke() },
            onNext = { onImeAction?.invoke() },
            onGo = { onImeAction?.invoke() },
        ),
        visualTransformation = if (password && !passwordVisible) {
            PasswordVisualTransformation()
        } else {
            VisualTransformation.None
        },
        trailingIcon = if (password && onTogglePassword != null) {
            {
                IconButton(onClick = onTogglePassword) {
                    EyeGlyph(visible = passwordVisible)
                }
            }
        } else {
            null
        },
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = colors.text,
            unfocusedTextColor = colors.text,
            disabledTextColor = colors.textMuted,
            focusedContainerColor = colors.inputBg,
            unfocusedContainerColor = colors.inputBg,
            disabledContainerColor = colors.inputBg,
            cursorColor = colors.accentStrong,
            focusedBorderColor = colors.accentStrong,
            unfocusedBorderColor = colors.borderStrong,
            disabledBorderColor = colors.border,
            focusedPlaceholderColor = colors.textSubtle,
            unfocusedPlaceholderColor = colors.textSubtle,
            disabledPlaceholderColor = colors.textSubtle,
            focusedLabelColor = colors.accentStrong,
            unfocusedLabelColor = colors.textMuted,
            errorBorderColor = colors.danger,
            errorLabelColor = colors.danger,
        ),
    )
}

@Composable
fun CtPrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    busy: Boolean = false,
) {
    val colors = LocalCt.current
    Button(
        onClick = onClick,
        enabled = enabled && !busy,
        modifier = modifier,
        shape = CtCutSmall,
        colors = ButtonDefaults.buttonColors(
            containerColor = colors.accent,
            contentColor = colors.onAccent,
            disabledContainerColor = colors.accentSoft,
            disabledContentColor = colors.textSubtle,
        ),
    ) {
        if (busy) {
            CircularProgressIndicator(
                color = colors.onAccent,
                strokeWidth = 2.dp,
                modifier = Modifier.size(18.dp),
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(text, fontFamily = CtMono, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.6.sp)
    }
}

@Composable
fun CtOutlineButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val colors = LocalCt.current
    Button(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier,
        shape = CtCutSmall,
        colors = ButtonDefaults.buttonColors(
            containerColor = colors.surfaceRaised,
            contentColor = colors.text,
            disabledContainerColor = colors.surfaceRaised,
            disabledContentColor = colors.textSubtle,
        ),
    ) {
        Text(text, fontFamily = CtMono, fontSize = 10.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.6.sp)
    }
}

@Composable
fun CtErrorBanner(message: String, modifier: Modifier = Modifier) {
    val colors = LocalCt.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .background(colors.dangerSoft)
            .border(1.dp, colors.danger.copy(alpha = 0.45f), RoundedCornerShape(1.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Text(message, color = colors.danger, fontSize = 12.sp)
    }
}

@Composable
fun CtLabelPill(name: String, colorHex: String, modifier: Modifier = Modifier) {
    val colors = LocalCt.current
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(1.dp))
            .background(if (colors.dark) colors.surface else colors.text)
            .border(1.dp, if (colors.dark) colors.border else colors.text, RoundedCornerShape(1.dp))
            .padding(horizontal = 6.dp, vertical = 3.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            Modifier
                .size(6.dp)
                .clip(RoundedCornerShape(1.dp))
                .background(Color(ContactRules.parseHexColor(colorHex))),
        )
        Text(
            name.uppercase(),
            color = if (colors.dark) colors.accent else colors.accent,
            fontSize = 9.sp,
            fontFamily = CtMono,
            letterSpacing = 0.5.sp,
        )
    }
}

@Composable
fun CtSectionCard(title: String, content: @Composable () -> Unit) {
    val colors = LocalCt.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(1.dp))
            .background(colors.surfaceRaised)
            .border(1.dp, colors.border, RoundedCornerShape(1.dp))
            .padding(15.dp),
    ) {
        Text(
            title.uppercase(),
            color = colors.textSubtle,
            fontSize = 9.sp,
            fontFamily = CtMono,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 1.sp,
        )
        Spacer(Modifier.height(10.dp))
        content()
    }
}
