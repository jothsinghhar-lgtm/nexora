import 'package:material_ui/material_ui.dart';

class NexoraColors {
  static const Color bg = Color(0xFF05080E);
  static const Color sidebar = Color(0xFF0A101B);
  static const Color surface = Color(0xFF0F1624);
  static const Color elevated = Color(0xFF162135);
  static const Color glass = Color(0xCC0F1624);
  static const Color border = Color(0xFF1F2D45);
  static const Color borderStrong = Color(0xFF2E4366);
  static const Color textPrimary = Color(0xFFF5F8FD);
  static const Color textSecondary = Color(0xFFA7B5CB);
  static const Color textMuted = Color(0xFF6E809C);
  static const Color accent = Color(0xFF06B6D4);
  static const Color accentBright = Color(0xFF22D3EE);
  static const Color accentIce = Color(0xFF67E8F9);
  static const Color accentInk = Color(0xFF031017);
  static const Color ok = Color(0xFF10B981);
  static const Color warn = Color(0xFFF59E0B);
  static const Color danger = Color(0xFFEF4444);

  static const LinearGradient brandGradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF22D3EE), Color(0xFF0891B2)],
  );

  static const LinearGradient cardSheen = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [Color(0xFF131D30), Color(0xFF0C121E)],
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
        borderRadius: BorderRadius.circular(18),
        side: const BorderSide(color: NexoraColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: NexoraColors.bg,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      hintStyle: const TextStyle(color: NexoraColors.textMuted, fontSize: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: NexoraColors.border),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: NexoraColors.accentBright, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: NexoraColors.accent,
        foregroundColor: NexoraColors.accentInk,
        minimumSize: const Size(0, 48),
        textStyle: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        elevation: 0,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: NexoraColors.textPrimary,
        backgroundColor: NexoraColors.elevated,
        minimumSize: const Size(0, 46),
        side: const BorderSide(color: NexoraColors.borderStrong),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: NexoraColors.sidebar,
      indicatorColor: NexoraColors.accent.withValues(alpha: 0.16),
      indicatorShape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11.5,
          fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          color: selected ? NexoraColors.accentIce : NexoraColors.textMuted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 22,
          color: selected ? NexoraColors.accentIce : NexoraColors.textMuted,
        );
      }),
    ),
  );
}
