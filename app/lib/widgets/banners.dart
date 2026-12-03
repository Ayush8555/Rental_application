import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../state/app_state.dart';
import '../theme/icons.dart';
import '../theme/tokens.dart';
import 'common.dart';

/// Views are sent once per banner per app run; the server also counts a
/// phone once a day, so nothing here needs to be exact.
final _viewed = <String>{};

void _event(WidgetRef ref, String id, String type) {
  if (type == 'view' && !_viewed.add(id)) return;
  unawaited(ref.read(repoProvider).bannerEvent(id, type).catchError((_) {}));
}

/// Where a banner goes when tapped. Only https links leave the app.
Future<void> openBanner(BuildContext context, WidgetRef ref, AppBanner b) async {
  if (!b.hasLink) return;
  _event(ref, b.id, 'click');
  final v = b.linkValue!;
  switch (b.linkType) {
    case 'URL':
      final uri = Uri.tryParse(v);
      if (uri != null && uri.scheme == 'https') await launchUrl(uri, mode: LaunchMode.externalApplication);
    case 'CATEGORY':
      context.go('/search?category=${Uri.encodeComponent(v)}');
    case 'LISTING':
      unawaited(context.push('/item/${Uri.encodeComponent(v)}'));
  }
}

/// Home strip: one banner at a time, swipes and moves on its own every 5 s.
class BannerCarousel extends ConsumerStatefulWidget {
  const BannerCarousel(this.items, {super.key, this.countViews = true});
  final List<AppBanner> items;
  /// Off in widget tests, which have no server.
  final bool countViews;
  @override
  ConsumerState<BannerCarousel> createState() => _BannerCarouselState();
}

class _BannerCarouselState extends ConsumerState<BannerCarousel> {
  final _page = PageController(viewportFraction: 1);
  Timer? _timer;
  int _index = 0;

  @override
  void initState() {
    super.initState();
    _restart();
    WidgetsBinding.instance.addPostFrameCallback((_) => _seen(0));
  }

  @override
  void dispose() {
    _timer?.cancel();
    _page.dispose();
    super.dispose();
  }

  void _seen(int i) {
    if (mounted && widget.countViews && i < widget.items.length) _event(ref, widget.items[i].id, 'view');
  }

  void _restart() {
    _timer?.cancel();
    if (widget.items.length < 2) return;
    _timer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (!_page.hasClients) return;
      final next = (_index + 1) % widget.items.length;
      unawaited(_page.animateToPage(next, duration: M.slide, curve: Curves.easeOutCubic));
    });
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.items;
    return Column(children: [
      AspectRatio(
        aspectRatio: 2,
        child: Listener(
          onPointerDown: (_) => _timer?.cancel(),
          onPointerUp: (_) => _restart(),
          child: PageView.builder(
            controller: _page,
            itemCount: items.length,
            onPageChanged: (i) {
              setState(() => _index = i);
              _seen(i);
            },
            itemBuilder: (_, i) => Padding(
              padding: const EdgeInsets.symmetric(horizontal: S.screen),
              child: _BannerCard(items[i], onTap: () => openBanner(context, ref, items[i])),
            ),
          ),
        ),
      ),
      if (items.length > 1) ...[
        const SizedBox(height: S.s2),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          for (var i = 0; i < items.length; i++)
            AnimatedContainer(
              duration: M.fast,
              margin: const EdgeInsets.symmetric(horizontal: 3),
              width: i == _index ? 18 : 6,
              height: 6,
              decoration: BoxDecoration(color: i == _index ? C.primary : C.line, borderRadius: BorderRadius.circular(3)),
            ),
        ]),
      ],
    ]);
  }
}

