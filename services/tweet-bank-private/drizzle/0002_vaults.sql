CREATE TABLE vaults (
  owner TEXT NOT NULL,
  profile TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK (revision > 0),
  operation TEXT NOT NULL,
  envelope TEXT NOT NULL CHECK (length(envelope) <= 1500000),
  PRIMARY KEY (owner, profile)
);
