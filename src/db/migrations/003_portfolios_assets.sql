-- Contributor portfolios and media (owner: Siddharth).

ALTER TABLE profiles
  ADD COLUMN bio text NOT NULL DEFAULT '',
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE portfolio_links (
  profile_id text NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  label text NOT NULL DEFAULT '',
  url text NOT NULL CHECK (url ~* '^https?://'),
  PRIMARY KEY (profile_id, position)
);

-- One row per uploaded image. The original and its WebP thumbnail share the row.
-- A row stays 'pending' until both objects are stored, so cleanup can find partial uploads.
CREATE TABLE assets (
  id text PRIMARY KEY,
  owner_id text NOT NULL REFERENCES "user"(id),
  context text NOT NULL CHECK (context IN ('profile', 'collaboration')),
  collaboration_id text REFERENCES collaborations(id),
  state text NOT NULL CHECK (state IN ('pending', 'ready')),
  original_key text NOT NULL UNIQUE,
  thumbnail_key text NOT NULL UNIQUE,
  media_type text,
  width integer CHECK (width > 0),
  height integer CHECK (height > 0),
  byte_size integer CHECK (byte_size > 0),
  -- Set when the owning record is saved. Delivery adds the submissions foreign key in its migration.
  profile_id text REFERENCES profiles(id) ON DELETE SET NULL,
  submission_id text,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((context = 'collaboration') = (collaboration_id IS NOT NULL)),
  CHECK (context = 'profile' OR profile_id IS NULL),
  CHECK (context = 'collaboration' OR submission_id IS NULL),
  CHECK (state = 'ready' OR (profile_id IS NULL AND submission_id IS NULL)),
  CHECK (state = 'pending' OR (media_type IS NOT NULL AND width IS NOT NULL AND height IS NOT NULL))
);

CREATE INDEX assets_profile ON assets(profile_id) WHERE profile_id IS NOT NULL;
CREATE INDEX assets_submission ON assets(submission_id) WHERE submission_id IS NOT NULL;
CREATE INDEX assets_pending ON assets(created_at) WHERE state = 'pending';
CREATE INDEX profiles_platforms ON profiles USING gin (platforms);
CREATE INDEX profiles_interests ON profiles USING gin (interests);
