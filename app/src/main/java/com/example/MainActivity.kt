package com.example

import android.annotation.SuppressLint
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Redo
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.example.ui.*
import com.example.ui.theme.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            Mockup3DTheme {
                CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                    MockupStudioApp()
                }
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun MockupStudioApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }

    var uiState by remember { mutableStateOf(StudioUiState()) }
    var activeTab by remember { mutableStateOf(StudioTab.TEXT) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    var colorPickerTarget by remember { mutableStateOf<ColorTarget?>(null) }
    var colorPickerHex by remember { mutableStateOf("#0C0D10") }
    var colorPickerAlpha by remember { mutableFloatStateOf(1f) }
    var pendingEyedropperTarget by remember { mutableStateOf<ColorTarget?>(null) }

    var showExportSheet by remember { mutableStateOf(false) }
    var showSaveFavoriteDialog by remember { mutableStateOf(false) }
    var showAboutDialog by remember { mutableStateOf(false) }
    var isExporting by remember { mutableStateOf(false) }

    fun showToast(msg: String) {
        scope.launch {
            snackbarHostState.currentSnackbarData?.dismiss()
            snackbarHostState.showSnackbar(msg, duration = SnackbarDuration.Short)
        }
    }

    fun applyColorToTarget(target: ColorTarget, hex: String, alpha: Float) {
        when (target) {
            ColorTarget.FRONT -> jsCall(
                webViewRef,
                "window.MockupAPI?.updateSelectedLayer({frontColor:${jsonQuote(hex)},frontAlpha:$alpha,marble:false},true)"
            )
            ColorTarget.SIDE -> jsCall(
                webViewRef,
                "window.MockupAPI?.updateSelectedLayer({sideColor:${jsonQuote(hex)},sideAlpha:$alpha},true)"
            )
            ColorTarget.OUTLINE -> jsCall(
                webViewRef,
                "window.MockupAPI?.updateSelectedLayer({outlineColor:${jsonQuote(hex)},outlineEnabled:true},true)"
            )
            ColorTarget.HEART -> jsCall(
                webViewRef,
                "window.MockupAPI?.updateSelectedLayer({heartColor:${jsonQuote(hex)}},true)"
            )
            ColorTarget.BACKGROUND -> jsCall(
                webViewRef,
                "window.MockupAPI?.setBackground({type:'solid',solidColor:${jsonQuote(hex)}},true)"
            )
        }
    }

    // Zero-permission Photo Picker for background image
    val bgImagePicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                val dataUrl = withContext(Dispatchers.IO) {
                    UriImportHelper.readImageAsDataUrl(context, uri, maxDim = 1280, preserveAlpha = false)
                }
                if (dataUrl != null) {
                    jsCall(webViewRef, "window.MockupAPI?.setBackground({type:'image',imageDataUrl:${jsonQuote(dataUrl)}},true)")
                    showToast("عکس پس‌زمینه اضافه شد")
                }
            }
        }
    }

    // Zero-permission Photo Picker for 3D extruded gallery sticker
    val stickerPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                val dataUrl = withContext(Dispatchers.IO) {
                    UriImportHelper.readImageAsDataUrl(context, uri, maxDim = 768, preserveAlpha = true)
                }
                if (dataUrl != null) {
                    jsCall(webViewRef, "window.MockupAPI?.addStickerLayer(${jsonQuote(dataUrl)})")
                    showToast("استیکر به شکل سه‌بعدی اکسترود شد")
                }
            }
        }
    }

    // Zero-permission SAF document picker for custom TTF/OTF fonts (persisted in IndexedDB!)
    val fontPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                val pair = withContext(Dispatchers.IO) {
                    val name = UriImportHelper.readDisplayName(context, uri)
                    val b64 = UriImportHelper.readBytesAsBase64(context, uri)
                    if (b64 != null) name to b64 else null
                }
                if (pair != null) {
                    jsCall(
                        webViewRef,
                        "window.MockupAPI?.importFontBase64(${jsonQuote(pair.first)},${jsonQuote(pair.second)})"
                    )
                } else {
                    showToast("خواندن فایل فونت ناموفق بود")
                }
            }
        }
    }

    val jsBridge = remember {
        StudioJsBridge(
            context = context,
            onStateParsed = { next ->
                scope.launch { uiState = next }
            },
            onEyedropperColor = { hex ->
                scope.launch {
                    val target = pendingEyedropperTarget
                    pendingEyedropperTarget = null
                    if (target != null) {
                        applyColorToTarget(target, hex, 1f)
                        showToast("رنگ $hex از بوم انتخاب شد")
                    }
                }
            },
            onExportFinished = { _, msg ->
                scope.launch {
                    isExporting = false
                    showExportSheet = false
                    showToast(msg)
                }
            },
            onFontImportResult = { _, msg ->
                scope.launch { showToast(msg) }
            }
        )
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.destroy()
        }
    }

    Scaffold(
        containerColor = StudioBg,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = {
            SnackbarHost(hostState = snackbarHostState) { data ->
                Snackbar(
                    snackbarData = data,
                    containerColor = StudioSurfaceHighest,
                    contentColor = CreamGoldBright,
                    shape = RoundedCornerShape(14.dp)
                )
            }
        }
    ) { _ ->
        Column(modifier = Modifier.fillMaxSize()) {
            // Top Area: Full-bleed 3D WebGL Canvas (~74-75% of screen height!) with floating translucent top bar
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
            ) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        WebView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            setBackgroundColor(AndroidColor.TRANSPARENT)
                            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
                            settings.apply {
                                javaScriptEnabled = true
                                domStorageEnabled = true
                                databaseEnabled = true
                                allowFileAccess = false
                                allowContentAccess = false
                                cacheMode = WebSettings.LOAD_DEFAULT
                                mediaPlaybackRequiresUserGesture = false
                                useWideViewPort = false
                                loadWithOverviewMode = false
                            }
                            webChromeClient = object : android.webkit.WebChromeClient() {
                                override fun onConsoleMessage(cm: android.webkit.ConsoleMessage?): Boolean {
                                    if (cm != null && cm.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) {
                                        android.util.Log.e("Mockup3DWeb", "${cm.message()} (${cm.sourceId()}:${cm.lineNumber()})")
                                    }
                                    return true
                                }
                            }
                            webViewClient = OfflineAssetsWebViewClient(ctx)
                            addJavascriptInterface(jsBridge, "AndroidBridge")
                            loadUrl(OfflineAssetsWebViewClient.START_URL)
                            webViewRef = this
                        }
                    }
                )

                // Floating sleek Top Bar (status-bar safe!)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.verticalGradient(
                                listOf(Color.Black.copy(alpha = 0.42f), Color.Transparent)
                            )
                        )
                        .statusBarsPadding()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    // Right side (start in RTL): Save/Export + Undo/Redo
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Button(
                            onClick = { showExportSheet = true },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = ObsidianInk.copy(alpha = 0.85f),
                                contentColor = CreamGoldBright
                            ),
                            shape = RoundedCornerShape(14.dp),
                            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                            modifier = Modifier
                                .height(48.dp)
                                .testTag("top_export_button")
                        ) {
                            Icon(Icons.Rounded.SaveAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("ذخیره", style = MaterialTheme.typography.labelLarge)
                        }
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = ObsidianInk.copy(alpha = 0.72f)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                IconButton(
                                    onClick = { jsCall(webViewRef, "window.MockupAPI?.undo()") },
                                    enabled = uiState.canUndo,
                                    modifier = Modifier.testTag("undo_button")
                                ) {
                                    Icon(
                                        Icons.AutoMirrored.Rounded.Undo,
                                        contentDescription = "بازگردانی",
                                        tint = if (uiState.canUndo) TextPrimary else TextMuted
                                    )
                                }
                                IconButton(
                                    onClick = { jsCall(webViewRef, "window.MockupAPI?.redo()") },
                                    enabled = uiState.canRedo,
                                    modifier = Modifier.testTag("redo_button")
                                ) {
                                    Icon(
                                        Icons.AutoMirrored.Rounded.Redo,
                                        contentDescription = "انجام دوباره",
                                        tint = if (uiState.canRedo) TextPrimary else TextMuted
                                    )
                                }
                            }
                        }
                    }

                    // Left side (end in RTL): Orbit/Move mode toggle + About
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        val isMove = uiState.interactionMode == "move"
                        FilledTonalIconButton(
                            onClick = {
                                val next = if (isMove) "orbit" else "move"
                                jsCall(webViewRef, "window.MockupAPI?.setInteractionMode('$next')")
                                showToast(if (next == "move") "حالت جابجایی و مقیاس لایه" else "حالت چرخش سه‌بعدی دوربین")
                            },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(
                                containerColor = if (isMove) CreamGold else ObsidianInk.copy(alpha = 0.72f),
                                contentColor = if (isMove) ObsidianInk else TextPrimary
                            ),
                            modifier = Modifier.testTag("toggle_mode_button")
                        ) {
                            Icon(
                                if (isMove) Icons.Rounded.OpenWith else Icons.Rounded.ViewInAr,
                                contentDescription = if (isMove) "حالت جابجایی" else "حالت چرخش سه‌بعدی"
                            )
                        }
                        FilledTonalIconButton(
                            onClick = { showAboutDialog = true },
                            colors = IconButtonDefaults.filledTonalIconButtonColors(
                                containerColor = ObsidianInk.copy(alpha = 0.72f),
                                contentColor = CreamGoldBright
                            ),
                            modifier = Modifier.testTag("about_button")
                        ) {
                            Icon(Icons.Rounded.Info, contentDescription = "درباره")
                        }
                    }
                }

                // Eyedropper active instruction pill
                androidx.compose.animation.AnimatedVisibility(
                    visible = uiState.interactionMode == "eyedropper",
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 14.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = ObsidianInk.copy(alpha = 0.9f),
                        border = androidx.compose.foundation.BorderStroke(1.dp, CreamGold)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.Colorize, contentDescription = null, tint = CreamGold, modifier = Modifier.size(18.dp))
                            Text("برای انتخاب رنگ روی بوم لمس کنید", color = CreamGoldBright, style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }

                // Quick floating showcase switcher (I ♥ 3D / مرتضی جان)
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(start = 12.dp, bottom = 10.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Surface(
                        onClick = { jsCall(webViewRef, "window.MockupAPI?.loadShowcase('i_love_3d')") },
                        shape = RoundedCornerShape(50),
                        color = ObsidianInk.copy(alpha = 0.62f)
                    ) {
                        Text(
                            "I ♥ 3D",
                            style = MaterialTheme.typography.labelSmall,
                            color = CreamGoldBright,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
                        )
                    }
                    Surface(
                        onClick = { jsCall(webViewRef, "window.MockupAPI?.loadShowcase('morteza')") },
                        shape = RoundedCornerShape(50),
                        color = ObsidianInk.copy(alpha = 0.62f)
                    ) {
                        Text(
                            "مرتضی جان",
                            style = MaterialTheme.typography.labelSmall,
                            color = CreamGoldBright,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 6.dp)
                        )
                    }
                }
            }

            // Bottom Dock (~25% of screen): 4 Persian RTL tabs (متن / سبک / پس‌زمینه / ابزار)
            StudioBottomDock(
                state = uiState,
                activeTab = activeTab,
                onTabSelected = { activeTab = it },
                onShowcase = { key -> jsCall(webViewRef, "window.MockupAPI?.loadShowcase('$key')") },
                onUpdateText = { txt ->
                    jsCall(webViewRef, "window.MockupAPI?.updateSelectedLayer({text:${jsonQuote(txt)}},true)")
                },
                onAddTextLayer = { txt ->
                    jsCall(webViewRef, "window.MockupAPI?.addTextLayer(${jsonQuote(txt)})")
                },
                onSelectLayer = { id -> jsCall(webViewRef, "window.MockupAPI?.selectLayer(${jsonQuote(id)})") },
                onDuplicateLayer = { id -> jsCall(webViewRef, "window.MockupAPI?.duplicateLayer(${jsonQuote(id)})") },
                onDeleteLayer = { id -> jsCall(webViewRef, "window.MockupAPI?.deleteLayer(${jsonQuote(id)})") },
                onToggleLayerVisibility = { id -> jsCall(webViewRef, "window.MockupAPI?.toggleLayerVisibility(${jsonQuote(id)})") },
                onSelectFont = { fid -> jsCall(webViewRef, "window.MockupAPI?.updateSelectedLayer({fontId:${jsonQuote(fid)}},true)") },
                onImportFontClick = { fontPicker.launch(arrayOf("*/*")) },
                onUpdateLayerNum = { field, value, commit ->
                    jsCall(webViewRef, "window.MockupAPI?.updateSelectedLayer({$field:$value},$commit)")
                },
                onToggleOutline = { enabled ->
                    jsCall(webViewRef, "window.MockupAPI?.updateSelectedLayer({outlineEnabled:$enabled},true)")
                },
                onAlignChange = { align ->
                    jsCall(webViewRef, "window.MockupAPI?.updateSelectedLayer({align:${jsonQuote(align)}},true)")
                },
                onApplyPreset = { id, applyBg ->
                    jsCall(webViewRef, "window.MockupAPI?.applyStylePreset(${jsonQuote(id)},$applyBg)")
                },
                onSaveFavoriteClick = { showSaveFavoriteDialog = true },
                onDeleteFavorite = { id -> jsCall(webViewRef, "window.MockupAPI?.deleteFavorite(${jsonQuote(id)})") },
                onOpenColorPicker = { target, hex, alpha ->
                    colorPickerTarget = target
                    colorPickerHex = hex
                    colorPickerAlpha = alpha
                },
                onSetBackground = { type ->
                    jsCall(webViewRef, "window.MockupAPI?.setBackground({type:${jsonQuote(type)}},true)")
                },
                onUpdateBgFloat = { field, value ->
                    jsCall(webViewRef, "window.MockupAPI?.setBackground({$field:$value},false)")
                },
                onPickBgImage = {
                    bgImagePicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                },
                onPickStickerImage = {
                    stickerPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                },
                onSetCameraPreset = { p -> jsCall(webViewRef, "window.MockupAPI?.setCameraPreset(${jsonQuote(p)})") },
                onSetCameraParam = { field, value -> jsCall(webViewRef, "window.MockupAPI?.setCameraParams({$field:$value})") },
                onSetLightParam = { field, value -> jsCall(webViewRef, "window.MockupAPI?.setLight({$field:$value})") },
                onOpenExport = { showExportSheet = true },
                onOpenAbout = { showAboutDialog = true }
            )
        }
    }

    // Color Picker Sheet
    colorPickerTarget?.let { target ->
        ColorPickerSheet(
            target = target,
            initialHex = colorPickerHex,
            initialAlpha = colorPickerAlpha,
            showAlpha = target == ColorTarget.FRONT || target == ColorTarget.SIDE,
            onDismiss = { colorPickerTarget = null },
            onEyedropper = {
                pendingEyedropperTarget = target
                colorPickerTarget = null
                jsCall(webViewRef, "window.MockupAPI?.setInteractionMode('eyedropper')")
            },
            onConfirm = { hex, alpha ->
                applyColorToTarget(target, hex, alpha)
                colorPickerTarget = null
            }
        )
    }

    // Export 3000px Sheet
    if (showExportSheet) {
        ExportSheet(
            isExporting = isExporting,
            isTransparentBg = uiState.bg.type == "transparent",
            onDismiss = { showExportSheet = false },
            onExport = { w, h, fmt, transparent, shareAfter ->
                isExporting = true
                jsCall(
                    webViewRef,
                    "window.MockupAPI?.exportHighRes($w,$h,${jsonQuote(fmt)},$transparent,$shareAfter)"
                )
            }
        )
    }

    if (showSaveFavoriteDialog) {
        SaveFavoriteDialog(
            onDismiss = { showSaveFavoriteDialog = false },
            onSave = { name ->
                showSaveFavoriteDialog = false
                jsCall(webViewRef, "window.MockupAPI?.saveCurrentAsFavorite(${jsonQuote(name)})")
                showToast("سبک «$name» ذخیره شد")
            }
        )
    }

    if (showAboutDialog) {
        AboutDialog(onDismiss = { showAboutDialog = false })
    }
}
