-- People interested in one trip departure (see worker/leads.ts and /admin/).
CREATE TABLE leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  departure TEXT NOT NULL,            -- departure id from trips.json, e.g. "todra-2027-04-24", or "todra-other" (this trip, other dates)
  name TEXT NOT NULL,                 -- '' = not given (the form only asks for an email)
  email TEXT NOT NULL,
  phone TEXT NOT NULL,                -- E.164, or '' = not given
  lang TEXT NOT NULL DEFAULT 'en',
  source TEXT NOT NULL DEFAULT 'site',
  status TEXT NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'details_sent', 'potential', 'joined', 'not_interested')),
  details_sent_at TEXT,               -- when the plan was emailed; NULL = not sent
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (departure, email)
);
CREATE INDEX leads_departure_status ON leads (departure, status);
