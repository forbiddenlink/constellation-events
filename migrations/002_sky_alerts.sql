-- Opt-in sky alerts (aurora, ISS passes), one row per account.
-- Location is stored coarsened to two decimals (about 1 km) by the API.

CREATE TABLE IF NOT EXISTS sky_alert (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  aurora boolean NOT NULL DEFAULT false,
  iss boolean NOT NULL DEFAULT false,
  unsubscribe_token text NOT NULL UNIQUE,
  last_aurora_at timestamptz,
  last_iss_pass_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
