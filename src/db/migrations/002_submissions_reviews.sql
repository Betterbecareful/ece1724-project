-- Versioned deliverables for a collaboration. Exactly one of content_url (UGC)
-- or report (beta testing) is stored, matching the collaboration's agreed type.
CREATE TABLE submissions (
  id text PRIMARY KEY,
  collaboration_id text NOT NULL REFERENCES collaborations(id),
  version integer NOT NULL CHECK (version > 0),
  submitted_by text NOT NULL REFERENCES "user"(id),
  content_url text CHECK (content_url ~ '^https?://'),
  report text CHECK (length(btrim(report)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((content_url IS NULL) <> (report IS NULL)),
  UNIQUE (collaboration_id, version)
);

-- One builder decision per submitted version. A change request carries feedback.
CREATE TABLE reviews (
  id text PRIMARY KEY,
  submission_id text NOT NULL UNIQUE REFERENCES submissions(id),
  reviewer_id text NOT NULL REFERENCES "user"(id),
  decision text NOT NULL CHECK (decision IN ('request_changes','approve')),
  feedback text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (decision <> 'request_changes' OR length(btrim(feedback)) > 0)
);

-- Version history reads use the (collaboration_id, version) unique index.
-- Review queues on the dashboards filter collaborations by stage.
CREATE INDEX collaborations_status ON collaborations(status);
