import type { ActivityType } from './db.ts';
import type { Deps } from '../deps.ts';

export const ACTIVITY_KEEP_DAYS = 180;

export interface ActivityData {
  listingId?: string | null;
  otherUserId?: string | null;
  chatId?: string | null;
  query?: string | null;
  categoryId?: string | null;
  cityId?: string | null;
  resultCount?: number | null;
  deviceId?: string | null;
}

// Search words as typed, minus anything that looks like a phone or ID number.
export const cleanQuery = (q: string | null | undefined) => {
  const t = q?.replace(/\s+/g, ' ').trim().replace(/\d{5,}/g, '#').slice(0, 80);
  return t ? t : null;
};

/**
 * Records one thing a person did, for the admin "Activity" tab.
 * Never awaited by the caller's response and never throws: activity must not
 * slow down or break the app.
 */
export function track(deps: Pick<Deps, 'db'>, userId: string | null | undefined, type: ActivityType, data: ActivityData = {}) {
  if (!userId) return;
  void deps.db.userActivity
    .create({
      data: {
        userId,
        type,
        listingId: data.listingId ?? null,
        otherUserId: data.otherUserId ?? null,
        chatId: data.chatId ?? null,
        query: cleanQuery(data.query),
        categoryId: data.categoryId ?? null,
        cityId: data.cityId ?? null,
        resultCount: data.resultCount ?? null,
        deviceId: data.deviceId?.slice(0, 80) ?? null,
      },
    })
    .catch(() => undefined);
}
