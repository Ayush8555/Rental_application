import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../theme/tokens.dart';
import 'logo.dart';
import 'wordmark_paths.dart';

// The opening animation: "Quickett" is written in the Courgette hand, letter
// by letter, with a small green nib at the pen tip, then inked in and
// underlined. Writing takes 2.4 s; the splash then waits for the app to be
// ready and plays [exit] (0.5 s): the word lifts away while the sand colour
// of the next screen grows out from the middle.

/// Seconds on the [write] controller (3 s long) at which the word is finished.
const wordmarkDoneAt = 2.45;

class SplashWordmark extends StatelessWidget {
  const SplashWordmark({super.key, required this.write, required this.exit, required this.tagline});

  /// 0..1 over 3 seconds.
  final Animation<double> write;

  /// 0..1 over 0.5 seconds, after the word is done.
  final Animation<double> exit;
  final String tagline;

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: Listenable.merge([write, exit]),
        builder: (context, _) {
          final t = write.value * 3; // seconds
          final e = Curves.easeInCubic.transform(exit.value);
          double span(double a, double b, [Curve c = Curves.easeOut]) => c.transform(((t - a) / (b - a)).clamp(0.0, 1.0));
          final width = MediaQuery.sizeOf(context).width;
          final wordWidth = (width * 0.68).clamp(220.0, 340.0);
          return Stack(fit: StackFit.expand, children: [
            Opacity(
              opacity: 1 - e,
              child: Transform.translate(
                offset: Offset(0, -24 * e),
                child: Transform.scale(
                  scale: 1 - 0.06 * e,
                  child: Center(
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      // The Q-tag mark drops in first.
                      Opacity(
                        opacity: span(0, 0.3),
                        child: Transform.scale(
                          scale: 0.6 + 0.4 * span(0, 0.55, Curves.elasticOut),
                          child: Container(
                            width: 64,
                            height: 64,
                            decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(18)),
                            alignment: Alignment.center,
                            child: const LogoMark(size: 46, ring: C.primary, hole: C.surface),
                          ),
                        ),
                      ),
                      const SizedBox(height: S.s5),
                      SizedBox(
                        width: wordWidth,
                        height: wordWidth * _aspect,
                        child: CustomPaint(painter: _WordPainter(t)),
                      ),
                      const SizedBox(height: S.s3),
                      Opacity(
                        opacity: span(2.05, 2.45),
                        child: Transform.translate(
                          offset: Offset(0, 6 * (1 - span(2.05, 2.45))),
                          child: Text(tagline, style: T.secondary.copyWith(color: C.onPrimaryMuted, fontSize: 14, letterSpacing: 0.2)),
                        ),
                      ),
                    ]),
                  ),
                ),
              ),
            ),
            // The next screen's colour grows out from the middle.
            if (e > 0) CustomPaint(painter: _Reveal(e)),
          ]);
        },
      );
}

// Word box in font units: the glyph bounds plus room for the underline.
const _left = 0.0;
final double _right = wordmarkBounds.right + 120.0;
final double _top = wordmarkBounds.top - 40.0;
const _bottom = 660.0;
final _aspect = (_bottom - _top) / (_right - _left);

class _Glyph {
  _Glyph(this.path) : contours = path.computeMetrics().toList();
  final Path path;
  final List<ui.PathMetric> contours;
}

final List<_Glyph> _glyphs = [for (final d in wordmarkGlyphs) _Glyph(parseFontPath(d))];

/// Small parser for the path strings fontTools writes (M, L, H, Q, Z; absolute).
Path parseFontPath(String d) {
  final p = Path();
  final tokens = RegExp(r'[MLHQZ]|-?\d+(?:\.\d+)?').allMatches(d).map((m) => m.group(0)!).toList();
  var i = 0;
  var cmd = 'M';
  var x = 0.0, y = 0.0;
  double next() => double.parse(tokens[i++]);
  while (i < tokens.length) {
    final tk = tokens[i];
    if (RegExp(r'^[MLHQZ]$').hasMatch(tk)) {
      cmd = tk;
      i++;
      if (cmd == 'Z') {
        p.close();
        continue;
      }
    }
    switch (cmd) {
      case 'M':
        x = next();
        y = next();
        p.moveTo(x, y);
        cmd = 'L'; // later pairs after M are lines
      case 'L':
        x = next();
        y = next();
        p.lineTo(x, y);
      case 'H':
        x = next();
        p.lineTo(x, y);
      case 'Q':
        final cx = next(), cy = next();
        x = next();
        y = next();
        p.quadraticBezierTo(cx, cy, x, y);
      default:
        i++;
    }
  }
  return p;
}

class _WordPainter extends CustomPainter {
  _WordPainter(this.t);
  final double t; // seconds

  static const _start = 0.30, _step = 0.17, _each = 0.55;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width / (_right - _left);
    canvas.scale(s);
    canvas.translate(-_left + 60, -_top);

    final ink = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4 / s
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = C.onPrimary;
    Offset? nib;

    for (var i = 0; i < _glyphs.length; i++) {
      final g = _glyphs[i];
      final a = _start + i * _step;
      final p = Curves.easeInOutSine.transform(((t - a) / _each).clamp(0.0, 1.0));
      if (p <= 0) continue;
      // Ink fills in just behind the pen.
      final fill = ((t - (a + _each * 0.7)) / 0.3).clamp(0.0, 1.0);
      if (fill > 0) canvas.drawPath(g.path, Paint()..color = C.onPrimary.withValues(alpha: fill));
      if (fill < 1) {
        for (final c in g.contours) {
          canvas.drawPath(c.extractPath(0, c.length * p), ink..color = C.onPrimary.withValues(alpha: 1 - fill * 0.6));
        }
      }
      if (p < 1) {
        // Pen tip on the longest stroke of the letter being written.
        final main = g.contours.reduce((x, y) => x.length >= y.length ? x : y);
        nib = main.getTangentForOffset(main.length * p)?.position ?? nib;
      }
    }

    // Underline: a quick flick from left to right, in the tag green.
    final u = Curves.easeOutCubic.transform(((t - 1.95) / 0.45).clamp(0.0, 1.0));
    if (u > 0) {
      final swoosh = Path()
        ..moveTo(260, 560)
        ..cubicTo(2200, 470, 5000, 650, _right - 420, 430);
      final m = swoosh.computeMetrics().first;
      canvas.drawPath(
        m.extractPath(0, m.length * u),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 4 / s
          ..strokeCap = StrokeCap.round
          ..color = C.accent,
      );
      if (u < 1) nib = m.getTangentForOffset(m.length * u)?.position;
    }

    if (nib != null && t < 2.4) {
      final r = 3.2 / s;
      canvas.drawCircle(nib, r * 2.6, Paint()
        ..color = C.accent.withValues(alpha: 0.35)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, r * 1.4));
      canvas.drawCircle(nib, r, Paint()..color = C.onAccent);
    }
  }

  @override
  bool shouldRepaint(_WordPainter old) => old.t != t;
}

class _Reveal extends CustomPainter {
  _Reveal(this.e);
  final double e;
  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    canvas.drawCircle(c, size.longestSide * 0.75 * e, Paint()..color = C.background);
  }

  @override
  bool shouldRepaint(_Reveal old) => old.e != e;
}
