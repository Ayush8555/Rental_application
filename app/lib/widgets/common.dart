import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import '../theme/icons.dart';
import '../core/api.dart';
import '../l10n/app_localizations.dart';
import '../theme/tokens.dart';
import 'motion.dart';

// ---------------------------------------------------------------- buttons

enum BtnKind { primary, secondary, text, whatsapp, danger, accent, light }

class Btn extends StatelessWidget {
  const Btn(this.label, {super.key, this.onPressed, this.kind = BtnKind.primary, this.loading = false, this.icon, this.full = true, this.iconAfter = false, this.dense = false});
  final String label;
  /// Tighter padding for three buttons side by side.
  final bool dense;
  final VoidCallback? onPressed;
  final BtnKind kind;
  final bool loading, full, iconAfter;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final bg = switch (kind) { BtnKind.primary => C.primary, BtnKind.danger => C.danger, BtnKind.accent => C.accent, _ => C.surface };
    final fgOn = switch (kind) { BtnKind.primary || BtnKind.danger => C.onPrimary, BtnKind.accent => C.onAccent, BtnKind.secondary || BtnKind.whatsapp || BtnKind.text || BtnKind.light => C.primary };
    final off = onPressed == null && !loading;
    final fg = off ? C.disabledText : fgOn;
    final child = loading
        ? SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2, color: fg))
        : Row(mainAxisSize: MainAxisSize.min, children: [
            if (icon != null && !iconAfter) ...[Icon(icon, size: dense ? 18 : 20, color: fg), SizedBox(width: dense ? S.s1 + 2 : S.s2)],
            Flexible(child: Text(label, overflow: TextOverflow.ellipsis, style: T.strong.copyWith(color: fg, fontSize: dense ? 15 : 16))),
            if (icon != null && iconAfter) ...[const SizedBox(width: S.s2), Icon(icon, size: 20, color: fg)],
          ]);
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(R.button),
      side: kind == BtnKind.secondary || kind == BtnKind.whatsapp ? BorderSide(color: off ? C.line : C.primary, width: 1.5) : BorderSide.none,
    );
    final btn = kind == BtnKind.text
        ? TextButton(onPressed: loading ? null : onPressed, style: TextButton.styleFrom(minimumSize: const Size(S.touch, S.touch), shape: shape), child: child)
        : FilledButton(
            onPressed: loading ? null : onPressed,
            style: FilledButton.styleFrom(
              backgroundColor: bg,
              foregroundColor: fg,
              disabledBackgroundColor: kind == BtnKind.secondary || kind == BtnKind.whatsapp ? C.surface : C.neutralSoft,
              disabledForegroundColor: C.disabledText,
              minimumSize: const Size(S.touch, H.button),
              padding: EdgeInsets.symmetric(horizontal: dense ? S.s2 : S.s5),
              shape: shape,
              elevation: 0,
            ),
            child: child,
          );
    final sized = full && kind != BtnKind.text ? SizedBox(width: double.infinity, child: btn) : btn;
    return Pressable(onTap: loading ? null : onPressed, child: sized);
  }
}

// ---------------------------------------------------------------- photos

/// Real photos at 4:3 in lists. Grey box with the category icon while loading
/// or when there is no photo.
class Photo extends StatelessWidget {
  const Photo(this.url, {super.key, this.icon, this.ratio = 4 / 3, this.radius = R.input});
  final String? url;
  final IconData? icon;
  final double ratio, radius;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(color: C.primarySoft, alignment: Alignment.center, child: Icon(icon ?? PhosphorIconsRegular.image, color: C.primary, size: 30));
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: AspectRatio(
        aspectRatio: ratio,
        child: url == null ? placeholder : CachedNetworkImage(imageUrl: url!, fit: BoxFit.cover, placeholder: (_, _) => placeholder, errorWidget: (_, _, _) => placeholder, fadeInDuration: M.fast),
      ),
    );
  }
}

IconData categoryIcon(String name) => switch (name) {
      'camera' => PhosphorIconsRegular.camera,
      'wrench' => PhosphorIconsRegular.wrench,
      'armchair' => PhosphorIconsRegular.armchair,
      'moped' => PhosphorIconsRegular.moped,
      'bicycle' => PhosphorIconsRegular.bicycle,
      'device-mobile' => PhosphorIconsRegular.deviceMobile,
      'confetti' => PhosphorIconsRegular.confetti,
      'book' => PhosphorIconsRegular.book,
      'tent' => PhosphorIconsRegular.tent,
      'television' => PhosphorIconsRegular.television,
      'game-controller' => PhosphorIconsRegular.gameController,
      'baby' => PhosphorIconsRegular.baby,
      _ => PhosphorIconsRegular.package,
    };

// ---------------------------------------------------------------- states

class Skeleton extends StatelessWidget {
  const Skeleton({super.key, this.height = 16, this.width, this.radius = R.input});
  final double height;
  final double? width;
  final double radius;
  @override
  Widget build(BuildContext context) => Shimmer(child: Container(height: height, width: width, decoration: BoxDecoration(color: C.placeholder, borderRadius: BorderRadius.circular(radius))));
}

