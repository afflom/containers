CREATE TABLE binding (principal TEXT PRIMARY KEY, head TEXT NOT NULL, evidence TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE approval (proposal TEXT PRIMARY KEY, channel TEXT NOT NULL, previous TEXT NOT NULL, evidence TEXT NOT NULL, UNIQUE(channel,previous));
--> statement-breakpoint
CREATE TABLE session (id TEXT PRIMARY KEY, expires INTEGER NOT NULL, next INTEGER NOT NULL, state TEXT NOT NULL, task TEXT, device TEXT, receipt TEXT);
