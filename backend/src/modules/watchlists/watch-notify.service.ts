import axios from 'axios';
import type { WatchHit } from './watchlists.service';

/**
 * Outbound watch hit notify (webhook + optional email relay).
 * Email: POST to WATCH_NOTIFY_EMAIL_WEBHOOK with { to, subject, text, hit }.
 */
export async function dispatchWatchNotify(input: {
  hit: WatchHit;
  webhook?: string | null;
  email?: string | null;
  notifyEnabled?: boolean;
}): Promise<void> {
  if (input.notifyEnabled === false) return;
  const hit = input.hit;
  const globalWebhook = (process.env.WATCH_NOTIFY_WEBHOOK || '').trim();
  const emailRelay = (process.env.WATCH_NOTIFY_EMAIL_WEBHOOK || '').trim();
  const itemWebhook = String(input.webhook || '').trim();
  const email = String(input.email || '').trim();

  const payload = {
    type: 'watchlist:hit',
    hit,
    at: new Date().toISOString(),
  };

  const hooks = [itemWebhook, globalWebhook].filter(
    (u, i, arr) => u && /^https?:\/\//i.test(u) && arr.indexOf(u) === i
  );

  await Promise.allSettled([
    ...hooks.map(async (url) => {
      await axios.post(url, payload, {
        timeout: 8_000,
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'alantir-watch-notify/1' },
        validateStatus: () => true,
      });
    }),
    (async () => {
      if (!email || !emailRelay || !/^https?:\/\//i.test(emailRelay)) return;
      await axios.post(
        emailRelay,
        {
          to: email,
          subject: `[Alantir Watch] ${hit.targetName || hit.targetId || 'hit'}`,
          text: `${hit.summary || 'Watchlist hit'}\n\n${JSON.stringify(hit, null, 2)}`,
          hit,
        },
        {
          timeout: 8_000,
          headers: { 'Content-Type': 'application/json' },
          validateStatus: () => true,
        }
      );
    })(),
  ]);
}
