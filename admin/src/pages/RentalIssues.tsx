import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, qs } from '../lib/api';
import { ago, date, dateTime, rupees } from '../lib/format';
import { PageHead } from '../components/Layout';
import { Button, ConfirmDialog, Dialog, Empty, ErrorNote, Pager, Pill, SkeletonRows, Tabs, Thumbs, useToast } from '../components/ui';

type Kind = 'DAMAGE' | 'NOT_RETURNED' | 'NOT_AS_SHOWN' | 'DEPOSIT_NOT_RETURNED';
type Side = 'OWNER' | 'SEEKER';
type Tab = 'OPEN' | 'RESOLVED';

interface Row {
  id: string;
  kind: Kind;
  status: Tab;
  createdAt: string;
  handledAt: string | null;
  photoCount: number;
  raisedBy: { id: string; name: string | null; role: Side };
  rental: {
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    listing: { id: string; title: string };
    owner: { id: string; name: string | null };
    seeker: { id: string; name: string | null };
  };
}

interface Step { at: string | null; note: string | null; photos: string[] }
interface Detail {
  id: string;
  kind: Kind;
  status: Tab;
  note: string;
  adminNote: string | null;
  createdAt: string;
  handledAt: string | null;
  raisedBy: { id: string; name: string | null; role: Side };
  photos: string[];
  rental: Row['rental'] & {
    rentPaise: number;
    depositPaise: number;
    depositReturned: boolean | null;
    returnCondition: 'OK' | 'DAMAGE' | 'MISSING' | null;
    photosRemoved: boolean;
    handover: Step;
    seekerCheck: Step & { answer: 'OK' | 'PROBLEM' | null };
    return: Step;
    bookingRef: string;
    agreement: { version: string; agreedAt: string } | null;
    receiptNo: string | null;
    payments: Array<{ kind: 'RENT' | 'DEPOSIT'; amountPaise: number; status: 'CLAIMED' | 'RECEIVED' | 'NOT_RECEIVED'; method: 'UPI' | 'CASH'; utrLast4: string | null; claimedAt: string | null; receivedAt: string | null }>;
  };
  all: Array<{ id: string; kind: Kind; status: Tab; by: Side; note: string; createdAt: string }>;
}

// What happened to each payment, as the two people reported it.
function payText(status: 'CLAIMED' | 'RECEIVED' | 'NOT_RECEIVED', method: 'UPI' | 'CASH') {
  const how = method === 'CASH' ? 'in cash' : 'by UPI';
  if (status === 'RECEIVED') return `lister got it ${how}`;
  if (status === 'CLAIMED') return `renter says paid ${how}, lister has not confirmed`;
  return `renter says paid ${how}, lister says it did not arrive`;
}

// Written the way a support person would say it on a call.
const KIND: Record<Kind, string> = {
  DAMAGE: 'Came back damaged',
  NOT_RETURNED: 'Not returned',
  NOT_AS_SHOWN: 'Not as shown',
  DEPOSIT_NOT_RETURNED: 'Deposit not returned',
};
const SIDE: Record<Side, string> = { OWNER: 'Lister', SEEKER: 'Renter' };
const CONDITION = { OK: 'Fine', DAMAGE: 'Damaged', MISSING: 'Parts missing' } as const;

