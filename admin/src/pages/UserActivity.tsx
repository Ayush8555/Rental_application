import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  SignIn, SignOut, MagnifyingGlass, Eye, Heart, ChatCircle, CalendarCheck, WhatsappLogo, PlusCircle, PencilSimple, Flag, CrownSimple, Lightning, Megaphone,
  LockSimple, Warning,
} from '@phosphor-icons/react';
import { api, qs } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ago, dateTime } from '../lib/format';
import { Button, ConfirmDialog, Dialog, Empty, ErrorNote, Pager, Pill, Select, SkeletonRows } from '../components/ui';

type ActType =
  | 'LOGIN' | 'LOGOUT' | 'SEARCH' | 'VIEW_ITEM' | 'SAVE_ITEM' | 'CHAT_START' | 'BOOKING_REQUEST' | 'WHATSAPP_TAP'
  | 'LISTING_CREATE' | 'LISTING_EDIT' | 'REPORT' | 'PLAN_BUY' | 'BOOST_BUY' | 'ITEM_REQUEST';

interface Act {
  id: string;
  type: ActType;
  at: string;
  listing: { id: string; title: string; status: string } | null;
  other: { id: string; name: string } | null;
  query: string | null;
  category: string | null;
  resultCount: number | null;
  device: string | null;
}

const ICON: Record<ActType, typeof SignIn> = {
  LOGIN: SignIn, LOGOUT: SignOut, SEARCH: MagnifyingGlass, VIEW_ITEM: Eye, SAVE_ITEM: Heart, CHAT_START: ChatCircle,
  BOOKING_REQUEST: CalendarCheck, WHATSAPP_TAP: WhatsappLogo, LISTING_CREATE: PlusCircle, LISTING_EDIT: PencilSimple,
  REPORT: Flag, PLAN_BUY: CrownSimple, BOOST_BUY: Lightning, ITEM_REQUEST: Megaphone,
};

const FILTERS: Array<[ActType | '', string]> = [
  ['', 'Everything'], ['LOGIN', 'Logins'], ['SEARCH', 'Searches'], ['VIEW_ITEM', 'Items viewed'], ['SAVE_ITEM', 'Saved'],
  ['CHAT_START', 'Chats started'], ['BOOKING_REQUEST', 'Booking requests'], ['WHATSAPP_TAP', 'WhatsApp taps'],
  ['LISTING_CREATE', 'Items posted'], ['LISTING_EDIT', 'Items edited'], ['REPORT', 'Reports'], ['PLAN_BUY', 'Plans'], ['BOOST_BUY', 'Boosts'], ['ITEM_REQUEST', 'Requests'],
];

const Item = ({ l }: { l: Act['listing'] }) => (l ? <strong>“{l.title}”</strong> : <span className="muted">a removed item</span>);
const Person = ({ p }: { p: Act['other'] }) => (p ? <Link to={`/users/${p.id}`}>{p.name}</Link> : <span className="muted">someone</span>);

function describe(a: Act): ReactNode {
  switch (a.type) {
    case 'LOGIN': return <>Signed in{a.device && <span className="muted"> · phone {a.device}</span>}</>;
    case 'LOGOUT': return <>Signed out{a.device && <span className="muted"> · phone {a.device}</span>}</>;
    case 'SEARCH': return <>Searched {a.query ? <strong>“{a.query}”</strong> : null}{a.category && <> in {a.category}</>}<span className="muted"> · {a.resultCount ?? 0} {a.resultCount === 1 ? 'result' : 'results'}</span></>;
    case 'VIEW_ITEM': return <>Opened <Item l={a.listing} /> by <Person p={a.other} /></>;
    case 'SAVE_ITEM': return <>Saved <Item l={a.listing} /></>;
    case 'CHAT_START': return <>Started a chat with <Person p={a.other} /> about <Item l={a.listing} /></>;
    case 'BOOKING_REQUEST': return <>Asked <Person p={a.other} /> to book <Item l={a.listing} /></>;
    case 'WHATSAPP_TAP': return <>Tapped WhatsApp for <Item l={a.listing} /></>;
    case 'LISTING_CREATE': return <>Posted <Item l={a.listing} /></>;
    case 'LISTING_EDIT': return <>Edited <Item l={a.listing} /></>;
    case 'REPORT': return <>Reported {a.listing ? <Item l={a.listing} /> : <Person p={a.other} />}</>;
    case 'PLAN_BUY': return <>Chose a plan</>;
    case 'BOOST_BUY': return <>Boosted <Item l={a.listing} /></>;
    case 'ITEM_REQUEST': return <>Asked for {a.query ? <strong>“{a.query}”</strong> : 'an item'}{a.category && <> in {a.category}</>}</>;
  }
}

