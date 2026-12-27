CREATE TABLE IF NOT EXISTS dispatch_approvals (
 owner TEXT NOT NULL, revision INTEGER NOT NULL, fingerprint TEXT NOT NULL,
 source_at TEXT NOT NULL, approved_at TEXT NOT NULL, schedule_json TEXT NOT NULL,
 PRIMARY KEY(owner,revision)
);
