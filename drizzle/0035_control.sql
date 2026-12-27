CREATE TABLE IF NOT EXISTS control_items (
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 kind TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 body TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'active',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(owner,id)
);
