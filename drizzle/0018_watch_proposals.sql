CREATE TABLE IF NOT EXISTS watch_proposals(
 owner TEXT NOT NULL,
 category TEXT NOT NULL,
 signature TEXT NOT NULL,
 job_id TEXT NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(owner,category)
);
