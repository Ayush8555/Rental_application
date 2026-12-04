import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../lib/api';

/** Tells the team when paid plans are hidden in the app (Settings → App switches). */
export function PaidPlansNotice({ what }: { what: string }) {
  const q = useQuery({ queryKey: ['settings'], queryFn: () => api<{ values: { features: { paidPlans: boolean } } }>('/admin/settings') });
  if (!q.data || q.data.values.features.paidPlans) return null;
  return (
    <div className="notice notice-warn" style={{ marginBottom: 16 }}>
      Paid plans are off in the app, so {what}. Only free and trial plans are shown. Turn this on in <Link to="/settings">Settings → App switches</Link> once Google Play Billing is added.
    </div>
  );
}
