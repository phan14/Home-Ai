CREATE TABLE IF NOT EXISTS watch_briefs(
 owner TEXT NOT NULL,
 day TEXT NOT NULL,
 source_at TEXT NOT NULL,
 saved_at TEXT NOT NULL,
 brief_json TEXT NOT NULL,
 PRIMARY KEY(owner,day)
);
