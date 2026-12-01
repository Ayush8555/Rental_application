import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../l10n/app_localizations.dart';
import '../theme/tokens.dart';

/// How big the moment is. Money moments get the full show; small wins get a
/// quick burst so it never feels like spam.
enum Cheer {
  /// Payment approved, plan active: full-screen confetti rain + card.
  big,

  /// Item live, request posted, code applied, boost bought: burst + card.
  medium,

  /// Waiting-type success (UTR sent, ID uploaded): calm tick, no confetti.
  calm,
}

/// Shows the celebration on top of everything and returns when it closes.
Future<void> celebrate(BuildContext context, {required String title, String? body, Cheer level = Cheer.medium, IconData? icon}) {
  switch (level) {
    case Cheer.big:
      HapticFeedback.heavyImpact();
    case Cheer.medium:
      HapticFeedback.mediumImpact();
    case Cheer.calm:
      HapticFeedback.lightImpact();
  }
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: true,
    barrierLabel: MaterialLocalizations.of(context).modalBarrierDismissLabel,
    barrierColor: const Color(0x00000000),
    transitionDuration: M.normal,
    pageBuilder: (_, _, _) => _Celebration(title: title, body: body, level: level, icon: icon),
    transitionBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
  );
}

class _Celebration extends StatefulWidget {
  const _Celebration({required this.title, required this.body, required this.level, required this.icon});
  final String title;
  final String? body;
  final Cheer level;
  final IconData? icon;
  @override
  State<_Celebration> createState() => _CelebrationState();
}

class _CelebrationState extends State<_Celebration> with TickerProviderStateMixin {
  late final AnimationController _confetti;
  late final AnimationController _card;
  late final List<_Bit> _bits;

  @override
  void initState() {
    super.initState();
    final rnd = math.Random();
    final n = switch (widget.level) { Cheer.big => 170, Cheer.medium => 80, Cheer.calm => 0 };
    _bits = List.generate(n, (i) => _Bit.random(rnd, rain: widget.level == Cheer.big && i.isEven));
    _confetti = AnimationController(vsync: this, duration: Duration(milliseconds: widget.level == Cheer.big ? 4600 : 2200));
    _card = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
    final reduce = WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;
    if (reduce) {
      _card.value = 1;
    } else {
      _confetti.forward();
      _card.forward();
    }
    // Calm and medium close by themselves; big waits for the tap so people can enjoy it.
    if (widget.level != Cheer.big) {
      Future<void>.delayed(Duration(milliseconds: widget.level == Cheer.calm ? 1800 : 2600), () {
        if (mounted) Navigator.of(context).maybePop();
      });
    }
  }

  @override
  void dispose() {
    _confetti.dispose();
    _card.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final pop = CurvedAnimation(parent: _card, curve: const Interval(0, 0.55, curve: Curves.elasticOut));
    final tick = CurvedAnimation(parent: _card, curve: const Interval(0.25, 0.8, curve: Curves.easeOutCubic));
    final ring = CurvedAnimation(parent: _card, curve: const Interval(0.15, 1, curve: Curves.easeOut));
    final text = CurvedAnimation(parent: _card, curve: const Interval(0.45, 1, curve: Curves.easeOut));
    return Material(
      color: C.ink.withValues(alpha: 0.55),
      child: InkWell(
        onTap: () => Navigator.of(context).maybePop(),
        child: Stack(children: [
          // Confetti sits behind the card so the text stays readable.
          if (_bits.isNotEmpty)
            IgnorePointer(
              child: AnimatedBuilder(
                animation: _confetti,
                builder: (_, _) => CustomPaint(size: Size.infinite, painter: _ConfettiPainter(_bits, _confetti.value)),
              ),
            ),
          Center(
            child: Padding(
              padding: const EdgeInsets.all(S.s8),
              child: Container(
                padding: const EdgeInsets.fromLTRB(S.s6, S.s8, S.s6, S.s6),
                decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.sheet + 4)),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  AnimatedBuilder(
                    animation: _card,
                    builder: (_, _) => SizedBox(
                      width: 120,
                      height: 120,
                      child: Stack(alignment: Alignment.center, children: [
                        // Ring that pulses out once.
                        Opacity(
                          opacity: (1 - ring.value).clamp(0, 1),
                          child: Container(
                            width: 70 + 50 * ring.value,
                            height: 70 + 50 * ring.value,
                            decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: C.primary, width: 3)),
                          ),
                        ),
                        Transform.scale(
                          scale: pop.value,
                          child: Container(
                            width: 84,
                            height: 84,
                            decoration: const BoxDecoration(color: C.primary, shape: BoxShape.circle),
                            child: widget.icon != null
                                ? Icon(widget.icon, color: C.surface, size: 40)
                                : CustomPaint(painter: _TickPainter(tick.value)),
                          ),
                        ),
                      ]),
                    ),
                  ),
                  const SizedBox(height: S.s4),
                  FadeTransition(
                    opacity: text,
                    child: SlideTransition(
                      position: Tween(begin: const Offset(0, 0.3), end: Offset.zero).animate(text),
                      child: Column(children: [
                        Text(widget.title, textAlign: TextAlign.center, style: T.h1.copyWith(fontSize: 24)),
                        if (widget.body != null) ...[
                          const SizedBox(height: S.s2),
                          Text(widget.body!, textAlign: TextAlign.center, style: T.body15.copyWith(color: C.ink2)),
                        ],
                        if (widget.level == Cheer.big) ...[
                          const SizedBox(height: S.s5),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton(
                              style: FilledButton.styleFrom(backgroundColor: C.primary, minimumSize: const Size(S.touch, H.button), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.button))),
                              onPressed: () => Navigator.of(context).maybePop(),
                              child: Text(l.cheerDone, style: T.strong.copyWith(color: C.surface, fontSize: 16)),
                            ),
                          ),
                        ],
                      ]),
                    ),
                  ),
                ]),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

