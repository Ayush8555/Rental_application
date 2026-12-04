import { BRAND, LogoMark } from './Logo';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ChartBar, ShieldWarning, Gift, CurrencyInr, ClipboardText, Tag, Ticket, Package, Flag, Users, MapPin, SquaresFour, Megaphone, Image,
  ChartLineUp, Gear, IdentificationCard, UserGear, ListChecks, SignOut, Key, MagnifyingGlass, Moon, Sun, SidebarSimple, Keyboard,
} from '@phosphor-icons/react';
import { api } from '../lib/api';
import { SkeletonRows } from './ui';
import { useAuth } from '../lib/auth';

interface Counts {
  pendingPayments: number;
  pendingReview: number;
  openReports: number;
  openRentalIssues: number;
}

type Badge = keyof Counts;
interface NavEntry { to: string; label: string; Icon: typeof ChartBar; group: string; badge?: Badge; superOnly?: boolean; words?: string; key?: string }

// One list drives both the sidebar and the Ctrl+K jump menu.
const NAV: NavEntry[] = [
  { to: '/', label: 'Dashboard', Icon: ChartBar, group: '', words: 'home overview', key: 'd' },
  { to: '/payments', label: 'Payments', Icon: CurrencyInr, group: 'Money', badge: 'pendingPayments', words: 'utr upi approve', key: 'p' },
  { to: '/plan-requests', label: 'Free plan requests', Icon: ListChecks, group: 'Money', words: 'trial' },
  { to: '/plans', label: 'Plans', Icon: Tag, group: 'Money', words: 'price subscription' },
  { to: '/coupons', label: 'Coupons', Icon: Ticket, group: 'Money', words: 'discount code', key: 'c' },
  { to: '/listings', label: 'Listings', Icon: Package, group: 'Marketplace', badge: 'pendingReview', words: 'items review', key: 'l' },
  { to: '/reports', label: 'Reports', Icon: Flag, group: 'Marketplace', badge: 'openReports', words: 'complaints scam', key: 'r' },
  { to: '/rental-problems', label: 'Rental problems', Icon: ShieldWarning, group: 'Marketplace', badge: 'openRentalIssues', words: 'damage deposit not returned handover photos' },
  { to: '/users', label: 'Users', Icon: Users, group: 'Marketplace', words: 'listers seekers block', key: 'u' },
  { to: '/cities', label: 'Cities', Icon: MapPin, group: 'Marketplace', words: 'areas state' },
  { to: '/categories', label: 'Categories', Icon: SquaresFour, group: 'Marketplace' },
  { to: '/referrals', label: 'Invite listers', Icon: Gift, group: 'Grow', words: 'referral invite code', key: 'i' },
  { to: '/banners', label: 'Banners & posters', Icon: Image, group: 'Grow', words: 'ads poster banner promotion' },
  { to: '/push', label: 'Push messages', Icon: Megaphone, group: 'Grow', words: 'notification broadcast' },
  { to: '/insights', label: 'Insights', Icon: ChartLineUp, group: 'Grow', words: 'searches stats' },
  { to: '/settings', label: 'Settings', Icon: Gear, group: 'Settings', words: 'upi support', key: 's' },
  { to: '/id-verifications', label: 'ID checks', Icon: IdentificationCard, group: 'Settings', superOnly: true, words: 'verify kyc' },
  { to: '/admins', label: 'Staff', Icon: UserGear, group: 'Settings', superOnly: true, words: 'admins team' },
  { to: '/audit', label: 'Audit log', Icon: ClipboardText, group: 'Settings', superOnly: true, words: 'history' },
  { to: '/sessions', label: 'My sessions', Icon: Key, group: 'Settings', words: 'devices logout' },
];

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

// Theme is a per-browser preference only; storage can be blocked, so every
// access is guarded and the system setting is the fallback.
function startTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('rn-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readFlag(k: string) {
  try { return localStorage.getItem(k) === '1'; } catch { return false; }
}
function writeFlag(k: string, v: boolean) {
  try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* storage blocked */ }
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

