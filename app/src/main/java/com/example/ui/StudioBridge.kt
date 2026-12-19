package com.example.ui

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream

private const val TAG_WEB = "Mockup3DWeb"
private const val TAG_BRIDGE = "Mockup3DBridge"

/**
 * Official AndroidX WebViewAssetLoader serving bundled offline assets from
 * https://appassets.androidplatform.net/assets/ with guaranteed exact MIME types
 * for ES modules (.js), HarfBuzz WebAssembly (.wasm), and TTF/OTF fonts.
 */
class OfflineAssetsWebViewClient(
    private val context: Context,
    private val onLoadError: (String) -> Unit
) : WebViewClient() {

    private val delegateHandler = WebViewAssetLoader.AssetsPathHandler(context)

    private val assetLoader: WebViewAssetLoader = WebViewAssetLoader.Builder()
        .setDomain("appassets.androidplatform.net")
        .addPathHandler("/assets/") { path ->
            val cleanPath = path.trimStart('/').ifEmpty { "index.html" }
            val response = try {
                val stream = context.assets.open(cleanPath)
                val mime = guessMimeType(cleanPath)
                val encoding = if (
                    mime.startsWith("text/") ||
                    mime == "application/javascript" ||
                    mime == "application/json"
                ) "UTF-8" else null
                WebResourceResponse(
                    mime,
                    encoding,
                    200,
                    "OK",
                    mapOf(
                        "Access-Control-Allow-Origin" to "*",
                        "Cache-Control" to "no-cache"
                    ),
                    stream
                )
            } catch (e: Exception) {
                Log.w(TAG_WEB, "Asset open fallback for '$cleanPath': ${e.message}")
                delegateHandler.handle(cleanPath)
            }
            response
        }
        .build()

    override fun shouldInterceptRequest(
        view: WebView?,
        request: WebResourceRequest?
    ): WebResourceResponse? {
        val uri = request?.url ?: return null
        if (uri.path == "/favicon.ico") {
            return WebResourceResponse("image/x-icon", null, 204, "No Content", emptyMap(), null)
        }
        return assetLoader.shouldInterceptRequest(uri)
    }

    override fun onReceivedError(
        view: WebView?,
        request: WebResourceRequest?,
        error: WebResourceError?
    ) {
        super.onReceivedError(view, request, error)
        val url = request?.url?.toString().orEmpty()
        val desc = error?.description?.toString().orEmpty()
        Log.e(TAG_WEB, "onReceivedError url=$url code=${error?.errorCode} desc=$desc")
        if (request?.isForMainFrame == true) {
            onLoadError("خطا در بارگذاری صفحه ($desc)")
        }
    }

    override fun onReceivedHttpError(
        view: WebView?,
        request: WebResourceRequest?,
        errorResponse: WebResourceResponse?
    ) {
        super.onReceivedHttpError(view, request, errorResponse)
        val url = request?.url?.toString().orEmpty()
        val code = errorResponse?.statusCode ?: 0
        Log.e(TAG_WEB, "onReceivedHttpError url=$url status=$code")
        if (request?.isForMainFrame == true && code >= 400) {
            onLoadError("خطای HTTP ($code) در بارگذاری فایل‌ها")
        }
    }

    override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        Log.i(TAG_WEB, "onPageFinished: $url")
    }

    private fun guessMimeType(path: String): String = when {
        path.endsWith(".html", true) -> "text/html"
        path.endsWith(".js", true) || path.endsWith(".mjs", true) -> "application/javascript"
        path.endsWith(".wasm", true) -> "application/wasm"
        path.endsWith(".css", true) -> "text/css"
        path.endsWith(".ttf", true) -> "font/ttf"
        path.endsWith(".otf", true) -> "font/otf"
        path.endsWith(".png", true) -> "image/png"
        path.endsWith(".jpg", true) || path.endsWith(".jpeg", true) -> "image/jpeg"
        path.endsWith(".json", true) -> "application/json"
        else -> "application/octet-stream"
    }

    companion object {
        const val START_URL = "https://appassets.androidplatform.net/assets/index.html"
    }
}

