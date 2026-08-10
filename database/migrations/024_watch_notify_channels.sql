-- Watchlist outbound notify channels (webhook / email).

ALTER TABLE watch_items
  ADD COLUMN IF NOT EXISTS notify_webhook TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS notify_email VARCHAR(200) NOT NULL DEFAULT '';

COMMENT ON COLUMN watch_items.notify_webhook IS 'Optional HTTPS webhook URL; POST JSON hit payload on fire.';
COMMENT ON COLUMN watch_items.notify_email IS 'Optional email; delivered via WATCH_NOTIFY_EMAIL_WEBHOOK if set.';
