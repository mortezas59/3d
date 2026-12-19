package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val ColorBorderSubtle = StudioBorder.copy(alpha = 0.55f)

private val StudioDarkColorScheme = darkColorScheme(
    primary = CreamGold,
    onPrimary = ObsidianInk,
    primaryContainer = StudioSurfaceHighest,
    onPrimaryContainer = CreamGoldBright,
    secondary = CreamGoldDim,
    onSecondary = ObsidianInk,
    secondaryContainer = StudioSurfaceElevated,
    onSecondaryContainer = TextPrimary,
    background = StudioBg,
    onBackground = TextPrimary,
    surface = StudioSurface,
    onSurface = TextPrimary,
    surfaceVariant = StudioSurfaceElevated,
    onSurfaceVariant = TextSecondary,
    outline = StudioBorder,
    outlineVariant = ColorBorderSubtle,
    error = AccentDanger,
    onError = ObsidianInk
)

private val StudioShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun Mockup3DTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = StudioDarkColorScheme,
        typography = AppTypography,
        shapes = StudioShapes,
        content = content
    )
}