class _BannerCard extends StatelessWidget {
  const _BannerCard(this.b, {required this.onTap});
  final AppBanner b;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(color: C.primarySoft, alignment: Alignment.center, child: const Icon(PhosphorIconsRegular.image, color: C.primary, size: 30));
    return Semantics(
      button: b.hasLink,
      label: b.title,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(R.card),
        child: Material(
          color: C.primarySoft,
          child: InkWell(
            onTap: b.hasLink ? onTap : null,
            child: Stack(fit: StackFit.expand, children: [
              CachedNetworkImage(imageUrl: b.imageUrl, fit: BoxFit.cover, placeholder: (_, _) => placeholder, errorWidget: (_, _, _) => placeholder, fadeInDuration: M.fast),
              const DecoratedBox(
                decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [0.35, 1], colors: [C.scrimClear, C.scrim])),
              ),
              Positioned(
                left: S.s4,
                right: S.s4,
                bottom: S.s4,
                child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Expanded(
                    child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(b.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: T.h3.copyWith(color: C.onPrimary, fontSize: 19)),
                      if (b.message != null) ...[
                        const SizedBox(height: 2),
                        Text(b.message!, maxLines: 1, overflow: TextOverflow.ellipsis, style: T.secondary.copyWith(color: C.onPrimaryMuted)),
                      ],
                    ]),
                  ),
                  if (b.hasLink && b.ctaLabel != null) ...[
                    const SizedBox(width: S.s3),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: S.s3, vertical: S.s2),
                      decoration: BoxDecoration(color: C.surface, borderRadius: BorderRadius.circular(R.chip)),
                      child: Row(mainAxisSize: MainAxisSize.min, children: [
                        Text(b.ctaLabel!, style: T.label.copyWith(color: C.primary, fontSize: 13, fontWeight: FontWeight.w700)),
                        const SizedBox(width: 2),
                        const Icon(PhosphorIconsRegular.caretRight, size: 14, color: C.primary),
                      ]),
                    ),
                  ],
                ]),
              ),
            ]),
          ),
        ),
      ),
    );
  }
}

/// The poster shows once per phone, a moment after the home screen opens.
Future<void> showPosterOnce(BuildContext context, WidgetRef ref, AppBanner p) async {
  final store = ref.read(storeProvider);
  if (await store.posterSeen(p.id)) return;
  await store.markPosterSeen(p.id);
  if (!context.mounted) return;
  _event(ref, p.id, 'view');
  await showDialog<void>(
    context: context,
    barrierColor: C.overlay,
    builder: (dialogContext) => _PosterDialog(p, onOpen: () {
      Navigator.of(dialogContext).pop();
      unawaited(openBanner(context, ref, p));
    }),
  );
}

class _PosterDialog extends StatelessWidget {
  const _PosterDialog(this.p, {required this.onOpen});
  final AppBanner p;
  final VoidCallback onOpen;

  @override
  Widget build(BuildContext context) {
    final l = L.of(context);
    final maxImage = MediaQuery.sizeOf(context).height * 0.5;
    return Dialog(
      backgroundColor: C.surface,
      insetPadding: const EdgeInsets.symmetric(horizontal: S.s6, vertical: S.s6),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.sheet)),
      clipBehavior: Clip.antiAlias,
      child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Stack(children: [
          ConstrainedBox(
            constraints: BoxConstraints(maxHeight: maxImage),
            child: AspectRatio(
              aspectRatio: p.width / p.height,
              child: CachedNetworkImage(imageUrl: p.imageUrl, fit: BoxFit.cover, placeholder: (_, _) => Container(color: C.primarySoft), errorWidget: (_, _, _) => Container(color: C.primarySoft)),
            ),
          ),
          Positioned(
            top: S.s3,
            right: S.s3,
            child: Material(
              color: C.onPhotoBg,
              shape: const CircleBorder(),
              child: IconButton(
                tooltip: l.notNow,
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(PhosphorIconsRegular.x, size: 20, color: C.onPhotoIcon),
              ),
            ),
          ),
        ]),
        Padding(
          padding: const EdgeInsets.fromLTRB(S.s5, S.s4, S.s5, S.s5),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(p.title, style: T.h2),
            if (p.message != null) ...[
              const SizedBox(height: S.s1),
              Text(p.message!, style: T.body15.copyWith(color: C.ink2)),
            ],
            const SizedBox(height: S.s4),
            if (p.hasLink) Btn(p.ctaLabel ?? l.continueLabel, onPressed: onOpen) else Btn(l.notNow, kind: BtnKind.secondary, onPressed: () => Navigator.of(context).pop()),
          ]),
        ),
      ]),
    );
  }
}
