CREATE TABLE IF NOT EXISTS hr_staff (
 owner TEXT NOT NULL,
 code TEXT NOT NULL,
 name TEXT NOT NULL,
 team_code TEXT NOT NULL,
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(owner,code)
);
