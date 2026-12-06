-- A fixed-pay campaign lists what each accepted contributor earns, part by part.
-- The currency is set exactly when the campaign has pay items.
ALTER TABLE campaigns
  ADD COLUMN pay_currency text CHECK (pay_currency ~ '^[A-Z]{3}$');

CREATE TABLE campaign_pay_items (
  campaign_id text NOT NULL REFERENCES campaigns(id),
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 5),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 80),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  PRIMARY KEY (campaign_id, position)
);

-- What the builder owes one accepted contributor. Acceptance reserves it in the
-- same transaction that takes the slot. It is due once the work is approved, and
-- paid once the builder records the payment made outside LaunchBridge.
CREATE TABLE payouts (
  id text PRIMARY KEY,
  collaboration_id text NOT NULL UNIQUE REFERENCES collaborations(id),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  lines jsonb NOT NULL CHECK (jsonb_typeof(lines) = 'array' AND jsonb_array_length(lines) > 0),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  fee_minor integer NOT NULL CHECK (fee_minor >= 0),
  reserved_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  paid_reference text CHECK (length(btrim(paid_reference)) BETWEEN 1 AND 120),
  CHECK (paid_reference IS NULL OR paid_at IS NOT NULL)
);