/// Grey blocks in the shape of the list rows (no spinners on lists).
class ListSkeleton extends StatelessWidget {
  const ListSkeleton({super.key, this.rows = 6});
  final int rows;
  @override
  Widget build(BuildContext context) => ListView.separated(
        physics: const NeverScrollableScrollPhysics(),
        padding: const EdgeInsets.all(S.screen),
        itemCount: rows,
        separatorBuilder: (_, _) => const SizedBox(height: S.s3),
        itemBuilder: (_, _) => const Row(children: [
          Skeleton(height: 84, width: 112),
          SizedBox(width: S.s3),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(), SizedBox(height: S.s2), Skeleton(width: 120), SizedBox(height: S.s3), Skeleton(width: 80, height: 18)])),
        ]),
      );
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.text, this.action, this.onAction});
  final IconData icon;
  final String text;
  final String? action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(S.s6),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Float(child: Icon(icon, size: 40, color: C.primary)),
          const SizedBox(height: S.s3),
          Text(text, style: T.body15),
          if (action != null) ...[const SizedBox(height: S.s4), Btn(action!, onPressed: onAction, full: false)],
        ]),
      );
}

class ErrorRetry extends StatelessWidget {
  const ErrorRetry({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    return EmptyState(icon: PhosphorIconsRegular.wifiSlash, text: errorText(l, error), action: l.retry, onAction: onRetry);
  }
}

String errorText(L l, Object e) {
  if (e is ApiException) {
    return switch (e.kind) {
      ApiErrorKind.offline => l.networkError,
      ApiErrorKind.server => l.serverDown,
      ApiErrorKind.blocked => l.accountBlocked,
      _ => e.message,
    };
  }
  return l.somethingWrong;
}

void toast(BuildContext context, String text) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text), duration: const Duration(seconds: 3)));
}

// ---------------------------------------------------------------- pills, sections

class StatusPill extends StatelessWidget {
  const StatusPill(this.status, {super.key});
  final String status;
  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final (label, fg, bg) = switch (status) {
      'LIVE' || 'APPROVED' => (status == 'LIVE' ? l.statusLIVE : l.statusAPPROVED, C.primaryDark, C.primarySoft),
      'REVIEW' => (l.statusREVIEW, C.warning, C.warningSoft),
      'PENDING' || 'CREATED' => (l.statusPENDING, C.warning, C.warningSoft),
      'RENTED_OUT' => (l.statusRENTED_OUT, C.ink, C.peach),
      'REJECTED' => (l.statusREJECTED, C.danger, C.dangerSoft),
      'HIDDEN' => (l.statusHIDDEN, C.ink2, C.neutralSoft),
      _ => (l.statusDRAFT, C.ink2, C.neutralSoft),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: S.s2 + 2, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(R.pill)),
      child: Text(label, style: T.label.copyWith(color: fg, fontWeight: FontWeight.w600)),
    );
  }
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(S.screen, S.s5, S.screen, S.s2),
        child: Row(children: [Expanded(child: Text(text, style: T.h3.copyWith(fontSize: 17))), ?trailing]),
      );
}

class CardBox extends StatelessWidget {
  const CardBox({super.key, required this.child, this.padding = const EdgeInsets.all(S.s4), this.onTap});
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Pressable(
        onTap: onTap,
        child: Material(
          color: C.surface,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.card), side: const BorderSide(color: C.line)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(onTap: withTick(onTap), child: Padding(padding: padding, child: child)),
        ),
      );
}

/// Shows "No internet" at the top when a request fails offline.
class OfflineBanner extends StatelessWidget {
  const OfflineBanner({super.key});
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        color: C.navy,
        padding: const EdgeInsets.symmetric(horizontal: S.screen, vertical: S.s2),
        child: Text(L.of(context).offlineBanner, style: T.secondary.copyWith(color: C.surface)),
      );
}

/// Small rounded tag ("Lister", "Popular", "Selected").
class Tag extends StatelessWidget {
  const Tag(this.text, {super.key, this.fg = C.primaryDark, this.bg = C.primarySoft});
  final String text;
  final Color fg, bg;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: S.s2 + 2, vertical: S.s1),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(R.pill)),
        child: Text(text, style: T.label.copyWith(color: fg, fontWeight: FontWeight.w600)),
      );
}

/// Rounded square with a soft fill and an icon in it (categories, benefits).
class IconTile extends StatelessWidget {
  const IconTile(this.icon, {super.key, this.size = 52, this.fg = C.primary, this.bg = C.primarySoft});
  final IconData icon;
  final double size;
  final Color fg, bg;
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(size * 0.27)),
        alignment: Alignment.center,
        child: Icon(icon, color: fg, size: size * 0.46),
      );
}

/// Full-screen photos with pinch to zoom.
class PhotoZoom extends StatelessWidget {
  const PhotoZoom(this.images, this.start, {super.key});
  final List<String> images;
  final int start;
  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: C.ink,
        appBar: AppBar(backgroundColor: C.ink, foregroundColor: C.surface, shape: const Border()),
        body: PageView.builder(
          controller: PageController(initialPage: start),
          itemCount: images.length,
          itemBuilder: (_, i) => InteractiveViewer(maxScale: 4, child: Center(child: Photo(images[i], radius: 0))),
        ),
      );
}

