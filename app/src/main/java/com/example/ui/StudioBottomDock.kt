package com.example.ui

import android.graphics.Color as AndroidColor
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.FormatAlignLeft
import androidx.compose.material.icons.automirrored.rounded.FormatAlignRight
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.ui.theme.*

@Composable
fun StudioBottomDock(
    state: StudioUiState,
    activeTab: StudioTab,
    onTabSelected: (StudioTab) -> Unit,
    onShowcase: (String) -> Unit,
    onUpdateText: (String) -> Unit,
    onAddTextLayer: (String) -> Unit,
    onSelectLayer: (String) -> Unit,
    onDuplicateLayer: (String) -> Unit,
    onDeleteLayer: (String) -> Unit,
    onToggleLayerVisibility: (String) -> Unit,
    onSelectFont: (String) -> Unit,
    onImportFontClick: () -> Unit,
    onUpdateLayerNum: (String, Float, Boolean) -> Unit,
    onToggleOutline: (Boolean) -> Unit,
    onAlignChange: (String) -> Unit,
    onApplyPreset: (String, Boolean) -> Unit,
    onSaveFavoriteClick: () -> Unit,
    onDeleteFavorite: (String) -> Unit,
    onOpenColorPicker: (ColorTarget, String, Float) -> Unit,
    onSetBackground: (String) -> Unit,
    onUpdateBgFloat: (String, Float) -> Unit,
    onPickBgImage: () -> Unit,
    onPickStickerImage: () -> Unit,
    onSetCameraPreset: (String) -> Unit,
    onSetCameraParam: (String, Float) -> Unit,
    onSetLightParam: (String, Float) -> Unit,
    onOpenExport: () -> Unit,
    onOpenAbout: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        color = StudioSurface,
        tonalElevation = 8.dp,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
        ) {
            // Subtle handle indicator
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 6.dp, bottom = 2.dp),
                contentAlignment = Alignment.Center
            ) {
                Box(
                    modifier = Modifier
                        .width(34.dp)
                        .height(3.5.dp)
                        .clip(CircleShape)
                        .background(StudioBorder)
                )
            }

            // Active compact tool tray (~155dp so 3D canvas stays ~75% of screen!)
            AnimatedContent(
                targetState = activeTab,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(142.dp),
                label = "dock_tab"
            ) { tab ->
                when (tab) {
                    StudioTab.TEXT -> TextTabPanel(
                        state = state,
                        onShowcase = onShowcase,
                        onUpdateText = onUpdateText,
                        onAddTextLayer = onAddTextLayer,
                        onSelectLayer = onSelectLayer,
                        onDuplicateLayer = onDuplicateLayer,
                        onDeleteLayer = onDeleteLayer,
                        onToggleLayerVisibility = onToggleLayerVisibility,
                        onSelectFont = onSelectFont,
                        onImportFontClick = onImportFontClick,
                        onAlignChange = onAlignChange,
                        onUpdateLayerNum = onUpdateLayerNum
                    )
                    StudioTab.STYLE -> StyleTabPanel(
                        state = state,
                        onApplyPreset = onApplyPreset,
                        onSaveFavoriteClick = onSaveFavoriteClick,
                        onDeleteFavorite = onDeleteFavorite,
                        onUpdateLayerNum = onUpdateLayerNum,
                        onToggleOutline = onToggleOutline,
                        onOpenColorPicker = onOpenColorPicker
                    )
                    StudioTab.BACKGROUND -> BackgroundTabPanel(
                        state = state,
                        onSetBackground = onSetBackground,
                        onUpdateBgFloat = onUpdateBgFloat,
                        onPickBgImage = onPickBgImage,
                        onOpenColorPicker = onOpenColorPicker
                    )
                    StudioTab.TOOLS -> ToolsTabPanel(
                        state = state,
                        onPickStickerImage = onPickStickerImage,
                        onSetCameraPreset = onSetCameraPreset,
                        onSetCameraParam = onSetCameraParam,
                        onSetLightParam = onSetLightParam,
                        onOpenExport = onOpenExport,
                        onOpenAbout = onOpenAbout
                    )
                }
            }

            HorizontalDivider(color = StudioBorder.copy(alpha = 0.45f))

            // 4 Bottom Tabs: متن / سبک / پس‌زمینه / ابزار
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                DockNavItem(StudioTab.TEXT.titleFa, Icons.Rounded.TextFields, activeTab == StudioTab.TEXT, "tab_text") {
                    onTabSelected(StudioTab.TEXT)
                }
                DockNavItem(StudioTab.STYLE.titleFa, Icons.Rounded.Palette, activeTab == StudioTab.STYLE, "tab_style") {
                    onTabSelected(StudioTab.STYLE)
                }
                DockNavItem(StudioTab.BACKGROUND.titleFa, Icons.Rounded.Wallpaper, activeTab == StudioTab.BACKGROUND, "tab_bg") {
                    onTabSelected(StudioTab.BACKGROUND)
                }
                DockNavItem(StudioTab.TOOLS.titleFa, Icons.Rounded.Tune, activeTab == StudioTab.TOOLS, "tab_tools") {
                    onTabSelected(StudioTab.TOOLS)
                }
            }
        }
    }
}

