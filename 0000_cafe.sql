CREATE TABLE accounts (id TEXT PRIMARY KEY, salt TEXT, hash TEXT);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, owner TEXT, expires INTEGER);
--> statement-breakpoint
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
--> statement-breakpoint
CREATE TABLE orders (num INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, owner TEXT, details TEXT, status TEXT, ts INTEGER);
