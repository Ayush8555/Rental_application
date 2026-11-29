import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '../lib/api';
import { date } from '../lib/format';
import { PageHead } from '../components/Layout';
import { Button, ConfirmDialog, Empty, ErrorNote, Input, Pager, Pill, SkeletonRows, Tabs, useToast } from '../components/ui';

type Status = '' | 'PENDING' | 'REWARDED' | 'CAPPED' | 'VOID';
interface Person { id: string; name: string | null; phoneMasked: string; code: string; isLister: boolean }
interface Row { id: string; status: Exclude<Status, ''>; rewardDays: number; createdAt: string; rewardedAt: string | null; referrer: Person; referee: Person }
interface Data {
  total: number;
  stats: { pending: number; rewarded: number; capped: number; void: number; daysGiven: number };
  top: Array<{ id: string; name: string | null; code: string; rewarded: number }>;
  items: Row[];
}

const label: Record<Row['status'], string> = { PENDING: 'Waiting for first plan', REWARDED: 'Days given', CAPPED: 'Monthly limit hit', VOID: 'Cancelled' };
const pill: Record<Row['status'], string> = { PENDING: 'pending', REWARDED: 'live', CAPPED: 'hidden', VOID: 'rejected' };

function Who({ p }: { p: Person }) {
  return (
    <div>
      <Link to={`/users/${p.id}`}>{p.name || 'No name yet'}</Link>
      <div className="small muted">{p.phoneMasked}{p.isLister ? ' · lister' : ''}</div>
    </div>
  );
}

export function ReferralsPage() {
  const [status, setStatus] = useState<Status>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [voiding, setVoiding] = useState<Row | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['referrals', status, search, page],
    queryFn: () => api<Data>(`/admin/referrals${qs({ status: status || undefined, q: search || undefined, page })}`),
  });
  const s = q.data?.stats;
  return (
    <>
      <PageHead title="Invite listers" sub="Who invited whom. Free days go to the inviter when the friend's first paid plan is approved. How many days, and how many rewards a month, is in Settings." />
      {q.isError && <ErrorNote error={q.error} onRetry={() => void q.refetch()} />}
      <div className="stack-lg">
        <div className="cards">
          <div className="card stat"><div className="label">Waiting for first plan</div><div className="value">{s?.pending ?? '–'}</div></div>
          <div className="card stat"><div className="label">Rewarded</div><div className="value">{s?.rewarded ?? '–'}</div></div>
          <div className="card stat"><div className="label">Free days given</div><div className="value">{s?.daysGiven ?? '–'}</div></div>
          <div className="card stat"><div className="label">Over limit / cancelled</div><div className="value">{s ? s.capped + s.void : '–'}</div></div>
        </div>

        {!!q.data?.top.length && (
          <div className="card">
            <h3 style={{ marginTop: 0 }}>Top inviters</h3>
            <table className="table">
              <thead><tr><th>Name</th><th>Code</th><th className="right">Friends who paid</th></tr></thead>
              <tbody>
                {q.data.top.map((t) => (
                  <tr key={t.id}><td><Link to={`/users/${t.id}`}>{t.name || 'No name yet'}</Link></td><td className="utr">{t.code}</td><td className="right num">{t.rewarded}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="row">
          <Tabs<Status>
            value={status}
            onChange={(v) => { setStatus(v); setPage(1); }}
            items={[
              { value: '', label: 'All' },
              { value: 'PENDING', label: 'Waiting', count: s?.pending },
              { value: 'REWARDED', label: 'Rewarded', count: s?.rewarded },
              { value: 'CAPPED', label: 'Over limit', count: s?.capped },
              { value: 'VOID', label: 'Cancelled', count: s?.void },
            ]}
          />
          <Input placeholder="Name or invite code" value={search} maxLength={60} onChange={(e) => { setSearch(e.target.value); setPage(1); }} style={{ maxWidth: 260 }} />
        </div>

        <div className="card card-tight">
          {q.isLoading ? (
            <div style={{ padding: 16 }}><SkeletonRows /></div>
          ) : !q.data?.items.length ? (
            <Empty title="No invites here yet">When someone signs up with a friend's code it shows up in this list.</Empty>
          ) : (
            <table className="table">
              <thead><tr><th>Invited by</th><th>Code</th><th>Friend</th><th>Joined</th><th className="right">Days</th><th>Status</th><th /></tr></thead>
              <tbody>
                {q.data.items.map((r) => (
                  <tr key={r.id}>
                    <td><Who p={r.referrer} /></td>
                    <td className="utr">{r.referrer.code}</td>
                    <td><Who p={r.referee} /></td>
                    <td className="small">{date(r.createdAt)}</td>
                    <td className="right num">{r.rewardDays}</td>
                    <td><Pill status={pill[r.status]} label={r.status === 'REWARDED' && r.rewardedAt ? `Given ${date(r.rewardedAt)}` : label[r.status]} /></td>
                    <td>{r.status === 'PENDING' && <Button variant="text" size="sm" onClick={() => setVoiding(r)}>Cancel</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {q.data && <Pager page={page} pageSize={25} total={q.data.total} onPage={setPage} />}
        </div>
      </div>
      {voiding && (
        <ConfirmDialog
          title="Cancel this invite?"
          body={<>{voiding.referrer.name || 'The inviter'} won't get free days when {voiding.referee.name || 'this friend'} buys a plan. Use this for fake or duplicate accounts.</>}
          confirmLabel="Cancel invite"
          danger
          reasonLabel="Why"
          reasons={['Same person, second account', 'Same device as inviter', 'Fake account']}
          onConfirm={async (reason) => {
            await api(`/admin/referrals/${voiding.id}/void`, { method: 'POST', body: { reason } });
            toast('Invite cancelled');
            void qc.invalidateQueries({ queryKey: ['referrals'] });
          }}
          onClose={() => setVoiding(null)}
        />
      )}
    </>
  );
}