@Composable
private fun DockNavItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    tag: String,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .minimumInteractiveComponentSize()
            .clip(RoundedCornerShape(14.dp))
            .background(if (selected) CreamGold.copy(alpha = 0.16f) else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 18.dp, vertical = 6.dp)
            .testTag(tag),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (selected) CreamGoldBright else TextSecondary,
            modifier = Modifier.size(20.dp)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = if (selected) CreamGoldBright else TextSecondary
        )
    }
}

@Composable
private fun TextTabPanel(
    state: StudioUiState,
    onShowcase: (String) -> Unit,
    onUpdateText: (String) -> Unit,
    onAddTextLayer: (String) -> Unit,
    onSelectLayer: (String) -> Unit,
    onDuplicateLayer: (String) -> Unit,
    onDeleteLayer: (String) -> Unit,
    onToggleLayerVisibility: (String) -> Unit,
    onSelectFont: (String) -> Unit,
    onImportFontClick: () -> Unit,
    onAlignChange: (String) -> Unit,
    onUpdateLayerNum: (String, Float, Boolean) -> Unit
) {
    var sub by remember { mutableStateOf("edit") } // edit | layers | fonts | samples
    val layer = state.selectedLayer
    var draftText by remember(layer?.id, layer?.text) { mutableStateOf(layer?.text.orEmpty()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Icon strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ToolChip("ویرایش متن", Icons.Rounded.Edit, sub == "edit") { sub = "edit" }
            ToolChip("فونت‌ها", Icons.Rounded.FontDownload, sub == "fonts") { sub = "fonts" }
            ToolChip("لایه‌ها (${state.layers.size})", Icons.Rounded.Layers, sub == "layers") { sub = "layers" }
            ToolChip("نمونه آماده", Icons.Rounded.AutoAwesome, sub == "samples") { sub = "samples" }
            ToolChip("افزودن متن", Icons.Rounded.Add, false) { onAddTextLayer("متن جدید") }
        }

        // Sub-panel content
        when (sub) {
            "edit" -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    OutlinedTextField(
                        value = draftText,
                        onValueChange = { draftText = it },
                        placeholder = { Text("متن فارسی یا انگلیسی...", style = MaterialTheme.typography.bodySmall) },
                        singleLine = false,
                        maxLines = 2,
                        textStyle = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier
                            .weight(1f)
                            .heightIn(min = 52.dp, max = 72.dp)
                            .testTag("text_input_field")
                    )
                    Button(
                        onClick = { onUpdateText(draftText) },
                        modifier = Modifier
                            .height(48.dp)
                            .testTag("apply_text_button"),
                        colors = ButtonDefaults.buttonColors(containerColor = CreamGold, contentColor = ObsidianInk),
                        contentPadding = PaddingValues(horizontal = 14.dp)
                    ) {
                        Text("اعمال", style = MaterialTheme.typography.labelLarge)
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    IconButton(onClick = { onAlignChange("right") }) {
                        Icon(
                            Icons.AutoMirrored.Rounded.FormatAlignRight,
                            contentDescription = "راست‌چین",
                            tint = if (layer?.align == "right") CreamGold else TextSecondary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    IconButton(onClick = { onAlignChange("center") }) {
                        Icon(
                            Icons.Rounded.FormatAlignCenter,
                            contentDescription = "وسط‌چین",
                            tint = if (layer?.align == "center") CreamGold else TextSecondary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    IconButton(onClick = { onAlignChange("left") }) {
                        Icon(
                            Icons.AutoMirrored.Rounded.FormatAlignLeft,
                            contentDescription = "چپ‌چین",
                            tint = if (layer?.align == "left") CreamGold else TextSecondary,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                    Spacer(Modifier.width(4.dp))
                    Box(Modifier.weight(1f)) {
                        LabeledSlider(
                            label = "اندازه",
                            value = layer?.scale ?: 1f,
                            valueLabel = "${((layer?.scale ?: 1f) * 100).toInt()}%",
                            range = 0.35f..2.2f,
                            onValueChange = { onUpdateLayerNum("scale", it, false) },
                            onValueChangeFinished = { onUpdateLayerNum("scale", layer?.scale ?: 1f, true) },
                            compact = true
                        )
                    }
                }
            }
            "fonts" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    FilledTonalButton(
                        onClick = onImportFontClick,
                        modifier = Modifier
                            .height(50.dp)
                            .testTag("import_font_button"),
                        colors = ButtonDefaults.filledTonalButtonColors(
                            containerColor = CreamGold.copy(alpha = 0.2f),
                            contentColor = CreamGoldBright
                        )
                    ) {
                        Icon(Icons.Rounded.UploadFile, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("افزودن TTF/OTF", style = MaterialTheme.typography.labelLarge)
                    }
                    state.fonts.forEach { font ->
                        val selected = layer?.fontId == font.id
                        Surface(
                            onClick = { onSelectFont(font.id) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (selected) CreamGold else StudioSurfaceElevated,
                            contentColor = if (selected) ObsidianInk else TextPrimary,
                            modifier = Modifier.height(50.dp)
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier.padding(horizontal = 14.dp)
                            ) {
                                Text(
                                    text = font.name,
                                    style = MaterialTheme.typography.labelLarge,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
                Text(
                    "فونت‌های افزوده‌شده روی گوشی شما (IndexedDB) حتی بعد از بستن اپ باقی می‌مانند.",
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
            }
            "layers" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    state.layers.forEach { item ->
                        val sel = item.id == state.selectedLayerId
                        Surface(
                            onClick = { onSelectLayer(item.id) },
                            shape = RoundedCornerShape(12.dp),
                            color = if (sel) CreamGold.copy(alpha = 0.2f) else StudioSurfaceElevated,
                            border = androidx.compose.foundation.BorderStroke(
                                1.dp, if (sel) CreamGold else StudioBorder
                            )
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier.padding(start = 10.dp, end = 2.dp, top = 2.dp, bottom = 2.dp)
                            ) {
                                Icon(
                                    if (item.type == "sticker") Icons.Rounded.Image else Icons.Rounded.Title,
                                    contentDescription = null,
                                    tint = if (sel) CreamGoldBright else TextSecondary,
                                    modifier = Modifier.size(16.dp)
                                )
                                Spacer(Modifier.width(6.dp))
                                Text(
                                    text = item.text.replace("\n", " ").ifBlank { "لایه" }.take(14),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (sel) CreamGoldBright else TextPrimary
                                )
                                IconButton(onClick = { onToggleLayerVisibility(item.id) }) {
                                    Icon(
                                        if (item.visible) Icons.Rounded.Visibility else Icons.Rounded.VisibilityOff,
                                        contentDescription = "نمایش/مخفی",
                                        modifier = Modifier.size(16.dp),
                                        tint = TextSecondary
                                    )
                                }
                                IconButton(onClick = { onDuplicateLayer(item.id) }) {
                                    Icon(
                                        Icons.Rounded.ContentCopy,
                                        contentDescription = "کپی",
                                        modifier = Modifier.size(16.dp),
                                        tint = TextSecondary
                                    )
                                }
                                if (state.layers.size > 1) {
                                    IconButton(onClick = { onDeleteLayer(item.id) }) {
                                        Icon(
                                            Icons.Rounded.DeleteOutline,
                                            contentDescription = "حذف",
                                            modifier = Modifier.size(16.dp),
                                            tint = AccentDanger
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
            "samples" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SampleCard("I ♥ 3D", "کرم استودیو", "#0C0D10", "#ECE4D5") { onShowcase("i_love_3d") }
                    SampleCard("مرتضی جان", "مشکی و کرم", "#0C0D10", "#ECE4D5") { onShowcase("morteza") }
                    SampleCard("فوتوجی", "مشکی کروم", "#08080A", "#DADDE2") { onShowcase("fotoji") }
                    SampleCard("بهنام تاج‌الدینی", "طلایی لوکس", "#151518", "#F2C144") { onShowcase("behnam_gold") }
                }
            }
        }
    }
}

@Composable
private fun StyleTabPanel(
    state: StudioUiState,
    onApplyPreset: (String, Boolean) -> Unit,
    onSaveFavoriteClick: () -> Unit,
    onDeleteFavorite: (String) -> Unit,
    onUpdateLayerNum: (String, Float, Boolean) -> Unit,
    onToggleOutline: (Boolean) -> Unit,
    onOpenColorPicker: (ColorTarget, String, Float) -> Unit
) {
    var sub by remember { mutableStateOf("presets") } // presets | depth | colors | outline
    val layer = state.selectedLayer

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ToolChip("سبک آماده", Icons.Rounded.Style, sub == "presets") { sub = "presets" }
            ToolChip("ضخامت و بوول", Icons.Rounded.Layers, sub == "depth") { sub = "depth" }
            ToolChip("رنگ‌ها", Icons.Rounded.ColorLens, sub == "colors") { sub = "colors" }
            ToolChip("حاشیه حروف", Icons.Rounded.BorderColor, sub == "outline") { sub = "outline" }
            ToolChip("ذخیره محبوب", Icons.Rounded.BookmarkAdd, false) { onSaveFavoriteClick() }
        }

        when (sub) {
            "presets" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    PresetSwatchCard("مشکی و کرم", "#0C0D10", "#ECE4D5", state.activePresetId == "black_cream") {
                        onApplyPreset("black_cream", true)
                    }
                    PresetSwatchCard("مشکی کروم", "#08080A", "#DADDE2", state.activePresetId == "black_chrome") {
                        onApplyPreset("black_chrome", true)
                    }
                    PresetSwatchCard("طلایی لوکس", "#151518", "#F2C144", state.activePresetId == "luxury_gold") {
                        onApplyPreset("luxury_gold", true)
                    }
                    PresetSwatchCard("مرمر طلایی", "#F6F3ED", "#E5BC5F", state.activePresetId == "white_marble_gold") {
                        onApplyPreset("white_marble_gold", true)
                    }
                    state.favorites.forEach { fav ->
                        Box {
                            PresetSwatchCard(fav.name, fav.frontColor, fav.sideColor, state.activePresetId == fav.id) {
                                onApplyPreset(fav.id, true)
                            }
                            Icon(
                                Icons.Rounded.Close,
                                contentDescription = "حذف سبک",
                                tint = AccentDanger,
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .size(16.dp)
                                    .background(StudioSurface, CircleShape)
                                    .clickable { onDeleteFavorite(fav.id) }
                            )
                        }
                    }
                }
            }
            "depth" -> {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    LabeledSlider(
                        label = "ضخامت اکسترود",
                        value = layer?.depth ?: 0.56f,
                        valueLabel = String.format("%.2f", layer?.depth ?: 0.56f),
                        range = 0.08f..2.2f,
                        onValueChange = { onUpdateLayerNum("depth", it, false) },
                        onValueChangeFinished = { onUpdateLayerNum("depth", layer?.depth ?: 0.56f, true) },
                        compact = true
                    )
                    LabeledSlider(
                        label = "اندازه بوول",
                        value = layer?.bevelSize ?: 0.022f,
                        valueLabel = String.format("%.3f", layer?.bevelSize ?: 0.022f),
                        range = 0.0f..0.09f,
                        onValueChange = { onUpdateLayerNum("bevelSize", it, false) },
                        onValueChangeFinished = { onUpdateLayerNum("bevelSize", layer?.bevelSize ?: 0.022f, true) },
                        compact = true
                    )
                }
            }
            "colors" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    ColorTargetButton("رویه", layer?.frontColor ?: "#0C0D10") {
                        onOpenColorPicker(ColorTarget.FRONT, layer?.frontColor ?: "#0C0D10", layer?.frontAlpha ?: 1f)
                    }
                    ColorTargetButton("دیواره", layer?.sideColor ?: "#ECE4D5") {
                        onOpenColorPicker(ColorTarget.SIDE, layer?.sideColor ?: "#ECE4D5", layer?.sideAlpha ?: 1f)
                    }
                    ColorTargetButton("قلب / آیکون", layer?.heartColor ?: "#F0262D") {
                        onOpenColorPicker(ColorTarget.HEART, layer?.heartColor ?: "#F0262D", 1f)
                    }
                }
                LabeledSlider(
                    label = "فلزی‌بودن دیواره",
                    value = layer?.metalness ?: 0.72f,
                    valueLabel = "${((layer?.metalness ?: 0.72f) * 100).toInt()}%",
                    range = 0f..1f,
                    onValueChange = { onUpdateLayerNum("metalness", it, false) },
                    onValueChangeFinished = { onUpdateLayerNum("metalness", layer?.metalness ?: 0.72f, true) },
                    compact = true
                )
            }
            "outline" -> {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Switch(
                            checked = layer?.outlineEnabled == true,
                            onCheckedChange = onToggleOutline
                        )
                        Text("فعال‌سازی حاشیه دور حروف", style = MaterialTheme.typography.bodySmall)
                    }
                    ColorTargetButton("رنگ حاشیه", layer?.outlineColor ?: "#E5BC5F") {
                        onOpenColorPicker(ColorTarget.OUTLINE, layer?.outlineColor ?: "#E5BC5F", 1f)
                    }
                }
                LabeledSlider(
                    label = "ضخامت حاشیه",
                    value = layer?.outlineSize ?: 0.032f,
                    valueLabel = String.format("%.3f", layer?.outlineSize ?: 0.032f),
                    range = 0.008f..0.09f,
                    onValueChange = { onUpdateLayerNum("outlineSize", it, false) },
                    onValueChangeFinished = { onUpdateLayerNum("outlineSize", layer?.outlineSize ?: 0.032f, true) },
                    compact = true
                )
            }
        }
    }
}

@Composable
private fun BackgroundTabPanel(
    state: StudioUiState,
    onSetBackground: (String) -> Unit,
    onUpdateBgFloat: (String, Float) -> Unit,
    onPickBgImage: () -> Unit,
    onOpenColorPicker: (ColorTarget, String, Float) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ToolChip("گرادیان کرم", Icons.Rounded.Gradient, state.bg.type == "gradient_cream") {
                onSetBackground("gradient_cream")
            }
            ToolChip("گرادیان نقره‌ای", Icons.Rounded.Contrast, state.bg.type == "gradient_silver") {
                onSetBackground("gradient_silver")
            }
            ToolChip("مشکی استودیو", Icons.Rounded.DarkMode, state.bg.type == "gradient_dark") {
                onSetBackground("gradient_dark")
            }
            ToolChip("رنگ ساده", Icons.Rounded.FormatColorFill, state.bg.type == "solid") {
                onOpenColorPicker(ColorTarget.BACKGROUND, state.bg.solidColor, 1f)
            }
            ToolChip("عکس گالری", Icons.Rounded.PhotoLibrary, state.bg.type == "image") {
                onPickBgImage()
            }
            ToolChip("شفاف (PNG)", Icons.Rounded.GridOn, state.bg.type == "transparent") {
                onSetBackground("transparent")
            }
        }

        if (state.bg.type == "image") {
            LabeledSlider(
                label = "ماتی عکس پس‌زمینه",
                value = state.bg.imageBlur,
                valueLabel = "${state.bg.imageBlur.toInt()}px",
                range = 0f..28f,
                onValueChange = { onUpdateBgFloat("imageBlur", it) },
                compact = true
            )
        } else {
            LabeledSlider(
                label = "بازتاب کف",
                value = state.bg.reflectionOpacity,
                valueLabel = "${(state.bg.reflectionOpacity * 100).toInt()}%",
                range = 0f..0.5f,
                onValueChange = { onUpdateBgFloat("reflectionOpacity", it) },
                compact = true
            )
        }
        LabeledSlider(
            label = "سایه نرم زیر حروف",
            value = state.bg.shadowOpacity,
            valueLabel = "${(state.bg.shadowOpacity * 100).toInt()}%",
            range = 0f..0.9f,
            onValueChange = { onUpdateBgFloat("shadowOpacity", it) },
            compact = true
        )
    }
}

@Composable
private fun ToolsTabPanel(
    state: StudioUiState,
    onPickStickerImage: () -> Unit,
    onSetCameraPreset: (String) -> Unit,
    onSetCameraParam: (String, Float) -> Unit,
    onSetLightParam: (String, Float) -> Unit,
    onOpenExport: () -> Unit,
    onOpenAbout: () -> Unit
) {
    var sub by remember { mutableStateOf("camera") } // camera | light

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 12.dp, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            ToolChip("دوربین", Icons.Rounded.Videocam, sub == "camera") { sub = "camera" }
            ToolChip("نورپردازی", Icons.Rounded.LightMode, sub == "light") { sub = "light" }
            ToolChip("استیکر سه‌بعدی", Icons.Rounded.AddPhotoAlternate, false) { onPickStickerImage() }
            ToolChip("خروجی 3000px", Icons.Rounded.SaveAlt, false) { onOpenExport() }
            ToolChip("درباره", Icons.Rounded.Info, false) { onOpenAbout() }
        }

        when (sub) {
            "camera" -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    SmallChip("پرسپکتیو", state.camera.preset == "perspective") { onSetCameraPreset("perspective") }
                    SmallChip("روبرو", state.camera.preset == "front") { onSetCameraPreset("front") }
                    SmallChip("ایزومتریک", state.camera.preset == "isometric") { onSetCameraPreset("isometric") }
                    SmallChip("از بالا", state.camera.preset == "top") { onSetCameraPreset("top") }
                    SmallChip("لوکس", state.camera.preset == "hero_low") { onSetCameraPreset("hero_low") }
                }
                LabeledSlider(
                    label = "فاصله / پرسپکتیو (FOV)",
                    value = state.camera.fov,
                    valueLabel = "${state.camera.fov.toInt()}°",
                    range = 20f..58f,
                    onValueChange = { onSetCameraParam("fov", it) },
                    compact = true
                )
            }
            "light" -> {
                LabeledSlider(
                    label = "زاویه نور",
                    value = state.light.azimuth,
                    valueLabel = "${state.light.azimuth.toInt()}°",
                    range = -180f..180f,
                    onValueChange = { onSetLightParam("azimuth", it) },
                    compact = true
                )
                LabeledSlider(
                    label = "شدت نور",
                    value = state.light.intensity,
                    valueLabel = String.format("%.1f", state.light.intensity),
                    range = 0.6f..4.2f,
                    onValueChange = { onSetLightParam("intensity", it) },
                    compact = true
                )
            }
        }
    }
}