class StudioJsBridge(
    private val context: Context,
    private val onStateParsed: (StudioUiState) -> Unit,
    private val onEyedropperColor: (String) -> Unit,
    private val onExportFinished: (Boolean, String) -> Unit,
    private val onFontImportResult: (Boolean, String) -> Unit,
    private val onFatalEngineError: (String) -> Unit
) {
    private val exportBuffer = StringBuilder()
    private var exportFormat = "png"
    private var exportWidth = 3000
    private var exportHeight = 3000
    private var exportShareAfter = false

    @JavascriptInterface
    fun onFatalError(message: String) {
        Log.e(TAG_BRIDGE, "FATAL_ENGINE_ERROR: $message")
        onFatalEngineError(message)
    }

    @JavascriptInterface
    fun onStateChanged(jsonStr: String) {
        try {
            val o = JSONObject(jsonStr)
            val layersArr = o.optJSONArray("layers") ?: JSONArray()
            val layers = buildList {
                for (i in 0 until layersArr.length()) {
                    val l = layersArr.getJSONObject(i)
                    add(
                        LayerSummary(
                            id = l.optString("id"),
                            type = l.optString("type", "text"),
                            text = l.optString("text", ""),
                            fontId = l.optString("fontId", "vazirmatn"),
                            fontSize = l.optDouble("fontSize", 1.9).toFloat(),
                            lineSpacing = l.optDouble("lineSpacing", 1.22).toFloat(),
                            align = l.optString("align", "center"),
                            scale = l.optDouble("scale", 1.0).toFloat(),
                            visible = l.optBoolean("visible", true),
                            frontColor = l.optString("frontColor", "#0c0d10"),
                            frontAlpha = l.optDouble("frontAlpha", 1.0).toFloat(),
                            sideColor = l.optString("sideColor", "#ece4d5"),
                            sideAlpha = l.optDouble("sideAlpha", 1.0).toFloat(),
                            heartColor = l.optString("heartColor", "#f0262d"),
                            metalness = l.optDouble("metalness", 0.72).toFloat(),
                            roughness = l.optDouble("roughness", 0.20).toFloat(),
                            frontMetalness = l.optDouble("frontMetalness", 0.16).toFloat(),
                            frontRoughness = l.optDouble("frontRoughness", 0.08).toFloat(),
                            clearcoat = l.optDouble("clearcoat", 1.0).toFloat(),
                            depth = l.optDouble("depth", 0.56).toFloat(),
                            bevelSize = l.optDouble("bevelSize", 0.022).toFloat(),
                            bevelThickness = l.optDouble("bevelThickness", 0.022).toFloat(),
                            outlineEnabled = l.optBoolean("outlineEnabled", false),
                            outlineColor = l.optString("outlineColor", "#e5bc5f"),
                            outlineSize = l.optDouble("outlineSize", 0.032).toFloat(),
                            marble = l.optBoolean("marble", false)
                        )
                    )
                }
            }

            val bgObj = o.optJSONObject("bg")
            val bg = if (bgObj != null) BgState(
                type = bgObj.optString("type", "gradient_cream"),
                solidColor = bgObj.optString("solidColor", "#efe7d8"),
                imageBlur = bgObj.optDouble("imageBlur", 0.0).toFloat(),
                hasImage = !bgObj.isNull("imageDataUrl") && bgObj.optString("imageDataUrl").isNotEmpty(),
                reflectionOpacity = bgObj.optDouble("reflectionOpacity", 0.16).toFloat(),
                shadowOpacity = bgObj.optDouble("shadowOpacity", 0.42).toFloat()
            ) else BgState()

            val lightObj = o.optJSONObject("light")
            val light = if (lightObj != null) LightState(
                azimuth = lightObj.optDouble("azimuth", 37.0).toFloat(),
                elevation = lightObj.optDouble("elevation", 60.0).toFloat(),
                intensity = lightObj.optDouble("intensity", 2.35).toFloat()
            ) else LightState()

            val camObj = o.optJSONObject("camera")
            val cam = if (camObj != null) CameraState(
                preset = camObj.optString("preset", "perspective"),
                tilt = camObj.optDouble("tilt", 47.0).toFloat(),
                yaw = camObj.optDouble("yaw", 24.0).toFloat(),
                fov = camObj.optDouble("fov", 35.0).toFloat(),
                zoom = camObj.optDouble("zoom", 9.2).toFloat()
            ) else CameraState()

            val fontsArr = o.optJSONArray("fonts") ?: JSONArray()
            val fonts = buildList {
                for (i in 0 until fontsArr.length()) {
                    val f = fontsArr.getJSONObject(i)
                    add(FontOption(f.optString("id"), f.optString("name"), f.optBoolean("isCustom", false)))
                }
            }

            val favsArr = o.optJSONArray("favorites") ?: JSONArray()
            val favs = buildList {
                for (i in 0 until favsArr.length()) {
                    val fv = favsArr.getJSONObject(i)
                    val st = fv.optJSONObject("style")
                    add(
                        FavoritePreset(
                            id = fv.optString("id"),
                            name = fv.optString("name"),
                            frontColor = st?.optString("frontColor", "#0c0d10") ?: "#0c0d10",
                            sideColor = st?.optString("sideColor", "#ece4d5") ?: "#ece4d5"
                        )
                    )
                }
            }

            onStateParsed(
                StudioUiState(
                    layers = layers,
                    selectedLayerId = o.optString("selectedLayerId").ifEmpty { null },
                    activePresetId = o.optString("activePresetId", "black_cream"),
                    bg = bg,
                    light = light,
                    camera = cam,
                    interactionMode = o.optString("interactionMode", "orbit"),
                    canUndo = o.optBoolean("canUndo", false),
                    canRedo = o.optBoolean("canRedo", false),
                    fonts = fonts,
                    favorites = favs
                )
            )
        } catch (e: Exception) {
            Log.e(TAG_BRIDGE, "onStateChanged parse failed: ${e.message}", e)
        }
    }

    @JavascriptInterface
    fun onEyedropperColor(hex: String) {
        onEyedropperColor(hex)
    }

    @JavascriptInterface
    fun onFontImported(jsonStr: String) {
        try {
            val o = JSONObject(jsonStr)
            if (o.optBoolean("ok", false)) {
                onFontImportResult(true, "فونت «${o.optString("name")}» اضافه و ذخیره شد")
            } else {
                Log.e(TAG_BRIDGE, "Font import failed: ${o.optString("error")}")
                onFontImportResult(false, "خطا در خواندن فایل فونت")
            }
        } catch (e: Exception) {
            Log.e(TAG_BRIDGE, "onFontImported parse error", e)
            onFontImportResult(false, "فرمت فونت پشتیبانی نمی‌شود")
        }
    }

    @JavascriptInterface
    fun onExportError(msg: String) {
        Log.e(TAG_BRIDGE, "Export error: $msg")
        onExportFinished(false, "خطا در خروجی: $msg")
    }

    // Chunked export receiver (handles large 3000px PNG/JPG reliably across Android WebView binder)
    @JavascriptInterface
    fun beginExport(format: String, width: Int, height: Int, shareAfter: Boolean) {
        synchronized(exportBuffer) {
            exportBuffer.setLength(0)
            exportFormat = if (format.equals("jpg", true)) "jpg" else "png"
            exportWidth = width
            exportHeight = height
            exportShareAfter = shareAfter
        }
        Log.i(TAG_BRIDGE, "beginExport ${width}x${height} $format share=$shareAfter")
    }

    @JavascriptInterface
    fun appendExportChunk(chunk: String) {
        synchronized(exportBuffer) {
            exportBuffer.append(chunk)
        }
    }

    @JavascriptInterface
    fun cancelExport() {
        synchronized(exportBuffer) {
            exportBuffer.setLength(0)
        }
    }

    @JavascriptInterface
    fun finishExport() {
        val base64Str: String
        val format: String
        val width: Int
        val height: Int
        val shareAfter: Boolean
        synchronized(exportBuffer) {
            base64Str = exportBuffer.toString()
            exportBuffer.setLength(0)
            format = exportFormat
            width = exportWidth
            height = exportHeight
            shareAfter = exportShareAfter
        }
        processExportBase64(base64Str, format, width, height, shareAfter)
    }

    @JavascriptInterface
    fun onExportReady(jsonStr: String) {
        try {
            val o = JSONObject(jsonStr)
            val dataUrl = o.optString("dataUrl")
            val format = o.optString("format", "png")
            val width = o.optInt("width", 3000)
            val height = o.optInt("height", 3000)
            val shareAfter = o.optBoolean("shareAfter", false)
            val commaIdx = dataUrl.indexOf(',')
            if (commaIdx == -1) {
                onExportFinished(false, "داده تصویر نامعتبر است")
                return
            }
            processExportBase64(dataUrl.substring(commaIdx + 1), format, width, height, shareAfter)
        } catch (e: Exception) {
            Log.e(TAG_BRIDGE, "onExportReady failed", e)
            onExportFinished(false, "ذخیره تصویر ناموفق بود: ${e.message}")
        }
    }

    private fun processExportBase64(
        base64Data: String,
        format: String,
        width: Int,
        height: Int,
        shareAfter: Boolean
    ) {
        try {
            if (base64Data.isEmpty()) {
                onExportFinished(false, "داده تصویر خالی است")
                return
            }
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val ext = if (format == "jpg") "jpg" else "png"
            val mime = if (format == "jpg") "image/jpeg" else "image/png"
            val fileName = "3D_Mockup_${width}x${height}_${System.currentTimeMillis()}.$ext"

            if (shareAfter) {
                val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
                val file = File(exportDir, fileName)
                FileOutputStream(file).use { it.write(bytes) }
                val contentUri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    file
                )
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = mime
                    putExtra(Intent.EXTRA_STREAM, contentUri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                context.startActivity(
                    Intent.createChooser(shareIntent, "اشتراک‌گذاری خروجی سه‌بعدی")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
                onExportFinished(true, "فایل ${width}×${height} آماده اشتراک‌گذاری شد")
            } else {
                saveToMediaStore(bytes, fileName, mime)
                onExportFinished(true, "تصویر ${width}×${height} در گالری (Pictures/3D Mockup) ذخیره شد")
            }
        } catch (e: Exception) {
            Log.e(TAG_BRIDGE, "processExportBase64 failed", e)
            onExportFinished(false, "ذخیره تصویر ناموفق بود: ${e.message}")
        }
    }

    private fun saveToMediaStore(bytes: ByteArray, fileName: String, mime: String) {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, fileName)
            put(MediaStore.Images.Media.MIME_TYPE, mime)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/3D Mockup")
                put(MediaStore.Images.Media.IS_PENDING, 1)
            }
        }
        val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
            ?: throw IllegalStateException("خطا در ایجاد رکورد MediaStore")
        try {
            resolver.openOutputStream(uri)?.use { out ->
                out.write(bytes)
                out.flush()
            } ?: throw IllegalStateException("خطا در باز کردن مسیر ذخیره گالری")

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val publish = ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }
                resolver.update(uri, publish, null, null)
            } else {
                MediaScannerConnection.scanFile(context, arrayOf(uri.path), arrayOf(mime), null)
            }
            Log.i(TAG_BRIDGE, "Saved to MediaStore: $uri (${bytes.size} bytes)")
        } catch (e: Exception) {
            resolver.delete(uri, null, null)
            throw e
        }
    }
}

