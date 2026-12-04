import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api, qs } from '../lib/api';
import { ArrowRight } from '@phosphor-icons/react';
import { ago, count, dateTime, humanize, rupees } from '../lib/format';
import { PageHead } from '../components/Layout';
import { CountUp, ErrorNote, Select, SkeletonRows } from '../components/ui';

interface Dashboard {
  users: number;
  activeListers: number;
  liveItems: number;
  pendingPayments: number;
  pendingReview: number;
  openReports: number;
  openRentalIssues: number;
  revenueThisMonthPaise: number;
  revenueTrend: Array<{ day: string; paise: number }>;
  recent: Array<{ action: string; entity: string; createdAt: string }>;
}

export function useCities() {
  return useQuery({ queryKey: ['cities'], queryFn: () => api<{ items: Array<{ id: string; name: string; state: string; isOpen: boolean }> }>('/admin/cities') });
}

function last30(trend: Dashboard['revenueTrend']) {
  // The API skips days with no payments; fill them so the bars line up with dates.
  const byDay = new Map(trend.map((t) => [t.day, t.paise]));
  const out: Array<{ day: string; paise: number }> = [];
  const d = new Date();
  d.setDate(d.getDate() - 29);
  for (let i = 0; i < 30; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({ day: key, paise: byDay.get(key) ?? 0 });
    d.setDate(d.getDate() + 1);
  }
  return out;
}

const shortDay = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function tone(action: string) {
  if (/approve|activate|create|open|restore|grant/.test(action)) return 'ok';
  if (/reject|block|remove|void|delete|disable/.test(action)) return 'bad';
  if (/update|edit|change|warn/.test(action)) return 'warn';
  return '';
}

export function DashboardPage() {
  const [cityId, setCityId] = useState('');
  const cities = useCities();
  const q = useQuery({ queryKey: ['dashboard', cityId], queryFn: () => api<Dashboard>(`/admin/dashboard${qs({ cityId })}`), refetchInterval: 60_000 });
  const d = q.data;
  const days = d ? last30(d.revenueTrend) : [];
  const max = Math.max(1, ...days.map((t) => t.paise));
  const total = days.reduce((n, t) => n + t.paise, 0);
  const best = days.reduce((b, t) => (t.paise > b.paise ? t : b), { day: '', paise: 0 });
  const paidDays = days.filter((t) => t.paise > 0).length;

  const todo = d
    ? [
        { to: '/payments', n: d.pendingPayments, what: 'Payments to check', sub: 'Match the UTR with the bank statement' },
        { to: '/listings', n: d.pendingReview, what: 'Items to review', sub: 'New or edited listings waiting to go live' },
        { to: '/reports', n: d.openReports, what: 'Open reports', sub: 'Scam, wrong item or rude owner' },
        { to: '/rental-problems', n: d.openRentalIssues, what: 'Rental problems', sub: 'Damage, deposit or item not returned' },
      ]
    : [];

  return (
    <>
      <PageHead title="Dashboard" sub="Refreshes every minute.">
        <Select value={cityId} onChange={(e) => setCityId(e.target.value)} aria-label="City" style={{ width: 200 }}>
          <option value="">All cities</option>
          {cities.data?.items.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </PageHead>
      {q.isError && <ErrorNote error={q.error} onRetry={() => q.refetch()} />}
      {!d ? (
        <SkeletonRows rows={3} height={80} />
      ) : (
        <div className="stack-lg">
          <div className="cards">
            <div className="card stat">
              <div className="label">Revenue this month</div>
              <div className="value"><CountUp value={d.revenueThisMonthPaise} format={rupees} /></div>
              <div className="hint">Approved payments only</div>
            </div>
            <Link to="/users" className="card stat">
              <ArrowRight className="go" size={16} />
              <div className="label">Listers with a plan</div>
              <div className="value"><CountUp value={d.activeListers} format={count} /></div>
              <div className="hint">of {count(d.users)} active users</div>
            </Link>
            <Link to="/listings" className="card stat">
              <ArrowRight className="go" size={16} />
              <div className="label">Live items</div>
              <div className="value"><CountUp value={d.liveItems} format={count} /></div>
              <div className="hint">{d.activeListers ? `${(d.liveItems / d.activeListers).toFixed(1)} per lister` : 'No listers yet'}</div>
            </Link>
            <Link to="/users" className="card stat">
              <ArrowRight className="go" size={16} />
              <div className="label">Active users</div>
              <div className="value"><CountUp value={d.users} format={count} /></div>
              <div className="hint">Not blocked or deleted</div>
            </Link>
          </div>

          <div className="split">
            <div className="card card-tight">
              <div className="card-head">
                <h3>Approved payments, last 30 days</h3>
                <span className="muted">hover a bar for the day</span>
              </div>
              <div style={{ padding: 'var(--s4)' }}>
                <div className="ribbon" style={{ marginBottom: 'var(--s3)' }}>
                  <span>Total <strong>{rupees(total)}</strong></span>
                  <span>Best day <strong>{best.paise ? `${rupees(best.paise)} · ${shortDay(best.day)}` : '—'}</strong></span>
                  <span>Days with a sale <strong>{paidDays}/30</strong></span>
                </div>
                {!total && <p className="muted" style={{ margin: '40px 0 -100px', textAlign: 'center' }}>No approved payments in these 30 days yet. Approve one from Payments and it shows up here.</p>}
                <div className="bars" role="img" aria-label={`Revenue per day, total ${rupees(total)}`}>
                  {days.map((t) => (
                    <div key={t.day} className={t.paise && t.paise === best.paise ? 'top' : ''} data-tip={`${shortDay(t.day)} · ${rupees(t.paise)}`} style={{ height: `${(t.paise / max) * 100}%` }} />
                  ))}
                </div>
                <div className="axis"><span>{shortDay(days[0]?.day ?? '')}</span><span>{shortDay(days[14]?.day ?? '')}</span><span>Today</span></div>
              </div>
            </div>

            <div className="stack">
              <div className="card card-tight">
                <div className="card-head"><h3>Needs you</h3><span className="muted">oldest first inside each page</span></div>
                <div className="todo">
                  {todo.map((t) => (
                    <Link key={t.to} to={t.to}>
                      <span className={`n ${t.n ? '' : 'zero'}`}>{count(t.n)}</span>
                      <span className="what">{t.what}<small>{t.sub}</small></span>
                      <ArrowRight size={14} />
                    </Link>
                  ))}
                </div>
              </div>
              <div className="card card-tight">
                <div className="card-head"><h3>Recent admin activity</h3><Link to="/audit" className="small">Audit log</Link></div>
                {d.recent.length ? (
                  <ul className="feed">
                    {d.recent.map((r, i) => (
                      <li key={i} className={tone(r.action)}>
                        <span>{humanize(r.action.replace('.', ' '))}</span>
                        <time dateTime={r.createdAt} title={dateTime(r.createdAt)}>{ago(r.createdAt)}</time>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted" style={{ padding: 'var(--s4)' }}>Nothing yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
