CREATE INDEX IF NOT EXISTS watch_owner_time ON watch_runs(owner,checked_at DESC);
