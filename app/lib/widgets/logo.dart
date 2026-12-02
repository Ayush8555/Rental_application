import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/tokens.dart';

/// The Quickett "Q Tag" mark: a ring whose tail is a price tag.
/// Drawn on a 120 x 120 grid and scaled to [size].
class LogoMark extends StatelessWidget {
  const LogoMark({super.key, this.size = 48, this.ring = C.primary, this.tag = C.accent, this.hole = C.surface});
  final double size;
  final Color ring, tag, hole;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _QTag(ring, tag, hole));
}

class _QTag extends CustomPainter {
  _QTag(this.ring, this.tag, this.hole);
  final Color ring, tag, hole;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 120);
    canvas.drawCircle(const Offset(52, 52), 33, Paint()..style = PaintingStyle.stroke..strokeWidth = 15..color = ring);
    canvas.save();
    canvas.translate(78, 78);
    canvas.rotate(math.pi / 4);
    canvas.translate(-78, -78);
    final p = Path()
      ..moveTo(72, 66)
      ..lineTo(98, 66)
      ..lineTo(110, 78)
      ..lineTo(98, 90)
      ..lineTo(72, 90)
      ..close();
    canvas.drawPath(p, Paint()..color = tag);
    canvas.drawCircle(const Offset(76, 78), 3.6, Paint()..color = hole);
    canvas.restore();
  }

  @override
  bool shouldRepaint(_QTag old) => old.ring != ring || old.tag != tag || old.hole != hole;
}
