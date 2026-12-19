package com.example.ui

import android.graphics.Color as AndroidColor
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Colorize
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.ui.theme.*
import kotlin.math.*

private val STUDIO_SWATCHES = listOf(
    "#0C0D10", "#1E1E24", "#FFFFFF", "#F6F3ED", "#ECE4D5",
    "#D9DDE2", "#E5BC5F", "#F2C144", "#B89340", "#F0262D",
    "#C2185B", "#1565C0", "#00897B", "#4E342E"
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ColorPickerSheet(
    target: ColorTarget,
    initialHex: String,
    initialAlpha: Float,
    showAlpha: Boolean,
    onDismiss: () -> Unit,
    onEyedropper: () -> Unit,
    onConfirm: (hex: String, alpha: Float) -> Unit
) {
    val initHsv = remember(initialHex) {
        val hsv = FloatArray(3)
        try {
            AndroidColor.colorToHSV(AndroidColor.parseColor(initialHex), hsv)
        } catch (_: Exception) {
            hsv[0] = 35f; hsv[1] = 0.2f; hsv[2] = 0.9f
        }
        hsv
    }

    var hue by remember { mutableFloatStateOf(initHsv[0]) }
    var sat by remember { mutableFloatStateOf(initHsv[1]) }
    var value by remember { mutableFloatStateOf(initHsv[2]) }
    var alpha by remember { mutableFloatStateOf(initialAlpha.coerceIn(0f, 1f)) }

    val currentColor = remember(hue, sat, value) {
        Color(AndroidColor.HSVToColor(floatArrayOf(hue, sat, value)))
    }
    val currentHex = remember(hue, sat, value) {
        val argb = AndroidColor.HSVToColor(floatArrayOf(hue, sat, value))
        String.format("#%06X", argb and 0xFFFFFF)
    }
    var hexInput by remember(currentHex) { mutableStateOf(currentHex) }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        containerColor = StudioSurface,
        contentColor = TextPrimary,
        dragHandle = { BottomSheetDefaults.DragHandle(color = StudioBorder) }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .navigationBarsPadding()
                .padding(bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = target.titleFa,
                    style = MaterialTheme.typography.titleMedium,
                    color = CreamGoldBright
                )
                Row(verticalAlignment = Alignment.CenterVertically) {
                    FilledTonalIconButton(
                        onClick = onEyedropper,
                        modifier = Modifier.testTag("eyedropper_button"),
                        colors = IconButtonDefaults.filledTonalIconButtonColors(
                            containerColor = StudioSurfaceHighest,
                            contentColor = CreamGold
                        )
                    ) {
                        Icon(Icons.Rounded.Colorize, contentDescription = "قطره‌چکان از بوم")
                    }
                    Spacer(Modifier.width(4.dp))
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Rounded.Close, contentDescription = "بستن")
                    }
                }
            }

            // Color Wheel + Live preview
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                Box(
                    modifier = Modifier
                        .size(188.dp)
                        .testTag("color_wheel")
                        .pointerInput(Unit) {
                            detectTapGestures { offset ->
                                val r = size.width / 2f
                                val dx = offset.x - r
                                val dy = offset.y - r
                                val dist = sqrt(dx * dx + dy * dy).coerceAtMost(r)
                                var angle = Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat()
                                if (angle < 0) angle += 360f
                                hue = angle
                                sat = (dist / r).coerceIn(0f, 1f)
                            }
                        }
                        .pointerInput(Unit) {
                            detectDragGestures { change, _ ->
                                change.consume()
                                val r = size.width / 2f
                                val dx = change.position.x - r
                                val dy = change.position.y - r
                                val dist = sqrt(dx * dx + dy * dy).coerceAtMost(r)
                                var angle = Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat()
                                if (angle < 0) angle += 360f
                                hue = angle
                                sat = (dist / r).coerceIn(0f, 1f)
                            }
                        }
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val radius = size.minDimension / 2f
                        val center = Offset(size.width / 2f, size.height / 2f)
                        val sweepColors = listOf(
                            Color.Red, Color.Yellow, Color.Green, Color.Cyan,
                            Color.Blue, Color.Magenta, Color.Red
                        )
                        drawCircle(
                            brush = Brush.sweepGradient(sweepColors, center = center),
                            radius = radius,
                            center = center
                        )
                        drawCircle(
                            brush = Brush.radialGradient(
                                colors = listOf(Color.White, Color.Transparent),
                                center = center,
                                radius = radius
                            ),
                            radius = radius,
                            center = center
                        )
                        drawCircle(
                            color = StudioBorder,
                            radius = radius,
                            center = center,
                            style = Stroke(width = 3f)
                        )
                        val rad = Math.toRadians(hue.toDouble())
                        val selX = center.x + (sat * radius * cos(rad)).toFloat()
                        val selY = center.y + (sat * radius * sin(rad)).toFloat()
                        drawCircle(Color.Black.copy(alpha = 0.55f), 14f, Offset(selX, selY), style = Stroke(6f))
                        drawCircle(Color.White, 12f, Offset(selX, selY), style = Stroke(4f))
                    }
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.width(120.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(64.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(currentColor.copy(alpha = alpha))
                            .border(2.dp, StudioBorder, RoundedCornerShape(16.dp))
                    )
                    OutlinedTextField(
                        value = hexInput,
                        onValueChange = { raw ->
                            hexInput = raw.take(7)
                            if (Regex("^#[0-9a-fA-F]{6}$").matches(hexInput)) {
                                try {
                                    val hsv = FloatArray(3)
                                    AndroidColor.colorToHSV(AndroidColor.parseColor(hexInput), hsv)
                                    hue = hsv[0]; sat = hsv[1]; value = hsv[2]
                                } catch (_: Exception) {}
                            }
                        },
                        singleLine = true,
                        label = { Text("کد رنگ", style = MaterialTheme.typography.labelSmall) },
                        textStyle = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }

            // Brightness (Value) Slider
            LabeledSlider(
                label = "تیرگی / روشنایی",
                value = value,
                valueLabel = "${(value * 100).toInt()}%",
                range = 0f..1f,
                onValueChange = { value = it }
            )

            // Opacity (Alpha) Slider
            if (showAlpha) {
                LabeledSlider(
                    label = "شفافیت",
                    value = alpha,
                    valueLabel = "${(alpha * 100).toInt()}%",
                    range = 0.1f..1f,
                    onValueChange = { alpha = it }
                )
            }

            // Quick swatches
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                STUDIO_SWATCHES.forEach { hex ->
                    val swColor = remember(hex) { Color(AndroidColor.parseColor(hex)) }
                    Box(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(swColor)
                            .border(
                                width = if (currentHex.equals(hex, ignoreCase = true)) 2.5.dp else 1.dp,
                                color = if (currentHex.equals(hex, ignoreCase = true)) CreamGold else StudioBorder,
                                shape = CircleShape
                            )
                            .clickable {
                                val hsv = FloatArray(3)
                                AndroidColor.colorToHSV(AndroidColor.parseColor(hex), hsv)
                                hue = hsv[0]; sat = hsv[1]; value = hsv[2]
                            }
                    )
                }
            }

            Button(
                onClick = { onConfirm(currentHex, alpha) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(50.dp)
                    .testTag("confirm_color_button"),
                colors = ButtonDefaults.buttonColors(containerColor = CreamGold, contentColor = ObsidianInk)
            ) {
                Text("اعمال رنگ", style = MaterialTheme.typography.titleSmall)
            }
        }
    }
}
