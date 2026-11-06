-- Accounts are separate from guest leaderboard names and never change score ownership.
CREATE TABLE IF NOT EXISTS auth_accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS auth_identities (provider TEXT NOT NULL, subject TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES auth_accounts(id), PRIMARY KEY(provider, subject));
CREATE TABLE IF NOT EXISTS auth_states (hash TEXT PRIMARY KEY, binding TEXT NOT NULL, provider TEXT NOT NULL, verifier TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS auth_sessions (hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES auth_accounts(id), provider TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS auth_sessions_expiry ON auth_sessions(expires_at);
CREATE TABLE IF NOT EXISTS auth_rates (hash TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at INTEGER NOT NULL);