object UriImportHelper {
    fun readDisplayName(context: Context, uri: Uri): String {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (idx >= 0) {
                    val raw = c.getString(idx) ?: return "فونت سفارشی"
                    return raw.substringBeforeLast('.').take(24)
                }
            }
        }
        return "فونت سفارشی"
    }

    fun readBytesAsBase64(context: Context, uri: Uri): String? {
        return try {
            val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return null
            Base64.encodeToString(bytes, Base64.NO_WRAP)
        } catch (_: Exception) {
            null
        }
    }

    fun readImageAsDataUrl(context: Context, uri: Uri, maxDim: Int = 1024, preserveAlpha: Boolean = true): String? {
        return try {
            val rawBytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return null
            val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, opts)
            var sample = 1
            while (opts.outWidth / sample > maxDim || opts.outHeight / sample > maxDim) sample *= 2
            val bmp = BitmapFactory.decodeByteArray(
                rawBytes, 0, rawBytes.size,
                BitmapFactory.Options().apply { inSampleSize = sample }
            ) ?: return null
            val baos = ByteArrayOutputStream()
            val fmt = if (preserveAlpha) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG
            val mime = if (preserveAlpha) "image/png" else "image/jpeg"
            bmp.compress(fmt, 90, baos)
            bmp.recycle()
            "data:$mime;base64,${Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)}"
        } catch (_: Exception) {
            null
        }
    }
}

fun jsCall(webView: WebView?, script: String) {
    webView?.post {
        webView.evaluateJavascript(script, null)
    }
}

fun jsonQuote(value: String): String = JSONObject.quote(value)
