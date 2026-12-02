import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'tokens.dart';

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: C.primary, primary: C.primary, surface: C.surface, error: C.danger, brightness: Brightness.light);
  OutlineInputBorder border(Color c, [double w = 1]) => OutlineInputBorder(borderRadius: BorderRadius.circular(R.input), borderSide: BorderSide(color: c, width: w));
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: C.background,
    fontFamily: T.body,
    fontFamilyFallback: T.fallback,
    textTheme: const TextTheme(
      headlineSmall: T.h1,
      titleLarge: T.h2,
      titleMedium: T.h3,
      bodyLarge: T.body15,
      bodyMedium: T.body15,
      bodySmall: T.secondary,
      labelSmall: T.label,
    ),
    appBarTheme: AppBarTheme(
      systemOverlayStyle: SystemUiOverlayStyle.dark,
      backgroundColor: C.background,
      foregroundColor: C.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      toolbarHeight: 64,
      titleSpacing: S.screen,
      titleTextStyle: T.h1.copyWith(fontSize: 24),
      actionsPadding: const EdgeInsets.only(right: S.s2),
    ),
    // Square white back button with a thin border, like the design.
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => Container(
        width: H.back,
        height: H.back,
        decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.input), border: Border.all(color: C.line)),
        child: const Icon(Icons.chevron_left, size: 22, color: C.ink),
      ),
    ),
    dividerTheme: const DividerThemeData(color: C.line, thickness: 1, space: 1),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: C.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: S.s4, vertical: S.s4),
      border: border(C.inputLine),
      enabledBorder: border(C.inputLine),
      focusedBorder: border(C.primary, 1.5),
      errorBorder: border(C.danger),
      focusedErrorBorder: border(C.danger, 1.5),
      helperStyle: T.label,
      errorStyle: T.label.copyWith(color: C.danger),
      hintStyle: T.body15.copyWith(color: C.ink2),
      helperMaxLines: 3,
      errorMaxLines: 3,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: C.surface,
      showDragHandle: true,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(R.sheet))),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: C.ink,
      contentTextStyle: T.body15.copyWith(color: C.surface),
      insetPadding: const EdgeInsets.all(S.screen),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.card)),
    ),
    cardTheme: CardThemeData(color: C.surface, elevation: 0, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.card), side: const BorderSide(color: C.line))),
    dialogTheme: DialogThemeData(backgroundColor: C.surface, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.tile))),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.surface : C.background),
        foregroundColor: const WidgetStatePropertyAll(C.ink),
        side: const WidgetStatePropertyAll(BorderSide(color: C.line)),
        textStyle: WidgetStatePropertyAll(T.strong.copyWith(fontSize: 14)),
        shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.input))),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: C.surface,
      indicatorColor: C.surface,
      overlayColor: const WidgetStatePropertyAll(C.surface),
      surfaceTintColor: C.surface,
      elevation: 0,
      height: 68,
      iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(size: 24, color: s.contains(WidgetState.selected) ? C.primary : C.ink2)),
      labelTextStyle: WidgetStateProperty.resolveWith((s) => T.label.copyWith(fontSize: 11, fontWeight: s.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500, color: s.contains(WidgetState.selected) ? C.primary : C.ink2)),
    ),
    chipTheme: ChipThemeData(
      backgroundColor: C.surface,
      selectedColor: C.primary,
      side: WidgetStateBorderSide.resolveWith((s) => BorderSide(color: s.contains(WidgetState.selected) ? C.primary : C.line)),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.chip)),
      padding: const EdgeInsets.symmetric(horizontal: S.s2, vertical: S.s2),
      labelStyle: T.strong.copyWith(fontSize: 14),
      secondaryLabelStyle: T.strong.copyWith(fontSize: 14, color: C.surface),
      showCheckmark: false,
    ),
    checkboxTheme: CheckboxThemeData(fillColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? C.primary : null)),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: C.primary),
    pageTransitionsTheme: const PageTransitionsTheme(builders: {TargetPlatform.android: FadeForwardsPageTransitionsBuilder()}),
  );
}
