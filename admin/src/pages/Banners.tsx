import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ImageIcon, UploadSimple, X } from '@phosphor-icons/react';
import { api, ApiError, qs } from '../lib/api';
import { count, date } from '../lib/format';
import { PageHead } from '../components/Layout';
import { Button, Checkbox, ConfirmDialog, Dialog, Empty, ErrorNote, Field, Input, Pager, Pill, Select, SkeletonRows, Tabs, Textarea, useToast } from '../components/ui';
import { useCities } from './Dashboard';

type Kind = 'BANNER' | 'POSTER';
type LinkType = 'NONE' | 'URL' | 'CATEGORY' | 'LISTING';
type Status = 'LIVE' | 'SCHEDULED' | 'OFF' | 'ENDED';

interface Banner {
  id: string;
  kind: Kind;
  title: string;
  message: string | null;
  ctaLabel: string | null;
  imageKey: string;
  imageUrl: string | null;
  imageWidth: number;
  imageHeight: number;
  linkType: LinkType;
  linkValue: string | null;
  cityId: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  sortOrder: number;
  views: number;
  clicks: number;
  status: Status;
}

interface Uploaded {
  imageKey: string;
  url: string;
  width: number;
  height: number;
}

const PAGE_SIZE = 20;
const STATUS_LABEL: Record<Status, string> = { LIVE: 'Live', SCHEDULED: 'Scheduled', OFF: 'Off', ENDED: 'Ended' };
const STATUS_PILL: Record<Status, string> = { LIVE: 'live', SCHEDULED: 'scheduled', OFF: 'hidden', ENDED: 'expired' };

const ist = (d: string) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const ctr = (b: Banner) => (b.views ? `${((b.clicks / b.views) * 100).toFixed(1)}%` : '—');

function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => api<{ items: Array<{ id: string; name: string }> }>('/admin/categories') });
}

// Image picker: signed upload, then the server checks and re-encodes it.
function ImagePicker({ value, onChange, kind }: { value: Uploaded | null; onChange: (u: Uploaded) => void; kind: Kind }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const sign = await api<{ url: string; headers: Record<string, string>; token: string }>('/admin/banners/image-upload', { body: { contentType: file.type, sizeBytes: file.size } });
      const put = await fetch(sign.url, { method: 'PUT', headers: sign.headers, body: file });
      if (!put.ok) throw new Error('Upload failed. Try again.');
      onChange(await api<Uploaded>('/admin/banners/image-complete', { body: { token: sign.token } }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="field full">
      <label>Image</label>
      <div className="row">
        <Button variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
          <UploadSimple size={14} /> {value ? 'Replace image' : 'Upload image'}
        </Button>
        {value && <span className="muted">{value.width} × {value.height}</span>}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void pick(e.target.files?.[0])} />
      <span className="help">{kind === 'BANNER' ? 'Wide picture, 2:1 works best (e.g. 1200 × 600).' : 'Any shape; 4:5 or square looks best.'} PNG, JPG or WebP, up to 5 MB.</span>
      {error && <span className="error">{error}</span>}
    </div>
  );
}

// Rough phone preview so the admin sees what users will see.
function PhonePreview({ kind, title, message, cta, url }: { kind: Kind; title: string; message: string; cta: string; url: string | null }) {
  const img = url ? <img src={url} alt="" /> : <div className="bp-empty"><ImageIcon size={28} /></div>;
  return (
    <div className="bp-phone" aria-label="Preview in the app">
      <div className="bp-screen">
        <div className="bp-skel w60" />
        <div className="bp-skel search" />
        {kind === 'BANNER' ? (
          <div className="bp-banner">
            {img}
            <div className="bp-shade">
              <strong>{title || 'Your title'}</strong>
              {message && <span>{message}</span>}
              {cta && <em>{cta}</em>}
            </div>
          </div>
        ) : (
          <div className="bp-dim">
            <div className="bp-poster">
              <div className="bp-poster-img">
                {img}
                <span className="bp-x"><X size={10} weight="bold" /></span>
              </div>
              <div className="bp-poster-body">
                <strong>{title || 'Your title'}</strong>
                {message && <span>{message}</span>}
                <em>{cta || 'Not now'}</em>
              </div>
            </div>
          </div>
        )}
        <div className="bp-tiles">
          <i /><i /><i /><i />
        </div>
      </div>
      <span className="muted">{kind === 'BANNER' ? 'Home screen slider' : 'Pops up once on Home'}</span>
    </div>
  );
}

