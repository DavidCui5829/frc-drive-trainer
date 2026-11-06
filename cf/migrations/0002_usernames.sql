-- Optional row means existing/new accounts need to choose a username. Provider profile names stay separate.
-- CREATE IF NOT EXISTS is safe after runtime initialization and when reapplied.
CREATE TABLE IF NOT EXISTS auth_usernames (
  account_id TEXT PRIMARY KEY REFERENCES auth_accounts(id),
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  changed_at INTEGER NOT NULL
);
