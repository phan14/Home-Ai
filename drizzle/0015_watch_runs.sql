CREATE TABLE IF NOT EXISTS watch_runs(
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 checked_at TEXT NOT NULL,
 source_at TEXT,
 status TEXT NOT NULL CHECK(status IN ('success','failure')),
 method TEXT NOT NULL,
 report_json TEXT NOT NULL,
 PRIMARY KEY(owner,id)
);
