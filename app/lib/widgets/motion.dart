import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/tokens.dart';

/// Small bits of motion used across the app. Every one of them steps aside
/// when the phone asks for reduced motion.
bool reduceMotion(BuildContext context) => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

/// Shrinks a little while a finger is on it, with a light tick on tap.
class Pressable extends StatefulWidget {
  const Pressable({super.key, required this.child, this.onTap, this.scale = 0.97});
  final Widget child;
  final VoidCallback? onTap;
  final double scale;
  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;
  void _set(bool v) {
    if (widget.onTap != null && _down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) => Listener(
        onPointerDown: (_) => _set(true),
        onPointerUp: (_) => _set(false),
        onPointerCancel: (_) => _set(false),
        child: AnimatedScale(
          scale: _down && !reduceMotion(context) ? widget.scale : 1,
          duration: M.fast,
          curve: M.curve,
          child: widget.child,
        ),
      );
}

/// Light haptic, then the action.
VoidCallback? withTick(VoidCallback? f) => f == null
    ? null
    : () {
        HapticFeedback.selectionClick();
        f();
      };

/// Fades and rises into place. [index] staggers items in a list (capped, so
/// item 30 does not wait three seconds).
class FadeSlideIn extends StatefulWidget {
  const FadeSlideIn({super.key, required this.child, this.index = 0});
  final Widget child;
  final int index;
  @override
  State<FadeSlideIn> createState() => _FadeSlideInState();
}

class _FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 380));
  late final Animation<double> _t = CurvedAnimation(parent: _c, curve: Curves.easeOutCubic);

  Timer? _wait;

  @override
  void initState() {
    super.initState();
    if (widget.index == 0) {
      _c.forward();
    } else {
      _wait = Timer(Duration(milliseconds: 45 * math.min(widget.index, 8)), _c.forward);
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (reduceMotion(context)) _c.value = 1;
  }

  @override
  void dispose() {
    _wait?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
        opacity: _t,
        child: AnimatedBuilder(
          animation: _t,
          builder: (_, child) => Transform.translate(offset: Offset(0, 14 * (1 - _t.value)), child: child),
          child: widget.child,
        ),
      );
}

/// Soft light sweep over loading placeholders.
class Shimmer extends StatefulWidget {
  const Shimmer({super.key, required this.child});
  final Widget child;
  @override
  State<Shimmer> createState() => _ShimmerState();
}

class _ShimmerState extends State<Shimmer> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1300))..repeat();
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (reduceMotion(context)) return widget.child;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) => ShaderMask(
        blendMode: BlendMode.srcATop,
        shaderCallback: (r) => LinearGradient(
          colors: const [C.placeholder, C.surface, C.placeholder],
          stops: const [0.35, 0.5, 0.65],
          begin: Alignment(-1.6 + 3.2 * _c.value, 0),
          end: Alignment(-0.6 + 3.2 * _c.value, 0),
        ).createShader(r),
        child: child,
      ),
      child: widget.child,
    );
  }
}

/// Gently bobs up and down. For icons on empty screens.
class Float extends StatefulWidget {
  const Float({super.key, required this.child});
  final Widget child;
  @override
  State<Float> createState() => _FloatState();
}

class _FloatState extends State<Float> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2400))..repeat(reverse: true);
  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (reduceMotion(context)) return widget.child;
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) => Transform.translate(offset: Offset(0, -5 * Curves.easeInOut.transform(_c.value)), child: child),
      child: widget.child,
    );
  }
}

/// Cycles through [words] with a quick fade, e.g. the search box hint.
class RotatingText extends StatefulWidget {
  const RotatingText({super.key, required this.prefix, required this.words, required this.style});
  final String prefix;
  final List<String> words;
  final TextStyle style;
  @override
  State<RotatingText> createState() => _RotatingTextState();
}

class _RotatingTextState extends State<RotatingText> {
  int _i = 0;
  late final Stream<int> _tick = Stream.periodic(const Duration(milliseconds: 2200), (n) => n);
  @override
  Widget build(BuildContext context) {
    if (widget.words.isEmpty) return Text(widget.prefix, style: widget.style);
    return StreamBuilder<int>(
      stream: reduceMotion(context) ? null : _tick,
      builder: (context, snap) {
        if (snap.hasData) _i = (snap.data! + 1) % widget.words.length;
        return Row(children: [
          Text(widget.prefix, style: widget.style),
          Flexible(
            child: AnimatedSwitcher(
              duration: M.normal,
              transitionBuilder: (c, a) => FadeTransition(
                opacity: a,
                child: SlideTransition(position: Tween(begin: const Offset(0, 0.4), end: Offset.zero).animate(a), child: c),
              ),
              child: Text(widget.words[_i], key: ValueKey(_i), style: widget.style.copyWith(color: C.primary, fontWeight: FontWeight.w600), overflow: TextOverflow.ellipsis),
            ),
          ),
        ]);
      },
    );
  }
}

/// Heart that pops and throws a few small hearts when it becomes saved.
class PopHeart extends StatefulWidget {
  const PopHeart({super.key, required this.saved, required this.filled, required this.empty});
  final bool saved;
  final IconData filled, empty;
  @override
  State<PopHeart> createState() => _PopHeartState();
}

class _PopHeartState extends State<PopHeart> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 650));

  @override
  void didUpdateWidget(PopHeart old) {
    super.didUpdateWidget(old);
    if (widget.saved && !old.saved && !reduceMotion(context)) _c.forward(from: 0);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _c,
        builder: (_, _) {
          final t = _c.value;
          final pop = t == 0 ? 1.0 : 1 + 0.35 * math.sin(math.min(t * 2, 1) * math.pi);
          return SizedBox(
            width: 24,
            height: 24,
            child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
              if (t > 0 && t < 1)
                for (var i = 0; i < 6; i++)
                  Transform.translate(
                    offset: Offset.fromDirection(-math.pi / 2 + (i - 2.5) * 0.55, 6 + 22 * Curves.easeOut.transform(t)),
                    child: Opacity(opacity: (1 - t).clamp(0, 1), child: Icon(widget.filled, size: 8, color: i.isEven ? C.primary : C.accent)),
                  ),
              Transform.scale(
                scale: pop,
                child: Icon(widget.saved ? widget.filled : widget.empty, color: widget.saved ? C.primary : C.ink2),
              ),
            ]),
          );
        },
      );
}
