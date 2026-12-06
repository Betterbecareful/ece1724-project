ALTER TABLE applications
  ADD COLUMN quote_amount_minor integer,
  ADD COLUMN quote_currency text,
  ADD CONSTRAINT applications_quote_check CHECK (
    (quote_amount_minor IS NULL AND quote_currency IS NULL)
    OR (quote_amount_minor IS NOT NULL AND quote_amount_minor >= 0
      AND quote_currency IS NOT NULL AND quote_currency ~ '^[A-Z]{3}$')
  );

CREATE INDEX campaigns_open_deadline ON campaigns(application_deadline, id)
  WHERE status = 'open';
CREATE INDEX applications_accepted_campaign ON applications(campaign_id)
  WHERE status = 'accepted';
