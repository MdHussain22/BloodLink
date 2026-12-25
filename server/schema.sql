CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL, email text UNIQUE NOT NULL, phone text,
 password_hash text NOT NULL, role text NOT NULL CHECK(role IN ('both','donor','requester')),
 "bloodGroup" text, city text NOT NULL, available boolean NOT NULL DEFAULT false,
 "lastDonationDate" timestamptz, active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS requests (
 _id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 requester uuid NOT NULL REFERENCES users(id), donor uuid REFERENCES users(id),
 "bloodGroup" text NOT NULL, units integer NOT NULL CHECK(units BETWEEN 1 AND 10),
 hospital text NOT NULL, "hospitalAddress" text, city text NOT NULL, notes text,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','accepted','fulfilled','cancelled')),
 "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
 CHECK(requester <> donor), CHECK(status='cancelled' OR (status='open')=(donor IS NULL))
);
CREATE TABLE IF NOT EXISTS notifications (
 _id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient uuid NOT NULL REFERENCES users(id), request uuid NOT NULL REFERENCES requests(_id),
 title text NOT NULL, message text NOT NULL, "createdAt" timestamptz DEFAULT now(), "readAt" timestamptz
);
CREATE INDEX IF NOT EXISTS inbox ON notifications(recipient,"createdAt" DESC);
CREATE INDEX IF NOT EXISTS recent ON requests("createdAt" DESC);
CREATE INDEX IF NOT EXISTS donors ON users(lower(city),"bloodGroup") WHERE available;
