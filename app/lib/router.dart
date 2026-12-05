import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'data/models.dart';
import 'screens/account.dart';
import 'screens/availability.dart';
import 'screens/browse.dart';
import 'screens/chat.dart';
import 'screens/discover.dart';
import 'screens/rent_money.dart';
import 'screens/rentals.dart';
import 'screens/gallery.dart';
import 'screens/lister.dart';
import 'screens/money.dart';
import 'screens/onboarding.dart';
import 'screens/password.dart';
import 'state/app_state.dart';

// Deep links (App Links): https://www.<domain>/i/<shortId> opens the item.
// Parameters from links are validated before use (M4).
final _shortId = RegExp(r'^[A-Z0-9]{10}$');
final _uuid = RegExp(r'^[0-9a-f-]{36}$');

/// Paths that need a signed-in user; guests are sent to sign in and back.
const _private = ['/add-item', '/edit-item', '/plans', '/pay', '/utr', '/payment', '/payments', '/boost', '/notifications', '/delete-account', '/refer', '/request', '/my-requests', '/id-verify', '/my-shop', '/edit-profile', '/my-items', '/saved', '/chats', '/chat', '/rentals', '/alerts', '/payout', '/earnings', '/change-password'];

GoRouter buildRouter(WidgetRef ref) {
  final rootKey = GlobalKey<NavigatorState>();
  return GoRouter(
    navigatorKey: rootKey,
    initialLocation: '/',
    // Any link the app does not know (an old or mistyped App Link) goes home.
    errorBuilder: (_, _) => const _GoHome(),
    redirect: (context, state) {
      final loc = state.matchedLocation;
      if (loc.startsWith('/i/') || loc.startsWith('/s/')) {
        final id = state.pathParameters['shortId'] ?? '';
        return _shortId.hasMatch(id) ? null : '/home';
      }
      final s = ref.read(sessionProvider);
      if (s.status == AuthStatus.unknown) return loc == '/' ? null : null;
      if (!s.signedIn && _private.any((p) => loc == p || loc.startsWith('$p/'))) {
        return '/login?next=${Uri.encodeComponent(state.uri.toString())}';
      }
      // New privacy version: accept again before anything else (DPDP consent).
      const open = ['/policy-update', '/login', '/password', '/signup', '/new-password', '/otp', '/verify-number', '/welcome', '/update', '/help'];
      if (s.signedIn && (s.me?.consentRequired ?? false) && !open.contains(loc)) return '/policy-update';
      if (loc == '/gallery' && !kDebugMode) return '/home';
      return null;
    },
    routes: [
      GoRoute(path: '/', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/intro', builder: (_, _) => const IntroScreen()),
      GoRoute(path: '/welcome', builder: (_, _) => const WelcomeScreen()),
      GoRoute(path: '/update', builder: (_, _) => const ForceUpdateScreen()),
      GoRoute(path: '/policy-update', builder: (_, _) => const PolicyUpdateScreen()),
      GoRoute(path: '/login', builder: (_, s) => PhoneScreen(next: _safeNext(s.uri.queryParameters['next']))),
      GoRoute(path: '/otp', builder: (_, s) => OtpScreen(args: s.extra! as OtpArgs)),
      GoRoute(path: '/password', builder: (_, s) => PasswordScreen(args: s.extra! as PasswordArgs)),
      GoRoute(path: '/signup', builder: (_, s) => SignupScreen(args: s.extra! as PasswordArgs)),
      GoRoute(path: '/new-password', builder: (_, s) => NewPasswordScreen(args: s.extra! as NewPasswordArgs)),
      GoRoute(path: '/change-password', builder: (_, _) => const ChangePasswordScreen()),
      GoRoute(path: '/verify-number', builder: (_, s) => NumberCheckScreen(args: s.extra! as OtpArgs)),
      GoRoute(path: '/profile-setup', builder: (_, s) => ProfileSetupScreen(next: _safeNext(s.uri.queryParameters['next']))),
      GoRoute(path: '/edit-profile', builder: (_, _) => const ProfileSetupScreen(editing: true)),
      GoRoute(path: '/choose-city', builder: (_, s) => CityPickerScreen(pickOnly: s.uri.queryParameters['pick'] == '1', guest: s.uri.queryParameters['guest'] == '1')),
      GoRoute(path: '/coming-soon', builder: (_, s) => ComingSoonScreen(city: s.extra! as City)),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => AppShell(shell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const HomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/search', builder: (_, s) => SearchScreen(initialCategory: _uuidOrNull(s.uri.queryParameters['category'])))]),
          StatefulShellBranch(routes: [GoRoute(path: '/my-items', builder: (_, _) => const MyItemsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/saved', builder: (_, _) => const SavedScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen())]),
        ],
      ),
      GoRoute(path: '/item/:id', builder: (_, s) => ItemScreen(id: s.pathParameters['id']!)),
      GoRoute(path: '/i/:shortId', builder: (_, s) => _ShortLink(s.pathParameters['shortId']!)),
      // Shop links (https://www.<domain>/s/<shortId>): the shop id is its short id.
      GoRoute(path: '/s/:shortId', builder: (_, s) => ShopScreen(id: s.pathParameters['shortId']!)),
      GoRoute(path: '/add-item', builder: (_, _) => const EditItemScreen()),
      GoRoute(path: '/edit-item', builder: (_, s) => EditItemScreen(existing: s.extra as OwnListing?)),
      GoRoute(
        path: '/availability/:id',
        redirect: (_, s) => _uuid.hasMatch(s.pathParameters['id'] ?? '') ? null : '/my-items',
        builder: (_, s) => AvailabilityScreen(listingId: s.pathParameters['id']!, title: s.extra is String ? s.extra! as String : null),
      ),
      GoRoute(path: '/boost/:id', builder: (_, s) => BoostScreen(listingId: s.pathParameters['id']!)),
      GoRoute(path: '/share/:id', builder: (_, s) => ShareCardScreen(listingId: s.pathParameters['id']!)),
      GoRoute(path: '/plans', builder: (_, _) => const PlansScreen()),
      GoRoute(path: '/pay', builder: (_, s) => PayScreen(payment: s.extra! as Payment)),
      GoRoute(path: '/utr', builder: (_, s) => UtrScreen(payment: s.extra! as Payment)),
      GoRoute(path: '/payment/:id', builder: (_, s) => PaymentStatusScreen(id: s.pathParameters['id']!)),
      GoRoute(path: '/payments', builder: (_, _) => const MyPaymentsScreen()),
      GoRoute(path: '/notifications', builder: (_, _) => const NotificationsScreen()),
      GoRoute(path: '/delete-account', builder: (_, _) => const DeleteAccountScreen()),
      GoRoute(path: '/help', builder: (_, _) => const HelpScreen()),
      GoRoute(path: '/refer', builder: (_, _) => const ReferScreen()),
      GoRoute(path: '/request', builder: (_, s) => RequestItemScreen(text: s.uri.queryParameters['text'], categoryId: _uuidOrNull(s.uri.queryParameters['category']))),
      GoRoute(path: '/my-requests', builder: (_, _) => const MyRequestsScreen()),
      GoRoute(path: '/request-reply/:id', builder: (_, s) => RequestReplyScreen(id: s.pathParameters['id']!)),
      GoRoute(path: '/id-verify', builder: (_, _) => const IdVerifyScreen()),
      GoRoute(path: '/my-shop', builder: (_, _) => const MyShopScreen()),
      GoRoute(path: '/shop/:id', builder: (_, s) => ShopScreen(id: s.pathParameters['id']!)),
      GoRoute(path: '/chats', builder: (_, _) => const ChatsScreen()),
      GoRoute(path: '/rentals', builder: (_, _) => const MyRentalsScreen()),
      GoRoute(path: '/alerts', builder: (_, _) => const MyAlertsScreen()),
      GoRoute(path: '/payout', builder: (_, _) => const PayoutScreen()),
      GoRoute(path: '/earnings', builder: (_, _) => const EarningsScreen()),
      GoRoute(path: '/reviews/:id', redirect: (_, s) => _uuid.hasMatch(s.pathParameters['id'] ?? '') ? null : '/home', builder: (_, s) => ReviewsScreen(userId: s.pathParameters['id']!)),
      GoRoute(path: '/chat/:id', redirect: (_, s) => _uuid.hasMatch(s.pathParameters['id'] ?? '') ? null : '/chats', builder: (_, s) => ChatScreen(chatId: s.pathParameters['id']!)),
      GoRoute(path: '/gallery', builder: (_, _) => const GalleryScreen()),
    ],
  );
}

String? _uuidOrNull(String? v) => v != null && _uuid.hasMatch(v) ? v : null;

/// Only in-app paths, never another site (no open redirect).
String? _safeNext(String? v) => v != null && v.startsWith('/') && !v.startsWith('//') && v.length < 200 ? v : null;

/// Shared links carry the short id; the search API can resolve it from the
/// public page. Until the app has a lookup endpoint we open the web page's item
/// id by asking the API through the share card path.
class _ShortLink extends ConsumerWidget {
  const _ShortLink(this.shortId);
  final String shortId;
  @override
  Widget build(BuildContext context, WidgetRef ref) => FutureBuilder<Json>(
        future: ref.read(repoProvider).api.get('/listings/by-short/$shortId'),
        builder: (context, snap) {
          if (snap.hasData) {
            WidgetsBinding.instance.addPostFrameCallback((_) => context.go('/item/${snap.data!['id']}'));
          } else if (snap.hasError) {
            WidgetsBinding.instance.addPostFrameCallback((_) => context.go('/home'));
          }
          return const Scaffold(body: Center(child: CircularProgressIndicator()));
        },
      );
}

/// Shown for an unknown path: moves on to the home screen at once.
class _GoHome extends StatelessWidget {
  const _GoHome();
  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (context.mounted) context.go('/home');
    });
    return const Scaffold(body: Center(child: CircularProgressIndicator()));
  }
}
