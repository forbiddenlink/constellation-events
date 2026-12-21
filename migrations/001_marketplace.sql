-- Marketplace listings and the shared write rate limiter.
-- Requires the better-auth "user" table (created by better-auth on first sign-up/migrate).

CREATE TABLE IF NOT EXISTS marketplace_listing (
  id text PRIMARY KEY,
  title text NOT NULL,
  tag text NOT NULL,
  category text NOT NULL,
  condition text NOT NULL,
  price_usd integer NOT NULL CHECK (price_usd >= 0),
  city text NOT NULL,
  shipping boolean NOT NULL DEFAULT false,
  seller_rating real NOT NULL DEFAULT 4.7,
  status text NOT NULL CHECK (status IN ('approved', 'pending', 'hidden')),
  posted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz,
  description text,
  image_url text,
  seller_id text REFERENCES "user"(id) ON DELETE CASCADE,
  revision integer NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS marketplace_listing_status_posted_idx
  ON marketplace_listing (status, posted_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_listing_seller_idx
  ON marketplace_listing (seller_id);

CREATE TABLE IF NOT EXISTS rate_limit_bucket (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  count integer NOT NULL
);