const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export function ActivityTab({ userId }: { userId: string }) {
  const [type, setType] = useState<ActType | ''>('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['user-activity', userId, type, page],
    queryFn: () => api<{ items: Act[]; total: number; pageSize: number; keepDays: number }>(`/admin/users/${userId}/activity${qs({ type: type || undefined, page, pageSize: 50 })}`),
  });
  // Day headings: shown on the first row of each day.
  const rows = (q.data?.items ?? []).map((a, i, all) => ({ a, day: dayLabel(a.at), first: i === 0 || dayLabel(all[i - 1]!.at) !== dayLabel(a.at) }));
  return (
    <div className="card card-tight">
      <div className="row-between act-head">
        <span className="muted">{q.data ? `${q.data.total} things · kept for ${q.data.keepDays} days` : ' '}</span>
        <Select aria-label="Show" value={type} onChange={(e) => { setType(e.target.value as ActType | ''); setPage(1); }} style={{ width: 190 }}>
          {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>
      {q.isError && <ErrorNote error={q.error} onRetry={() => q.refetch()} />}
      {q.isLoading ? (
        <div style={{ padding: 16 }}><SkeletonRows /></div>
      ) : !q.data?.items.length ? (
        <Empty title="Nothing yet">{type ? 'Try “Everything”.' : 'Logins, searches, items opened and chats show up here.'}</Empty>
      ) : (
        <ol className="timeline">
          {rows.map(({ a, day, first }) => {
            const head = first ? <li className="tl-day" key={`d-${a.id}`}>{day}</li> : null;
            const I = ICON[a.type];
            return [
              head,
              <li key={a.id} className={`tl-row tl-${a.type.toLowerCase()}`}>
                <span className="tl-ico"><I size={15} weight="duotone" /></span>
                <span className="tl-text">{describe(a)}</span>
                <time dateTime={a.at}>{timeLabel(a.at)}</time>
              </li>,
            ];
          })}
        </ol>
      )}
      {q.data && <Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
    </div>
  );
}

interface Interests {
  lastLoginAt: string | null;
  last30: { logins: number; searches: number; views: number; chats: number; bookings: number };
  topSearches: Array<{ query: string; count: number; lastAt: string | null }>;
  topCategories: Array<{ name: string; count: number }>;
  items: Array<{ listing: { id: string; title: string; status: string }; owner: { id: string; name: string } | null; views: number; saved: boolean; chatted: boolean; booked: boolean; whatsapp: boolean; lastAt: string }>;
}

export function InterestsTab({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ['user-interests', userId], queryFn: () => api<Interests>(`/admin/users/${userId}/interests`) });
  if (q.isError) return <ErrorNote error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  if (!d) return <SkeletonRows rows={3} height={80} />;
  const stat = (label: string, v: number) => (
    <div className="card stat" key={label}><div className="label">{label}</div><div className="value">{v}</div></div>
  );
  return (
    <div className="stack-lg">
      <div className="stats-5">
        {stat('Logins', d.last30.logins)}
        {stat('Searches', d.last30.searches)}
        {stat('Items opened', d.last30.views)}
        {stat('Chats started', d.last30.chats)}
        {stat('Booking requests', d.last30.bookings)}
      </div>
      <p className="muted small">Last 30 days. Last sign-in {d.lastLoginAt ? `${ago(d.lastLoginAt)} (${dateTime(d.lastLoginAt)})` : 'not recorded yet'}.</p>
      <div className="card card-tight">
        <h3 className="card-title">Items they want</h3>
        {d.items.length ? (
          <table className="table">
            <thead><tr><th>Item</th><th>Owner</th><th>What they did</th><th className="right">Opened</th><th>Last</th></tr></thead>
            <tbody>
              {d.items.map((r) => (
                <tr key={r.listing.id}>
                  <td><strong>{r.listing.title}</strong> {r.listing.status !== 'LIVE' && <Pill status={r.listing.status} />}</td>
                  <td>{r.owner ? <Link to={`/users/${r.owner.id}`}>{r.owner.name}</Link> : '—'}</td>
                  <td>
                    <div className="row signals">
                      {r.booked && <span className="tag strong">Asked to book</span>}
                      {r.chatted && <span className="tag">Chatted</span>}
                      {r.whatsapp && <span className="tag">WhatsApp</span>}
                      {r.saved && <span className="tag">Saved</span>}
                      {!r.booked && !r.chatted && !r.whatsapp && !r.saved && <span className="muted small">Only looked</span>}
                    </div>
                  </td>
                  <td className="right num">{r.views}</td>
                  <td className="small nw">{ago(r.lastAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty title="No items yet" />}
      </div>
      <div className="two-col">
        <div className="card stack">
          <h3>What they search for</h3>
          {d.topSearches.length ? (
            <ol className="ranked">
              {d.topSearches.map((s) => <li key={s.query}><span>“{s.query}”</span><span className="muted num">{s.count}×</span></li>)}
            </ol>
          ) : <p className="muted">No searches with words yet.</p>}
        </div>
        <div className="card stack">
          <h3>Categories</h3>
          {d.topCategories.length ? (
            <ol className="ranked">
              {d.topCategories.map((c) => <li key={c.name}><span>{c.name}</span><span className="muted num">{c.count}</span></li>)}
            </ol>
          ) : <p className="muted">Nothing yet.</p>}
        </div>
      </div>
    </div>
  );
}

interface ChatRow {
  id: string;
  role: 'SEEKER' | 'OWNER';
  other: { id: string; name: string };
  listing: { id: string; title: string; status: string };
  messages: number;
  startedAt: string;
  lastMessageAt: string | null;
  reported: boolean;
}

interface ChatRead {
  listing: { id: string; title: string };
  seeker: { id: string; name: string | null };
  owner: { id: string; name: string | null };
  total: number;
  page: number;
  pageSize: number;
  items: Array<{ id: string; from: 'SEEKER' | 'OWNER'; text: string; warn: boolean; at: string }>;
}

export function ChatsTab({ userId }: { userId: string }) {
  const { isSuper } = useAuth();
  const [page, setPage] = useState(1);
  const [asking, setAsking] = useState<ChatRow | null>(null);
  const [open, setOpen] = useState<{ row: ChatRow; why: string; data: ChatRead } | null>(null);
  const q = useQuery({
    queryKey: ['user-chats', userId, page],
    queryFn: () => api<{ items: ChatRow[]; total: number; pageSize: number }>(`/admin/users/${userId}/chats${qs({ page, pageSize: 25 })}`),
  });
  const read = async (row: ChatRow, why: string, p = 1) => {
    const data = await api<ChatRead>(`/admin/chats/${row.id}/read`, { body: { why, page: p } });
    setOpen({ row, why, data });
  };
  return (
    <>
      <div className="notice notice-info row lock-note">
        <LockSimple size={16} weight="bold" />
        <span>Chats are private. You see who talked about which item. Messages can be opened only when one person reported the other, by a Super admin, with a reason that goes in the audit log.</span>
      </div>
      <div className="card card-tight">
        {q.isError && <ErrorNote error={q.error} onRetry={() => q.refetch()} />}
        {q.isLoading ? (
          <div style={{ padding: 16 }}><SkeletonRows /></div>
        ) : !q.data?.items.length ? (
          <Empty title="No chats yet" />
        ) : (
          <table className="table">
            <thead><tr><th>With</th><th>About</th><th>As</th><th className="right">Messages</th><th>Started</th><th>Last message</th><th /></tr></thead>
            <tbody>
              {q.data.items.map((c) => (
                <tr key={c.id}>
                  <td className="nw"><Link to={`/users/${c.other.id}`}>{c.other.name}</Link></td>
                  <td><strong>{c.listing.title}</strong> {c.listing.status !== 'LIVE' && <Pill status={c.listing.status} />}</td>
                  <td>{c.role === 'SEEKER' ? 'Renting' : 'Owner'}</td>
                  <td className="right num">{c.messages}</td>
                  <td className="small nw">{dateTime(c.startedAt)}</td>
                  <td className="small nw">{c.lastMessageAt ? ago(c.lastMessageAt) : '—'}</td>
                  <td className="nw">
                    {c.reported ? (
                      isSuper ? (
                        <Button size="sm" variant="secondary" onClick={() => setAsking(c)}><Warning size={14} /> Reported · open</Button>
                      ) : <span className="tag warn" title="Only a Super admin can open it">Reported</span>
                    ) : <span className="muted small">Private</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {q.data && <Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
      </div>
      {asking && (
        <ConfirmDialog
          title="Open a reported chat"
          body={<p>You will see the messages between these two people. Your name, the time and your reason are saved in the audit log.</p>}
          reasonLabel="Why are you opening it?"
          reasons={['Checking a scam report', 'Advance payment complaint', 'Abuse complaint']}
          confirmLabel="Open chat"
          onClose={() => setAsking(null)}
          onConfirm={async (why) => read(asking, why)}
        />
      )}
      {open && (
        <Dialog title={`Chat about “${open.data.listing.title}”`} onClose={() => setOpen(null)} wide>
          <p className="muted small">
            {open.data.seeker.name ?? 'Seeker'} (renting) and {open.data.owner.name ?? 'Owner'} (owner) · {open.data.total} messages · opened for: {open.why}
          </p>
          <div className="chat-read">
            {open.data.items.map((m) => (
              <div key={m.id} className={`bubble ${m.from === 'OWNER' ? 'owner' : 'seeker'}`}>
                <span className="who-line">{m.from === 'OWNER' ? (open.data.owner.name ?? 'Owner') : (open.data.seeker.name ?? 'Seeker')} · {dateTime(m.at)}</span>
                <span className="pre">{m.text}</span>
                {m.warn && <span className="tag warn">Scam words</span>}
              </div>
            ))}
          </div>
          <Pager page={open.data.page} pageSize={open.data.pageSize} total={open.data.total} onPage={(p) => void read(open.row, open.why, p)} />
          <div className="dialog-actions"><Button variant="text" onClick={() => setOpen(null)}>Close</Button></div>
        </Dialog>
      )}
    </>
  );
}