function Shortcuts({ items, onClose }: { items: NavEntry[]; onClose: () => void }) {
  return (
    <div className="jump" onMouseDown={onClose}>
      <div className="jump-box keys" role="dialog" aria-label="Keyboard shortcuts" onMouseDown={(e) => e.stopPropagation()}>
        <div className="card-head"><h3>Keyboard shortcuts</h3><button className="btn btn-text btn-sm" onClick={onClose}>Close</button></div>
        <dl>
          <dt><kbd>{isMac ? '⌘' : 'Ctrl'}</kbd> <kbd>K</kbd></dt><dd>Go to any page</dd>
          <dt><kbd>[</kbd></dt><dd>Hide or show the side menu</dd>
          <dt><kbd>?</kbd></dt><dd>This list</dd>
          {items.filter((i) => i.key).map((i) => (
            <div key={i.to} style={{ display: 'contents' }}>
              <dt><kbd>g</kbd> then <kbd>{i.key}</kbd></dt><dd>{i.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function greeting(d: Date) {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function JumpMenu({ items, onClose }: { items: NavEntry[]; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return items;
    return items.filter((i) => `${i.label} ${i.group} ${i.words ?? ''}`.toLowerCase().includes(t));
  }, [q, items]);
  useEffect(() => input.current?.focus(), []);
  const go = (i: NavEntry | undefined) => {
    if (!i) return;
    void navigate(i.to);
    onClose();
  };
  return (
    <div className="jump" onMouseDown={onClose}>
      <div className="jump-box" role="dialog" aria-label="Go to page" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          value={q}
          maxLength={40}
          placeholder="Go to… (payments, coupons, users)"
          aria-label="Search pages"
          onChange={(e) => { setQ(e.target.value); setSel(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, list.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
            if (e.key === 'Enter') go(list[sel]);
            if (e.key === 'Escape') onClose();
          }}
        />
        <div className="jump-list" role="listbox">
          {list.length === 0 && <p className="muted" style={{ padding: '8px 12px' }}>No page called “{q}”.</p>}
          {list.map((i, n) => (
            <button key={i.to} role="option" aria-selected={n === sel} onMouseEnter={() => setSel(n)} onClick={() => go(i)}>
              <i.Icon size={16} />
              {i.label}
              <span className="where">{i.group || 'Home'}</span>
            </button>
          ))}
        </div>
        <div className="jump-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>
    </div>
  );
}

export function Layout() {
  const { admin, isSuper, refresh } = useAuth();
  const counts = useQuery({ queryKey: ['dashboard'], queryFn: () => api<Counts>('/admin/dashboard'), refetchInterval: 60_000 });
  const c = counts.data;
  const [jump, setJump] = useState(false);
  const [now] = useState(() => new Date());
  const [theme, setTheme] = useState(startTheme);
  const location = useLocation();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('rn-theme', theme); } catch { /* storage blocked */ }
  }, [theme]);
  const items = NAV.filter((i) => !i.superOnly || isSuper);
  const [narrow, setNarrow] = useState(() => readFlag('rn-side-narrow'));
  const [keys, setKeys] = useState(false);
  const navigate = useNavigate();
  useEffect(() => writeFlag('rn-side-narrow', narrow), [narrow]);

  useEffect(() => {
    let g = 0; // time "g" was pressed, for two-key jumps like g then p
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setJump((v) => !v);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === '?') return setKeys((v) => !v);
      if (e.key === '[') return setNarrow((v) => !v);
      if (e.key === 'Escape') return setKeys(false);
      if (e.key === 'g') { g = Date.now(); return; }
      if (Date.now() - g < 1200) {
        const hit = items.find((i) => i.key === e.key);
        g = 0;
        if (hit) void navigate(hit.to);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [items, navigate]);

  const logout = async () => {
    await api('/admin/auth/logout', { body: {} }).catch(() => undefined);
    await refresh();
  };

  const waiting = (c?.pendingPayments ?? 0) + (c?.pendingReview ?? 0) + (c?.openReports ?? 0) + (c?.openRentalIssues ?? 0);

  return (
    <div className={`shell ${narrow ? 'narrow' : ''}`}>
      <nav className="side" aria-label="Main">
        <div className="brand">
          <span className="mark"><LogoMark size={18} /></span>
          <span className="txt">{BRAND}</span>
          <small>admin</small>
        </div>
        {items.map((i, n) => {
          const head = i.group && i.group !== items[n - 1]?.group ? <div className="group">{i.group}</div> : null;
          const badge = i.badge ? c?.[i.badge] : undefined;
          return (
            <div key={i.to} style={{ display: 'contents' }}>
              {head}
              <NavLink to={i.to} end={i.to === '/'} title={narrow ? i.label : undefined}>
                <i.Icon size={17} />
                <span>{i.label}</span>
                {badge ? <span className="badge num">{badge > 99 ? '99+' : badge}</span> : null}
              </NavLink>
            </div>
          );
        })}
        <div className="foot stack">
          <span>
            {admin?.name}
            <br />
            {admin?.role === 'SUPER_ADMIN' ? 'Super admin' : 'Admin'}
          </span>
          <button className="btn btn-text btn-sm" style={{ color: 'var(--side-ink)', justifyContent: 'flex-start', padding: 0 }} onClick={logout}>
            <SignOut size={16} /> Sign out
          </button>
        </div>
      </nav>
      <main className="main">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setNarrow((v) => !v)} aria-label={narrow ? 'Show side menu' : 'Hide side menu'} title="Side menu ( [ )">
            <SidebarSimple size={16} />
          </button>
          <span className="hello">
            {greeting(now)}, <strong>{admin?.name?.split(' ')[0] ?? 'there'}</strong>.{' '}
            {c && (waiting ? <>{waiting} thing{waiting === 1 ? '' : 's'} waiting for you.</> : <>Nothing waiting right now.</>)}
          </span>
          <button className="jump-btn" onClick={() => setJump(true)} aria-label="Go to page">
            <MagnifyingGlass size={15} /> Go to page… <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
          </button>
          <button className="icon-btn" onClick={() => setKeys(true)} aria-label="Keyboard shortcuts" title="Shortcuts ( ? )">
            <Keyboard size={16} />
          </button>
          <button className="icon-btn" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'} title={theme === 'dark' ? 'Light theme' : 'Dark theme'}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
        <div className="page" key={location.pathname}>
          <Suspense fallback={<SkeletonRows rows={6} />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
      {jump && <JumpMenu items={items} onClose={() => setJump(false)} />}
      {keys && <Shortcuts items={items} onClose={() => setKeys(false)} />}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row">{children}</div>}
    </div>
  );
}
