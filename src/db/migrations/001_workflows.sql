CREATE TABLE products (
  id text PRIMARY KEY,
  builder_id text NOT NULL REFERENCES "user"(id),
  name text NOT NULL,
  description text NOT NULL
);
CREATE TABLE campaigns (
  id text PRIMARY KEY,
  product_id text NOT NULL REFERENCES products(id),
  type text NOT NULL CHECK (type IN ('ugc','beta')),
  platform text NOT NULL,
  category text NOT NULL,
  brief text NOT NULL,
  application_deadline timestamptz NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0 AND (type <> 'ugc' OR capacity = 1)),
  status text NOT NULL CHECK (status IN ('draft','open','closed')),
  compensation_terms text
);
CREATE TABLE applications (
  id text PRIMARY KEY,
  campaign_id text NOT NULL REFERENCES campaigns(id),
  contributor_id text NOT NULL REFERENCES "user"(id),
  pitch text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','accepted','rejected')),
  UNIQUE (campaign_id, contributor_id)
);
CREATE TABLE profiles (
  id text PRIMARY KEY,
  contributor_id text UNIQUE NOT NULL REFERENCES "user"(id),
  display_name text NOT NULL,
  interests text[] NOT NULL DEFAULT '{}',
  platforms text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE collaborations (
  id text PRIMARY KEY,
  application_id text NOT NULL UNIQUE REFERENCES applications(id),
  agreed_terms jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('awaiting_submission','in_review','changes_requested','approved'))
);
CREATE INDEX applications_contributor ON applications(contributor_id);
CREATE INDEX products_builder ON products(builder_id);
CREATE INDEX campaigns_product ON campaigns(product_id);
