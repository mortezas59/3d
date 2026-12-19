package com.example.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExportSheet(
    isExporting: Boolean,
    isTransparentBg: Boolean,
    onDismiss: () -> Unit,
    onExport: (width: Int, height: Int, format: String, transparent: Boolean, shareAfter: Boolean) -> Unit
) {
    var selectedRatio by remember { mutableStateOf(ExportRatio.SQUARE) }
    var format by remember { mutableStateOf("png") }
    var transparent by remember(isTransparentBg) { mutableStateOf(isTransparentBg) }
    var customW by remember { mutableStateOf("3000") }
    var customH by remember { mutableStateOf("3000") }

    val finalW = if (selectedRatio == ExportRatio.CUSTOM) {
        (customW.toIntOrNull() ?: 3000).coerceIn(512, 4096)
    } else selectedRatio.width
    val finalH = if (selectedRatio == ExportRatio.CUSTOM) {
        (customH.toIntOrNull() ?: 3000).coerceIn(512, 4096)
    } else selectedRatio.height

    ModalBottomSheet(
        onDismissRequest = { if (!isExporting) onDismiss() },
        containerColor = StudioSurface,
        contentColor = TextPrimary,
        dragHandle = { BottomSheetDefaults.DragHandle(color = StudioBorder) }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .navigationBarsPadding()
                .padding(bottom = 18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.HighQuality, contentDescription = null, tint = CreamGold)
                    Text("خروجی حرفه‌ای تا ۳۰۰۰ پیکسل", style = MaterialTheme.typography.titleMedium)
                }
                Text(
                    text = "${finalW}×${finalH}",
                    style = MaterialTheme.typography.labelLarge,
                    color = CreamGoldBright
                )
            }

            // Format selection
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FormatChip("PNG", format == "png" && !transparent, { format = "png"; transparent = false }, Modifier.weight(1f))
                FormatChip("PNG شفاف", format == "png" && transparent, { format = "png"; transparent = true }, Modifier.weight(1f))
                FormatChip("JPG", format == "jpg", { format = "jpg"; transparent = false }, Modifier.weight(1f))
            }

            // Aspect ratio chips
            Text("نسبت تصویر", style = MaterialTheme.typography.labelLarge, color = TextSecondary)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ExportRatio.entries.forEach { ratio ->
                    val selected = selectedRatio == ratio
                    Box(
                        modifier = Modifier
                            .minimumInteractiveComponentSize()
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) CreamGold else StudioSurfaceElevated)
                            .border(1.dp, if (selected) CreamGold else StudioBorder, RoundedCornerShape(12.dp))
                            .clickable { selectedRatio = ratio }
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = ratio.labelFa,
                            color = if (selected) ObsidianInk else TextPrimary,
                            style = MaterialTheme.typography.labelLarge
                        )
                    }
                }
            }

            if (selectedRatio == ExportRatio.CUSTOM) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = customW,
                        onValueChange = { customW = it.filter(Char::isDigit).take(4) },
                        label = { Text("عرض (px)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                    OutlinedTextField(
                        value = customH,
                        onValueChange = { customH = it.filter(Char::isDigit).take(4) },
                        label = { Text("ارتفاع (px)") },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedButton(
                    onClick = { onExport(finalW, finalH, format, transparent, true) },
                    enabled = !isExporting,
                    modifier = Modifier
                        .weight(1f)
                        .height(50.dp)
                        .testTag("export_share_button")
                ) {
                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("اشتراک‌گذاری")
                }
                Button(
                    onClick = { onExport(finalW, finalH, format, transparent, false) },
                    enabled = !isExporting,
                    modifier = Modifier
                        .weight(1.35f)
                        .height(50.dp)
                        .testTag("export_save_button"),
                    colors = ButtonDefaults.buttonColors(containerColor = CreamGold, contentColor = ObsidianInk)
                ) {
                    if (isExporting) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            color = ObsidianInk,
                            strokeWidth = 2.dp
                        )
                        Spacer(Modifier.width(8.dp))
                        Text("در حال رندر...")
                    } else {
                        Icon(Icons.Rounded.SaveAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("ذخیره در گالری")
                    }
                }
            }
        }
    }
}

@Composable
private fun FormatChip(label: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (selected) CreamGold else StudioSurfaceElevated,
        contentColor = if (selected) ObsidianInk else TextPrimary,
        modifier = modifier.height(48.dp)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Text(label, style = MaterialTheme.typography.labelLarge)
        }
    }
}

@Composable
fun SaveFavoriteDialog(
    onDismiss: () -> Unit,
    onSave: (String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = StudioSurface,
        titleContentColor = CreamGoldBright,
        textContentColor = TextPrimary,
        title = { Text("ذخیره سبک محبوب") },
        text = {
            OutlinedTextField(
                value = name,
                onValueChange = { name = it.take(28) },
                label = { Text("نام سبک") },
                placeholder = { Text("مثلاً: طلایی خاص من") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
        },
        confirmButton = {
            Button(
                onClick = { onSave(name.trim().ifEmpty { "سبک محبوب" }) },
                colors = ButtonDefaults.buttonColors(containerColor = CreamGold, contentColor = ObsidianInk)
            ) {
                Text("ذخیره")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("انصراف", color = TextSecondary) }
        }
    )
}

@Composable
fun AboutDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = StudioSurface,
        titleContentColor = CreamGoldBright,
        textContentColor = TextPrimary,
        icon = {
            Icon(
                Icons.Rounded.ViewInAr,
                contentDescription = null,
                tint = CreamGold,
                modifier = Modifier.size(36.dp)
            )
        },
        title = { Text("3D Mockup", fontWeight = FontWeight.Bold) },
        text = {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "استودیو آفلاین ساخت متن و استیکر سه‌بعدی واقعی فارسی و انگلیسی",
                    style = MaterialTheme.typography.bodyMedium,
                    textAlign = TextAlign.Center,
                    color = TextSecondary
                )
                HorizontalDivider(color = StudioBorder)
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = StudioSurfaceElevated,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = "طراحی و ساخت: مهندس صفی‌زاده",
                        style = MaterialTheme.typography.titleMedium,
                        color = CreamGoldBright,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(vertical = 14.dp, horizontal = 12.dp)
                    )
                }
                Text(
                    text = "موتور: Three.js + OpenType.js + HarfBuzz WASM\nکاملاً آفلاین و بدون نیاز به سرور",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted,
                    textAlign = TextAlign.Center
                )
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = CreamGold, contentColor = ObsidianInk)
            ) {
                Text("بستن")
            }
        }
    )
}