export function RentalIssuesPage() {
  const [tab, setTab] = useState<Tab>('OPEN');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['rental-issues', tab, page],
    queryFn: () => api<{ items: Row[]; total: number; open: number; pageSize: number }>(`/admin/rental-issues${qs({ status: tab, page })}`),
  });

  return (
    <>
      <PageHead title="Rental problems" sub="Raised by a lister or renter after a handover. Compare the photos from both sides, call them if needed, then write what was decided." />
      <Tabs
        value={tab}
        onChange={(t) => { setTab(t); setPage(1); }}
        items={[{ value: 'OPEN', label: 'Open', count: q.data?.open }, { value: 'RESOLVED', label: 'Closed' }]}
      />
      {q.isError && <ErrorNote error={q.error} onRetry={() => void q.refetch()} />}
      <div className="card card-tight">
        {q.isLoading ? (
          <div style={{ padding: 16 }}><SkeletonRows /></div>
        ) : !q.data?.items.length ? (
          <Empty title={tab === 'OPEN' ? 'No open problems' : 'Nothing closed yet'}>
            {tab === 'OPEN' && 'When someone reports damage, a missing item or a held deposit, it shows up here.'}
          </Empty>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Problem</th><th>Item</th><th>Lister → Renter</th><th>Rental dates</th><th>{tab === 'OPEN' ? 'Raised' : 'Closed'}</th><th /></tr>
            </thead>
            <tbody>
              {q.data.items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{KIND[r.kind]}</strong>
                    <div className="small muted">by {SIDE[r.raisedBy.role].toLowerCase()} {r.raisedBy.name ?? ''}{r.photoCount ? ` · ${r.photoCount} photo${r.photoCount > 1 ? 's' : ''}` : ''}</div>
                  </td>
                  <td>{r.rental.listing.title} <Pill status={r.rental.status} /></td>
                  <td className="small">
                    <Link to={`/users/${r.rental.owner.id}`}>{r.rental.owner.name ?? 'No name'}</Link>
                    {' → '}
                    <Link to={`/users/${r.rental.seeker.id}`}>{r.rental.seeker.name ?? 'No name'}</Link>
                  </td>
                  <td className="small num">{date(r.rental.startDate)} – {date(r.rental.endDate)}</td>
                  <td className="small">{tab === 'OPEN' ? ago(r.createdAt) : dateTime(r.handledAt)}</td>
                  <td style={{ textAlign: 'right' }}>
                    <Button size="sm" variant={tab === 'OPEN' ? 'secondary' : 'text'} onClick={() => setOpenId(r.id)}>{tab === 'OPEN' ? 'Look into it' : 'View'}</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {q.data && <Pager page={page} pageSize={q.data.pageSize} total={q.data.total} onPage={setPage} />}
      </div>
      {openId && <IssueDialog id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

function PhotoStep({ title, step, extra, empty }: { title: string; step: Step; extra?: ReactNode; empty: string }) {
  return (
    <section className="issue-step">
      <div className="row-between">
        <h3>{title}</h3>
        <span className="small muted">{step.at ? dateTime(step.at) : ''}</span>
      </div>
      {step.at ? (
        <>
          {extra}
          <Thumbs urls={step.photos} />
          {step.note && <p className="small pre">“{step.note}”</p>}
        </>
      ) : (
        <p className="small muted">{empty}</p>
      )}
    </section>
  );
}

function IssueDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [resolving, setResolving] = useState(false);
  // No caching: photo links last 10 minutes and every open is audited.
  const q = useQuery({ queryKey: ['rental-issue', id], queryFn: () => api<Detail>(`/admin/rental-issues/${id}`), gcTime: 0, staleTime: 0, refetchOnWindowFocus: false });
  const d = q.data;
  const r = d?.rental;

  return (
    <Dialog title={d ? KIND[d.kind] : 'Rental problem'} onClose={onClose} wide>
      {q.isLoading && <SkeletonRows rows={4} />}
      {q.isError && <ErrorNote error={q.error} />}
      {d && r && (
        <div className="stack">
          <dl className="kv">
            <dt>Item</dt><dd>{r.listing.title}</dd>
            <dt>Lister</dt><dd><Link to={`/users/${r.owner.id}`}>{r.owner.name ?? 'No name'}</Link></dd>
            <dt>Renter</dt><dd><Link to={`/users/${r.seeker.id}`}>{r.seeker.name ?? 'No name'}</Link></dd>
            <dt>Dates</dt><dd className="num">{date(r.startDate)} – {date(r.endDate)} · <Pill status={r.status} /></dd>
            <dt>Rent · deposit</dt>
            <dd className="num">
              {rupees(r.rentPaise)} · {r.depositPaise ? rupees(r.depositPaise) : 'no deposit'}
              {r.depositReturned !== null && r.depositPaise > 0 && <span className="muted"> ({r.depositReturned ? 'lister says returned' : 'lister kept it'})</span>}
            </dd>
            <dt>Booking</dt>
            <dd className="num">
              {r.bookingRef}
              {r.agreement ? <span className="muted"> · agreement {r.agreement.version} accepted {dateTime(r.agreement.agreedAt)}</span> : <span className="muted"> · no agreement</span>}
              {r.receiptNo && <span className="muted"> · receipt {r.receiptNo}</span>}
            </dd>
            <dt>Money</dt>
            <dd>
              {r.payments.length === 0 && <span className="muted">Nothing marked yet. Money goes between them directly.</span>}
              {r.payments.map((p) => (
                <div key={p.kind} className="small">
                  <strong>{p.kind === 'RENT' ? 'Rent' : 'Deposit'} {rupees(p.amountPaise)}</strong>
                  {' · '}{payText(p.status, p.method)}
                  {p.utrLast4 && <span className="muted"> · UPI ref ••{p.utrLast4}</span>}
                  <span className="muted"> · {dateTime(p.receivedAt ?? p.claimedAt)}</span>
                </div>
              ))}
            </dd>
          </dl>

          <section className="issue-raised">
            <div className="row-between">
              <strong>{SIDE[d.raisedBy.role]} {d.raisedBy.name ?? ''} says</strong>
              <span className="small muted">{dateTime(d.createdAt)}</span>
            </div>
            <p className="pre">{d.note}</p>
            {d.photos.length > 0 && <Thumbs urls={d.photos} />}
            {d.adminNote && (
              <p className="small"><strong>Decided:</strong> {d.adminNote} <span className="muted">· {dateTime(d.handledAt)}</span></p>
            )}
          </section>

          {r.photosRemoved ? (
            <p className="small muted">Handover and return photos were removed 90 days after this rental closed.</p>
          ) : (
            <div className="issue-steps">
              <PhotoStep title="1. Handover (by lister)" step={r.handover} empty="Not handed over yet." />
              <PhotoStep
                title="2. Renter's check"
                step={r.seekerCheck}
                empty="Renter did not answer within 48 hours."
                extra={<p className="small">{r.seekerCheck.answer === 'OK' ? 'Said everything was fine.' : 'Said something was wrong.'}</p>}
              />
              <PhotoStep
                title="3. Return (by lister)"
                step={r.return}
                empty="Not returned yet."
                extra={r.returnCondition && <p className="small">Condition: <strong>{CONDITION[r.returnCondition]}</strong></p>}
              />
            </div>
          )}

          {d.all.length > 1 && (
            <section>
              <h3>Other problems on this rental</h3>
              <ul className="plain small">
                {d.all.filter((x) => x.id !== d.id).map((x) => (
                  <li key={x.id}>{KIND[x.kind]} · by {SIDE[x.by].toLowerCase()} · {dateTime(x.createdAt)} <Pill status={x.status} /></li>
                ))}
              </ul>
            </section>
          )}

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="text" onClick={onClose}>Close</Button>
            {d.status === 'OPEN' && <Button onClick={() => setResolving(true)}>Mark as sorted</Button>}
          </div>
        </div>
      )}
      {resolving && d && (
        <ConfirmDialog
          title="Mark as sorted"
          body={<p>Both people get a notification with your note. Write what was agreed, for example who pays how much.</p>}
          reasonLabel="What was decided"
          confirmLabel="Close problem"
          onClose={() => setResolving(false)}
          onConfirm={async (note) => {
            await api(`/admin/rental-issues/${d.id}/resolve`, { body: { note } });
            toast('Closed. Both people were told.');
            void qc.invalidateQueries({ queryKey: ['rental-issues'] });
            void qc.invalidateQueries({ queryKey: ['dashboard'] });
            onClose();
          }}
        />
      )}
    </Dialog>
  );
}
