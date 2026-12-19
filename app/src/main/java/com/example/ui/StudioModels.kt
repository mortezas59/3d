package com.example.ui

enum class StudioTab(val titleFa: String) {
    TEXT("متن"),
    STYLE("سبک"),
    BACKGROUND("پس‌زمینه"),
    TOOLS("ابزار")
}

enum class ColorTarget(val titleFa: String) {
    FRONT("رنگ رویه حروف"),
    SIDE("رنگ دیواره سه‌بعدی"),
    OUTLINE("رنگ حاشیه دور حروف"),
    HEART("رنگ قلب / آیکون"),
    BACKGROUND("رنگ پس‌زمینه")
}

enum class ExportRatio(val labelFa: String, val width: Int, val height: Int) {
    SQUARE("1:1", 3000, 3000),
    PORTRAIT_4_5("4:5", 2400, 3000),
    STORY_9_16("9:16", 1688, 3000),
    LANDSCAPE_16_9("16:9", 3000, 1688),
    A4("A4", 2121, 3000),
    CUSTOM("دلخواه", 3000, 3000)
}

data class FontOption(
    val id: String,
    val name: String,
    val isCustom: Boolean = false
)

data class LayerSummary(
    val id: String,
    val type: String = "text",
    val text: String = "",
    val fontId: String = "vazirmatn",
    val fontSize: Float = 1.9f,
    val lineSpacing: Float = 1.22f,
    val align: String = "center",
    val scale: Float = 1.0f,
    val visible: Boolean = true,
    val frontColor: String = "#0c0d10",
    val frontAlpha: Float = 1f,
    val sideColor: String = "#ece4d5",
    val sideAlpha: Float = 1f,
    val heartColor: String = "#f0262d",
    val metalness: Float = 0.72f,
    val roughness: Float = 0.20f,
    val frontMetalness: Float = 0.16f,
    val frontRoughness: Float = 0.08f,
    val clearcoat: Float = 1.0f,
    val depth: Float = 0.56f,
    val bevelSize: Float = 0.022f,
    val bevelThickness: Float = 0.022f,
    val outlineEnabled: Boolean = false,
    val outlineColor: String = "#e5bc5f",
    val outlineSize: Float = 0.032f,
    val marble: Boolean = false
)

data class BgState(
    val type: String = "gradient_cream",
    val solidColor: String = "#efe7d8",
    val imageBlur: Float = 0f,
    val hasImage: Boolean = false,
    val reflectionOpacity: Float = 0.16f,
    val shadowOpacity: Float = 0.42f
)

data class LightState(
    val azimuth: Float = 37f,
    val elevation: Float = 60f,
    val intensity: Float = 2.35f
)

data class CameraState(
    val preset: String = "perspective",
    val tilt: Float = 47f,
    val yaw: Float = 24f,
    val fov: Float = 35f,
    val zoom: Float = 9.2f
)

data class FavoritePreset(
    val id: String,
    val name: String,
    val frontColor: String,
    val sideColor: String
)

data class StudioUiState(
    val layers: List<LayerSummary> = emptyList(),
    val selectedLayerId: String? = null,
    val activePresetId: String = "black_cream",
    val bg: BgState = BgState(),
    val light: LightState = LightState(),
    val camera: CameraState = CameraState(),
    val interactionMode: String = "orbit",
    val canUndo: Boolean = false,
    val canRedo: Boolean = false,
    val fonts: List<FontOption> = emptyList(),
    val favorites: List<FavoritePreset> = emptyList(),
    val statusMessage: String? = null,
    val isExporting: Boolean = false
) {
    val selectedLayer: LayerSummary?
        get() = layers.firstOrNull { it.id == selectedLayerId } ?: layers.firstOrNull()
}