function BannerEditor({ banner, onClose }: { banner: Banner | null; onClose: () => void }) {
  const cities = useCities();
  const cats = useCategories();
  const qc = useQueryClient();
  const toast = useToast();
  const today = ist(new Date().toISOString());
  const [image, setImage] = useState<Uploaded | null>(banner?.imageUrl ? { imageKey: banner.imageKey, url: banner.imageUrl, width: banner.imageWidth, height: banner.imageHeight } : null);
  const [f, setF] = useState({
    kind: banner?.kind ?? ('BANNER' as Kind),
    title: banner?.title ?? '',
    message: banner?.message ?? '',
    ctaLabel: banner?.ctaLabel ?? '',
    linkType: banner?.linkType ?? ('NONE' as LinkType),
    linkValue: banner?.linkValue ?? '',
    cityId: banner?.cityId ?? '',
    startsAt: banner ? ist(banner.startsAt) : today,
    endsAt: banner ? ist(banner.endsAt) : '',
    sortOrder: String(banner?.sortOrder ?? 0),
    isActive: banner?.isActive ?? true,
  });
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    if (!image) return;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const body = {
        kind: f.kind,
        title: f.title.trim(),
        message: f.message.trim() || null,
        ctaLabel: f.ctaLabel.trim() || null,
        imageKey: image.imageKey,
        imageWidth: image.width,
        imageHeight: image.height,
        linkType: f.linkType,
        linkValue: f.linkType === 'NONE' ? null : f.linkValue.trim() || null,
        cityId: f.cityId || null,
        startsAt: new Date(`${f.startsAt}T00:00:00+05:30`).toISOString(),
        endsAt: new Date(`${f.endsAt}T23:59:59+05:30`).toISOString(),
        isActive: f.isActive,
        sortOrder: Number(f.sortOrder || 0),
      };
      await api(banner ? `/admin/banners/${banner.id}` : '/admin/banners', { method: banner ? 'PUT' : 'POST', body });
      toast(f.kind === 'POSTER' ? 'Poster saved' : 'Banner saved');
      void qc.invalidateQueries({ queryKey: ['banners'] });
      onClose();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.details?.fields ?? {});
      } else setError('Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={banner ? `Edit ${banner.kind === 'POSTER' ? 'poster' : 'banner'}` : 'New banner or poster'} onClose={onClose} wide>
      <div className="banner-editor">
        <div className="form-grid">
          <div className="field full">
            <label>Type</label>
            <div className="row">
              <button type="button" className="chip" aria-pressed={f.kind === 'BANNER'} onClick={() => set('kind', 'BANNER')}>Banner (slider)</button>
              <button type="button" className="chip" aria-pressed={f.kind === 'POSTER'} onClick={() => set('kind', 'POSTER')}>Poster (pop-up)</button>
            </div>
          </div>
          <ImagePicker value={image} onChange={setImage} kind={f.kind} />
          <Field label="Title" error={fields.title} className="full">{(id) => <Input id={id} value={f.title} maxLength={60} onChange={(e) => set('title', e.target.value)} placeholder="Weekend camera rentals" />}</Field>
          <Field label="Message" help={`${f.message.length}/140 · optional`} error={fields.message} className="full">
            {(id) => <Textarea id={id} rows={2} value={f.message} maxLength={140} onChange={(e) => set('message', e.target.value)} />}
          </Field>
          <Field label="Button text" help="Optional, e.g. See cameras" error={fields.ctaLabel}>{(id) => <Input id={id} value={f.ctaLabel} maxLength={20} onChange={(e) => set('ctaLabel', e.target.value)} />}</Field>
          <Field label="Opens">
            {(id) => (
              <Select id={id} value={f.linkType} onChange={(e) => setF((x) => ({ ...x, linkType: e.target.value as LinkType, linkValue: '' }))}>
                <option value="NONE">Nothing</option>
                <option value="CATEGORY">A category</option>
                <option value="LISTING">One item</option>
                <option value="URL">A web page</option>
              </Select>
            )}
          </Field>
          {f.linkType === 'CATEGORY' && (
            <Field label="Category" error={fields.linkValue} className="full">
              {(id) => (
                <Select id={id} value={f.linkValue} onChange={(e) => set('linkValue', e.target.value)}>
                  <option value="">Pick one</option>
                  {cats.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              )}
            </Field>
          )}
          {f.linkType === 'LISTING' && (
            <Field label="Item id" help="Copy it from Listings. The item must be live." error={fields.linkValue} className="full">
              {(id) => <Input id={id} value={f.linkValue} onChange={(e) => set('linkValue', e.target.value.trim())} spellCheck={false} />}
            </Field>
          )}
          {f.linkType === 'URL' && (
            <Field label="Link" help="Must start with https://" error={fields.linkValue} className="full">
              {(id) => <Input id={id} type="url" value={f.linkValue} onChange={(e) => set('linkValue', e.target.value)} placeholder="https://" spellCheck={false} />}
            </Field>
          )}
          <Field label="City">
            {(id) => (
              <Select id={id} value={f.cityId} onChange={(e) => set('cityId', e.target.value)}>
                <option value="">All cities</option>
                {cities.data?.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            )}
          </Field>
          <Field label="Order" help="Lower shows first">{(id) => <Input id={id} inputMode="numeric" value={f.sortOrder} onChange={(e) => set('sortOrder', e.target.value.replace(/\D/g, '').slice(0, 3))} />}</Field>
          <Field label="Starts">{(id) => <Input id={id} type="date" value={f.startsAt} onChange={(e) => set('startsAt', e.target.value)} />}</Field>
          <Field label="Ends" error={fields.endsAt}>{(id) => <Input id={id} type="date" value={f.endsAt} min={f.startsAt} onChange={(e) => set('endsAt', e.target.value)} />}</Field>
          <div className="full"><Checkbox label="Show it (turn off any time)" checked={f.isActive} onChange={(v) => set('isActive', v)} /></div>
        </div>
        <PhonePreview kind={f.kind} title={f.title} message={f.message} cta={f.ctaLabel} url={image?.url ?? null} />
      </div>
      {error && <div className="notice notice-error">{error}</div>}
      <div className="dialog-actions">
        <Button variant="text" onClick={onClose}>Cancel</Button>
        <Button loading={busy} disabled={!image || f.title.trim().length < 3 || !f.endsAt} onClick={save}>
          {banner ? 'Save changes' : f.kind === 'POSTER' ? 'Publish poster' : 'Publish banner'}
        </Button>
      </div>
    </Dialog>
  );
}

type Filter = 'all' | 'live' | 'scheduled' | 'off' | 'ended';

export function BannersPage() {
  const [status, setStatus] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Banner | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Banner | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  const cities = useCities();
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({
    queryKey: ['banners', status, page],
    queryFn: () => api<{ items: Banner[]; total: number }>(`/admin/banners${qs({ status, page, pageSize: PAGE_SIZE })}`),
  });
  const cityName = (id: string | null) => (id ? (cities.data?.items.find((c) => c.id === id)?.name ?? '—') : 'All cities');

  const toggle = async (b: Banner) => {
    setToggling(b.id);
    try {
      await api(`/admin/banners/${b.id}/active`, { body: { isActive: !b.isActive } });
      toast(b.isActive ? 'Turned off' : 'Turned on');
      void qc.invalidateQueries({ queryKey: ['banners'] });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change it', { error: true });
    } finally {
      setToggling(null);
    }
  };

  return (
    <>
      <PageHead title="Banners & posters" sub="Banners slide on the app's Home screen. A poster pops up once per person. Changes reach the app within a minute.">
        <Button onClick={() => setEditing('new')}>New banner</Button>
      </PageHead>
      <div className="stack">
        <Tabs
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          items={[
            { value: 'all', label: 'All' },
            { value: 'live', label: 'Live' },
            { value: 'scheduled', label: 'Scheduled' },
            { value: 'off', label: 'Off' },
            { value: 'ended', label: 'Ended' },
          ]}
        />
        {q.isError && <ErrorNote error={q.error} onRetry={() => q.refetch()} />}
        <div className="card card-tight">
          {q.isLoading ? (
            <div style={{ padding: 16 }}><SkeletonRows /></div>
          ) : !q.data?.items.length ? (
            <Empty title={status === 'all' ? 'No banners yet' : 'Nothing here'} action={status === 'all' ? <Button onClick={() => setEditing('new')}>Create the first one</Button> : undefined}>
              {status === 'all' ? 'Add a picture, a short line and where it should open.' : undefined}
            </Empty>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Banner</th><th>Type</th><th>City</th><th>Dates</th><th className="right">Views</th><th className="right">Taps</th><th className="right">CTR</th><th>Status</th><th /></tr>
                </thead>
                <tbody>
                  {q.data.items.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="row banner-cell">
                          {b.imageUrl ? <img src={b.imageUrl} alt="" className="banner-thumb" /> : <span className="banner-thumb thumb-empty"><ImageIcon size={16} /></span>}
                          <div>
                            <strong>{b.title}</strong>
                            {b.message && <div className="muted clamp1">{b.message}</div>}
                          </div>
                        </div>
                      </td>
                      <td>{b.kind === 'POSTER' ? 'Poster' : 'Banner'}</td>
                      <td className="nw">{cityName(b.cityId)}</td>
                      <td className="small nw">{date(b.startsAt)} – {date(b.endsAt)}</td>
                      <td className="right num">{count(b.views)}</td>
                      <td className="right num">{count(b.clicks)}</td>
                      <td className="right num">{ctr(b)}</td>
                      <td><Pill status={STATUS_PILL[b.status]} label={STATUS_LABEL[b.status]} /></td>
                      <td>
                        <div className="row nowrap">
                          <Button variant="text" size="sm" onClick={() => setEditing(b)}>Edit</Button>
                          {b.status !== 'ENDED' && (
                            <Button variant="text" size="sm" loading={toggling === b.id} onClick={() => void toggle(b)}>{b.isActive ? 'Turn off' : 'Turn on'}</Button>
                          )}
                          <Button variant="text" size="sm" onClick={() => setDeleting(b)}>Delete</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {q.data && <Pager page={page} pageSize={PAGE_SIZE} total={q.data.total} onPage={setPage} />}
        </div>
      </div>
      {editing && <BannerEditor banner={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title={`Delete "${deleting.title}"?`}
          body="It disappears from the app straight away and its picture is removed. Views and taps are lost. To pause it instead, turn it off."
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await api(`/admin/banners/${deleting.id}`, { method: 'DELETE' });
            toast('Deleted');
            void qc.invalidateQueries({ queryKey: ['banners'] });
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}
