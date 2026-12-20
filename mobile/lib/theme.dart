import 'package:material_ui/material_ui.dart';

class NexoraColors {
  static const Color bg = Color(0xFF070A10);
  static const Color sidebar = Color(0xFF0C111A);
  static const Color surface = Color(0xFF101622);
  static const Color elevated = Color(0xFF172033);
  static const Color border = Color(0xFF202C42);
  static const Color borderStrong = Color(0xFF30415E);
  static const Color textPrimary = Color(0xFFF3F6FB);
  static const Color textSecondary = Color(0xFFA3B1C6);
  static const Color textMuted = Color(0xFF738299);
  static const Color accent = Color(0xFF06B6D4);
  static const Color accentBright = Color(0xFF22D3EE);
  static const Color accentInk = Color(0xFF041016);
  static const Color ok = Color(0xFF10B981);
  static const Color warn = Color(0xFFF59E0B);
  static const Color danger = Color(0xFFEF4444);
}

ThemeData buildNexoraTheme() {
  return ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: NexoraColors.bg,
    colorScheme: const ColorScheme.dark(
      primary: NexoraColors.accent,
      onPrimary: NexoraColors.accentInk,
      secondary: NexoraColors.accentBright,
      surface: NexoraColors.surface,
      onSurface: NexoraColors.textPrimary,
      error: NexoraColors.danger,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: NexoraColors.sidebar,
      foregroundColor: NexoraColors.textPrimary,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
    ),
    cardTheme: CardThemeData(
      color: NexoraColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: NexoraColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: NexoraColors.bg,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      hintStyle: const TextStyle(color: NexoraColors.textMuted, fontSize: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: const BorderSide(color: NexoraColors.accent, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: NexoraColors.accent,
        foregroundColor: NexoraColors.accentInk,
        minimumSize: const Size(0, 48),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: NexoraColors.textPrimary,
        backgroundColor: NexoraColors.elevated,
        minimumSize: const Size(0, 46),
        side: const BorderSide(color: NexoraColors.border),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: NexoraColors.sidebar,
      indicatorColor: NexoraColors.accent.withValues(alpha: 0.16),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11.5,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? NexoraColors.accentBright : NexoraColors.textMuted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 22,
          color: selected ? NexoraColors.accentBright : NexoraColors.textMuted,
        );
      }),
    ),
  );
}