/// Check mark that draws itself.
class _TickPainter extends CustomPainter {
  _TickPainter(this.t);
  final double t;
  @override
  void paint(Canvas canvas, Size size) {
    final p = Path()
      ..moveTo(size.width * 0.27, size.height * 0.52)
      ..lineTo(size.width * 0.44, size.height * 0.68)
      ..lineTo(size.width * 0.74, size.height * 0.36);
    final m = p.computeMetrics().first;
    canvas.drawPath(
      m.extractPath(0, m.length * t),
      Paint()
        ..color = C.surface
        ..style = PaintingStyle.stroke
        ..strokeWidth = 7
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_TickPainter old) => old.t != t;
}

const _colors = [C.primary, C.accent, Color(0xFFFACC15), Color(0xFF2DD4BF), Color(0xFFF472B6), C.surface, Color(0xFF60A5FA)];

/// One piece of confetti. Either shoots up from the bottom corners (burst)
/// or falls from the top (rain).
class _Bit {
  _Bit(this.x, this.y, this.vx, this.vy, this.spin, this.size, this.color, this.shape, this.delay);
  factory _Bit.random(math.Random r, {required bool rain}) {
    final left = r.nextBool();
    if (rain) {
      return _Bit(r.nextDouble(), -0.05 - r.nextDouble() * 0.25, (r.nextDouble() - 0.5) * 0.12, 0.14 + r.nextDouble() * 0.16, (r.nextDouble() - 0.5) * 14, 6 + r.nextDouble() * 7, _colors[r.nextInt(_colors.length)], r.nextInt(3), r.nextDouble() * 0.45);
    }
    return _Bit(left ? 0.0 : 1.0, 1.02, (left ? 1 : -1) * (0.25 + r.nextDouble() * 0.55), -(1.1 + r.nextDouble() * 0.7), (r.nextDouble() - 0.5) * 16, 6 + r.nextDouble() * 7, _colors[r.nextInt(_colors.length)], r.nextInt(3), r.nextDouble() * 0.12);
  }
  final double x, y, vx, vy, spin, size, delay;
  final Color color;
  final int shape; // 0 strip, 1 square, 2 dot
}

class _ConfettiPainter extends CustomPainter {
  _ConfettiPainter(this.bits, this.t);
  final List<_Bit> bits;
  final double t;
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint();
    for (final b in bits) {
      final lt = ((t - b.delay) / (1 - b.delay)).clamp(0.0, 1.0);
      if (lt <= 0) continue;
      const g = 2.2; // gravity, in screen heights per second²
      final secs = lt * (b.vy > 0 ? 4.4 : 2.2); // rain falls slowly over the whole show
      final x = (b.x + b.vx * secs) * size.width + math.sin(secs * 6 + b.spin) * 10;
      final y = (b.y + b.vy * secs + 0.5 * g * secs * secs * (b.vy < 0 ? 1 : 0.02)) * size.height;
      if (y > size.height + 20) continue;
      final fade = lt > 0.8 ? (1 - lt) / 0.2 : 1.0;
      paint.color = b.color.withValues(alpha: fade);
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(b.spin * secs);
      switch (b.shape) {
        case 0:
          canvas.drawRRect(RRect.fromRectAndRadius(Rect.fromCenter(center: Offset.zero, width: b.size * 0.5, height: b.size * 1.6), const Radius.circular(1.5)), paint);
        case 1:
          // Flip effect: squash on one axis over time.
          canvas.scale(1, math.cos(secs * 8 + b.spin).abs() * 0.8 + 0.2);
          canvas.drawRect(Rect.fromCenter(center: Offset.zero, width: b.size, height: b.size), paint);
        default:
          canvas.drawCircle(Offset.zero, b.size * 0.42, paint);
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => old.t != t;
}
