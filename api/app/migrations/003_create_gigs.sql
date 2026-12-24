CREATE TABLE IF NOT EXISTS gigs (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    link VARCHAR(2048) NULL,
    gig_type VARCHAR(20) NOT NULL CHECK (gig_type IN ('concert', 'festival', 'event')),
    location VARCHAR(300) NULL,
    maps_link VARCHAR(2048) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT gigs_date_range_valid CHECK (end_date IS NULL OR end_date >= start_date)
);