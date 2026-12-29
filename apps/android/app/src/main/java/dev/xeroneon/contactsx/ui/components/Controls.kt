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
 * Paper Signal mark: warm paper plate + acid-lime wedge + carbon-ink slab
 * holding a cream contact card with lime tab and punched holes.
 */
@Composable
fun LogoMark(size: Dp = 64.dp) {
    Canvas(Modifier.size(size).clip(RoundedCornerShape(size * 0.2f))) {
        val s = this.size.minDimension
        val u = s / 108f
        fun poly(points: List<Pair<Float, Float>>, color: Color, stroke: Color? = null, sw: Float = 0f) {
            val path = Path().apply {
                moveTo(points[0].first * u, points[0].second * u)
                for (i in 1 until points.size) lineTo(points[i].first * u, points[i].second * u)
                close()
            }
            drawPath(path, color)
            if (stroke != null) drawPath(path, stroke, style = Stroke(width = sw * u, join = StrokeJoin.Round))
        }
        // Warm paper plate.
        drawRect(Color(0xFFF2F0E8))
        // Acid-lime diagonal wedge.
        val wedge = Path().apply {
            moveTo(108f * u, 0f)
            lineTo(108f * u, 108f * u)
            lineTo(0f, 108f * u)
            close()
        }
        drawPath(wedge, Color(0xFFC8FF14))
        // Carbon-ink chamfered slab.
        poly(
            listOf(40f to 26f, 68f to 26f, 82f to 40f, 82f to 68f, 68f to 82f, 40f to 82f, 26f to 68f, 26f to 40f),
            Color(0xFF0A0B09),
        )
        // Cream contact card with clipped bottom-right corner.
        poly(listOf(38f to 36f, 70f to 36f, 70f to 61f, 63f to 68f, 38f to 68f), Color(0xFFFBFAF4))
        val ink = Color(0xFF0A0B09)
        val glyphStroke = Stroke(width = 2.8f * u, cap = StrokeCap.Round, join = StrokeJoin.Round)
        // Shoulders.
        val shoulders = Path().apply {
            moveTo(42f * u, 64f * u)
            lineTo(42f * u, 61f * u)
            quadraticBezierTo(42f * u, 55f * u, 48f * u, 55f * u)
            quadraticBezierTo(54f * u, 55f * u, 54f * u, 61f * u)
            lineTo(54f * u, 64f * u)
        }
        drawPath(shoulders, ink, style = glyphStroke)
        // Head.
        drawCircle(ink, radius = 4f * u, center = Offset(48f * u, 47f * u), style = Stroke(width = 2.8f * u))
        // Text lines.
        drawLine(ink, Offset(58f * u, 45f * u), Offset(67f * u, 45f * u), 2.8f * u, StrokeCap.Round)
        drawLine(ink, Offset(58f * u, 53f * u), Offset(64f * u, 53f * u), 2.8f * u, StrokeCap.Round)
        // Lime seal sticker with ink plus.
        val seal = Offset(70f * u, 70f * u)
        val sealR = 6f * u
        drawCircle(Color(0xFFC8FF14), radius = sealR, center = seal)
        drawCircle(ink, radius = sealR, center = seal, style = Stroke(width = 1.5f * u))
        drawLine(ink, Offset(seal.x - 2.5f * u, seal.y), Offset(seal.x + 2.5f * u, seal.y), 2f * u, StrokeCap.Round)
        drawLine(ink, Offset(seal.x, seal.y - 2.5f * u), Offset(seal.x, seal.y + 2.5f * u), 2f * u, StrokeCap.Round)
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
    val boxBg = Color(0xFF0A0B09)
    val boxInk = Color(0xFFC8FF14)
    val boxBorder = Color(0xFF0A0B09)
    Box(
        modifier = Modifier
            .size(size)
            .clip(CtCutSmall)
            .background(if (bitmap != null) colors.surfaceRaised else boxBg)
            .border(1.dp, boxBorder, CtCutSmall),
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
        label = {
            Text(
                label.uppercase(),
                fontFamily = CtMono,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 1.1.sp,
                modifier = Modifier.background(colors.inputBg).padding(horizontal = 4.dp),
            )
        },
        placeholder = placeholder?.let { { Text(it, fontFamily = CtSans, fontSize = 13.sp, color = colors.textSubtle) } },
        textStyle = androidx.compose.ui.text.TextStyle(fontFamily = CtSans, fontSize = 14.sp, color = colors.text),
        shape = CtCutSmall,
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
            cursorColor = colors.text,
            focusedBorderColor = colors.text,
            unfocusedBorderColor = colors.borderStrong,
            disabledBorderColor = colors.border,
            focusedPlaceholderColor = colors.textSubtle,
            unfocusedPlaceholderColor = colors.textSubtle,
            disabledPlaceholderColor = colors.textSubtle,
            focusedLabelColor = colors.text,
            unfocusedLabelColor = colors.textSubtle,
            disabledLabelColor = colors.textSubtle,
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
        Text(
            text.uppercase(),
            color = colors.onAccent,
            fontFamily = CtMono,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.3.sp,
        )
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
        modifier = modifier.border(1.dp, colors.borderStrong, CtCutSmall),
        shape = CtCutSmall,
        colors = ButtonDefaults.buttonColors(
            containerColor = colors.surface,
            contentColor = colors.text,
            disabledContainerColor = colors.surface,
            disabledContentColor = colors.textSubtle,
        ),
    ) {
        Text(
            text.uppercase(),
            color = colors.text,
            fontFamily = CtMono,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.8.sp,
        )
    }
}

@Composable
fun CtErrorBanner(message: String, modifier: Modifier = Modifier) {
    val colors = LocalCt.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(CtCutSmall)
            .background(colors.dangerSoft)
            .border(1.dp, colors.danger, CtCutSmall)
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
            .clip(CtCutSmall)
            .background(colors.accentSoft)
            .border(1.dp, colors.borderStrong, CtCutSmall)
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
            color = colors.text,
            fontSize = 9.sp,
            fontFamily = CtMono,
            fontWeight = FontWeight.SemiBold,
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
