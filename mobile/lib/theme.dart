import 'package:material_ui/material_ui.dart';

class NexoraColors {
  // Modern ChatGPT dark palette
  static const Color bg = Color(0xFF212121);
  static const Color sidebar = Color(0xFF171717);
  static const Color surface = Color(0xFF212121);
  static const Color elevated = Color(0xFF2F2F2F);
  static const Color glass = Color(0xE62F2F2F);
  static const Color border = Color(0xFF333333);
  static const Color borderStrong = Color(0xFF424242);
  static const Color textPrimary = Color(0xFFECECEC);
  static const Color textSecondary = Color(0xFFB4B4B4);
  static const Color textMuted = Color(0xFF8E8E8E);
  static const Color accent = Color(0xFFFFFFFF);
  static const Color accentBright = Color(0xFFECECEC);
  static const Color accentIce = Color(0xFFFFFFFF);
  static const Color accentInk = Color(0xFF0D0D0D);
  static const Color ok = Color(0xFF10A37F);
  static const Color warn = Color(0xFFF59E0B);
  static const Color danger = Color(0xFFEF4444);

  static const LinearGradient brandGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFFFFFFFF), Color(0xFFE5E5E5)],
  );

  static const LinearGradient cardSheen = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF2A2A2A), Color(0xFF212121)],
  );
}

ThemeData buildNexoraTheme() {
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: NexoraColors.bg,
    colorScheme: const ColorScheme.dark(
      primary: NexoraColors.accent,
      onPrimary: NexoraColors.accentInk,
      secondary: NexoraColors.ok,
      surface: NexoraColors.elevated,
      onSurface: NexoraColors.textPrimary,
      error: NexoraColors.danger,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: NexoraColors.bg,
      foregroundColor: NexoraColors.textPrimary,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
    ),
    cardTheme: CardThemeData(
      color: NexoraColors.elevated,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: NexoraColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: NexoraColors.elevated,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      hintStyle: const TextStyle(color: NexoraColors.textMuted, fontSize: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: NexoraColors.borderStrong, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: NexoraColors.accent,
        foregroundColor: NexoraColors.accentInk,
        minimumSize: const Size(0, 46),
        textStyle: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: NexoraColors.textPrimary,
        backgroundColor: NexoraColors.elevated,
        minimumSize: const Size(0, 44),
        side: const BorderSide(color: NexoraColors.borderStrong),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: NexoraColors.sidebar,
      indicatorColor: Colors.white.withValues(alpha: 0.12),
      indicatorShape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11.5,
          fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
          color: selected ? NexoraColors.textPrimary : NexoraColors.textMuted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 22,
          color: selected ? NexoraColors.textPrimary : NexoraColors.textMuted,
        );
      }),
    ),
  );
}
