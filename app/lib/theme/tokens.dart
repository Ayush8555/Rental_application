import 'package:flutter/material.dart';

/// Design tokens from BUILD_PLAN section 8. Screens use these only; no raw
/// colours, sizes or font names anywhere else.
abstract final class C {
  // QUICKETT "Purple Sand": purple brand, warm sand ground, Rama green for small highlights only.
  static const primary = Color(0xFF5B2D8E);
  static const primaryDark = Color(0xFF4A2475); // pressed
  static const primarySoft = Color(0xFFEEE6F4); // primaryTint
  static const onPrimary = Color(0xFFFFFFFF);
  static const ink = Color(0xFF2B2118); // textPrimary
  static const ink2 = Color(0xFF857563); // textMuted
  static const line = Color(0xFFE6DBC9); // border
  static const surface = Color(0xFFFFFDF9);
  static const background = Color(0xFFF5EFE5); // bg, warm sand
  static const accent = Color(0xFF00897B); // Rama green: stars, ticks, "Popular", small highlights only
  static const accentDark = Color(0xFF00796B);
  static const onAccent = Color(0xFFFFFFFF);
  static const gold = accent; // old name, now the green highlight
  static const goldSoft = primarySoft;
  static const goldInk = primary;
  static const peach = Color(0xFFF3EDF8);
  static const whatsapp = primary; // WhatsApp button is a purple outline in this theme
  static const success = Color(0xFF1E9E5A);
  static const danger = Color(0xFFC0392B); // error
  static const dangerSoft = Color(0xFFF8E5E2);
  static const warningBright = Color(0xFFE0A100); // fills and dots
  static const warning = Color(0xFF8A6200); // same hue, dark enough to read as text
  static const warningSoft = Color(0xFFFBF1D6);
  static const navy = ink;
  static const neutralSoft = Color(0xFFE9E1D4); // disabledBg
  static const disabledText = Color(0xFFA89A88);
  static const placeholder = Color(0xFFE9E1D4);
  static const inputLine = line;
  static const accentSoft = primarySoft;
  static const accentLine = Color(0xFFD9C8E8);
  static const shadow = Color(0x1A2B2118);
  static const overlay = Color(0x732B2118); // rgba(43,33,24,0.45)
  // Bottom fade under text that sits on a banner photo.
  static const scrim = Color(0xC22B2118);
  static const scrimClear = Color(0x002B2118);
  static const onPrimarySoft = Color(0x26FFFFFF); // white 15% on purple
  static const onPrimaryMuted = Color(0xD9FFFFFF); // white 85% on purple
  static const onPhotoBg = Color(0xFFFFFFFF); // round buttons sitting on a photo
  static const onPhotoIcon = Color(0xFF111111);

  /// Soft backgrounds that rotate across category tiles.
  static const tints = [primarySoft, Color(0xFFEDE6DA), Color(0xFFF3EDF8), Color(0xFFEDE6DA), primarySoft, Color(0xFFF3EDF8)];
  static const tintInk = [primary, primaryDark, primary, primaryDark, primary, primaryDark];

  /// Confetti.
  static const party = [primary, accent, Color(0xFF8E5CC2), primarySoft, surface, Color(0xFF4DB6AC), Color(0xFFE6DBC9)];
}

abstract final class S {
  static const s1 = 4.0;
  static const s2 = 8.0;
  static const s3 = 12.0;
  static const s4 = 16.0;
  static const s5 = 20.0;
  static const s6 = 24.0;
  static const s8 = 32.0;
  static const screen = 16.0; // side padding on every screen
  static const touch = 48.0;
}

abstract final class R {
  static const input = 14.0;
  static const button = 13.0;
  static const card = 16.0;
  static const tile = 16.0;
  static const sheet = 22.0;
  static const pill = 999.0;
  static const chip = 12.0;
}

abstract final class H {
  static const button = 54.0;
  static const input = 52.0;
  static const back = 44.0;
}

abstract final class T {
  static const head = 'Courgette'; // calligraphy, headings only (one weight)
  static const body = 'Manrope';
  static const fallback = ['NotoSansDevanagari'];

  static const h1 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 28, fontWeight: FontWeight.w400, color: C.ink, height: 1.25);
  static const h2 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w400, color: C.ink, height: 1.3);
  static const h3 = TextStyle(fontFamily: head, fontFamilyFallback: fallback, fontSize: 17, fontWeight: FontWeight.w400, color: C.ink, height: 1.3);
  static const body15 = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 15, fontWeight: FontWeight.w400, color: C.ink, height: 1.45);
  static const strong = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 15, fontWeight: FontWeight.w600, color: C.ink, height: 1.45);
  static const secondary = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 13, fontWeight: FontWeight.w400, color: C.ink2, height: 1.4);
  static const label = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 12, fontWeight: FontWeight.w500, color: C.ink2, height: 1.3);
  /// Numbers people type or copy (phone, OTP, UTR, codes): never in the script font.
  static const digits = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w600, color: C.ink, fontFeatures: [FontFeature.tabularFigures()]);
  static const price = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 16, fontWeight: FontWeight.w700, color: C.primary, fontFeatures: [FontFeature.tabularFigures()]);
  static const priceLarge = TextStyle(fontFamily: body, fontFamilyFallback: fallback, fontSize: 20, fontWeight: FontWeight.w700, color: C.ink, fontFeatures: [FontFeature.tabularFigures()]);
}

abstract final class M {
  static const fast = Duration(milliseconds: 150);
  static const normal = Duration(milliseconds: 220);
  static const slide = Duration(milliseconds: 450);
  static const curve = Curves.easeOut;
}