@Composable
private fun ToolChip(label: String, icon: ImageVector, selected: Boolean, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (selected) CreamGold else StudioSurfaceElevated,
        contentColor = if (selected) ObsidianInk else TextPrimary,
        modifier = Modifier.height(48.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, maxLines = 1)
        }
    }
}

@Composable
private fun SmallChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(10.dp),
        color = if (selected) CreamGold else StudioSurfaceElevated,
        contentColor = if (selected) ObsidianInk else TextSecondary,
        modifier = Modifier.height(48.dp)
    ) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 12.dp)) {
            Text(label, style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
private fun SampleCard(title: String, subtitle: String, frontHex: String, sideHex: String, onClick: () -> Unit) {
    val fc = remember(frontHex) { Color(AndroidColor.parseColor(frontHex)) }
    val sc = remember(sideHex) { Color(AndroidColor.parseColor(sideHex)) }
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = StudioSurfaceElevated,
        border = androidx.compose.foundation.BorderStroke(1.dp, StudioBorder),
        modifier = Modifier.height(66.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(sc)
                    .padding(4.dp)
                    .clip(RoundedCornerShape(5.dp))
                    .background(fc)
            )
            Column {
                Text(title, style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                Text(subtitle, style = MaterialTheme.typography.labelSmall, color = TextMuted)
            }
        }
    }
}

@Composable
private fun PresetSwatchCard(title: String, frontHex: String, sideHex: String, selected: Boolean, onClick: () -> Unit) {
    val fc = remember(frontHex) { Color(AndroidColor.parseColor(frontHex)) }
    val sc = remember(sideHex) { Color(AndroidColor.parseColor(sideHex)) }
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(14.dp),
        color = if (selected) CreamGold.copy(alpha = 0.16f) else StudioSurfaceElevated,
        border = androidx.compose.foundation.BorderStroke(
            width = if (selected) 2.dp else 1.dp,
            color = if (selected) CreamGold else StudioBorder
        ),
        modifier = Modifier
            .width(96.dp)
            .height(68.dp)
    ) {
        Column(
            modifier = Modifier.padding(8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Box(
                modifier = Modifier
                    .width(42.dp)
                    .height(24.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(sc)
                    .padding(3.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(fc)
            )
            Text(title, style = MaterialTheme.typography.labelSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun ColorTargetButton(label: String, hex: String, onClick: () -> Unit) {
    val col = remember(hex) {
        try { Color(AndroidColor.parseColor(hex)) } catch (_: Exception) { CreamGold }
    }
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = StudioSurfaceElevated,
        border = androidx.compose.foundation.BorderStroke(1.dp, StudioBorder),
        modifier = Modifier.height(48.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(22.dp)
                    .clip(CircleShape)
                    .background(col)
                    .border(1.5.dp, Color.White.copy(alpha = 0.7f), CircleShape)
            )
            Text(label, style = MaterialTheme.typography.labelMedium)
        }
    }
}

@Composable
fun LabeledSlider(
    label: String,
    value: Float,
    valueLabel: String,
    range: ClosedFloatingPointRange<Float>,
    onValueChange: (Float) -> Unit,
    onValueChangeFinished: (() -> Unit)? = null,
    compact: Boolean = false
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
            Text(valueLabel, style = MaterialTheme.typography.labelSmall, color = CreamGoldBright)
        }
        Slider(
            value = value.coerceIn(range.start, range.endInclusive),
            onValueChange = onValueChange,
            onValueChangeFinished = onValueChangeFinished,
            valueRange = range,
            colors = SliderDefaults.colors(
                thumbColor = CreamGoldBright,
                activeTrackColor = CreamGold,
                inactiveTrackColor = StudioSurfaceHighest
            ),
            modifier = Modifier
                .fillMaxWidth()
                .height(if (compact) 28.dp else 36.dp)
        )
    }
}
