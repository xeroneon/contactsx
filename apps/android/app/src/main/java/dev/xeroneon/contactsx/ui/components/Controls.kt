package dev.xeroneon.contactsx.ui.components

import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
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
        val r = s * 18f / 64f
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF5EEAD4), Color(0xFF14B8A6), Color(0xFF0D9488)),
                start = Offset.Zero,
                end = Offset(s, s),
            ),
            topLeft = Offset.Zero,
            size = Size(s, s),
            cornerRadius = CornerRadius(r, r),
        )
        val u = s / 108f
        val stroke = Stroke(width = 4f * u, cap = StrokeCap.Round, join = StrokeJoin.Round)
        // Card outline x30..78, y38..70, r7
        drawRoundRect(
            color = Color.White,
            topLeft = Offset(30f * u, 38f * u),
            size = Size(48f * u, 32f * u),
            cornerRadius = CornerRadius(7f * u, 7f * u),
            style = stroke,
        )
        // Head circle centre (41.5, 49.5) r 4.5
        drawCircle(
            color = Color.White,
            radius = 4.5f * u,
            center = Offset(41.5f * u, 49.5f * u),
            style = stroke,
        )
        // Shoulders open rounded-top box x34..49, y56.5..64
        val shoulders = Path().apply {
            moveTo(34f * u, 64f * u)
            lineTo(34f * u, 62f * u)
            quadraticBezierTo(34f * u, 56.5f * u, 39.5f * u, 56.5f * u)
            lineTo(43.5f * u, 56.5f * u)
            quadraticBezierTo(49f * u, 56.5f * u, 49f * u, 62f * u)
            lineTo(49f * u, 64f * u)
        }
        drawPath(shoulders, Color.White, style = stroke)
        drawLine(Color.White, Offset(54f * u, 47.5f * u), Offset(72f * u, 47.5f * u), 4f * u, StrokeCap.Round)
        drawLine(Color.White, Offset(54f * u, 56.5f * u), Offset(66f * u, 56.5f * u), 4f * u, StrokeCap.Round)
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
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(if (bitmap != null) colors.surfaceRaised else Color(ContactRules.avatarColor(name))),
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
                color = Color.White,
                fontSize = (size.value * 0.34f).sp,
                fontWeight = FontWeight.SemiBold,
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
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it) } },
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
        shape = RoundedCornerShape(12.dp),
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
        shape = RoundedCornerShape(14.dp),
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
        Text(text, fontWeight = FontWeight.SemiBold)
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
        shape = RoundedCornerShape(14.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = colors.surfaceRaised,
            contentColor = colors.text,
            disabledContainerColor = colors.surfaceRaised,
            disabledContentColor = colors.textSubtle,
        ),
    ) {
        Text(text, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun CtErrorBanner(message: String, modifier: Modifier = Modifier) {
    val colors = LocalCt.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(colors.dangerSoft)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) {
        Text(message, color = colors.danger, fontSize = 13.sp)
    }
}

@Composable
fun CtLabelPill(name: String, colorHex: String, modifier: Modifier = Modifier) {
    val colors = LocalCt.current
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(999.dp))
            .background(colors.surfaceHover)
            .padding(horizontal = 9.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(Color(ContactRules.parseHexColor(colorHex))),
        )
        Text(name, color = colors.text, fontSize = 12.sp)
    }
}

@Composable
fun CtSectionCard(title: String, content: @Composable () -> Unit) {
    val colors = LocalCt.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(colors.surfaceRaised)
            .padding(16.dp),
    ) {
        Text(
            title.uppercase(),
            color = colors.textSubtle,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            letterSpacing = 0.8.sp,
        )
        Spacer(Modifier.height(10.dp))
        content()
    }
}
