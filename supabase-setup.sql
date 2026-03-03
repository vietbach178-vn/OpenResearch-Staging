-- ============================================================
-- OpenResearch — Supabase Database Setup
-- ============================================================
-- Steps:
-- 1. Go to https://supabase.com → create free project
-- 2. Go to SQL Editor in your project dashboard
-- 3. Paste and run this entire file
-- 4. Copy your Project URL and anon key from:
--    Project Settings → API → Project URL + anon public key
-- 5. Paste them into assets/supabase-client.js
-- ============================================================

-- Enable UUID generation (usually pre-enabled on Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Main reports table ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug        TEXT        UNIQUE NOT NULL,
  title       TEXT        NOT NULL,
  description TEXT,
  author_name TEXT        DEFAULT 'Anonymous',
  category    TEXT        CHECK (category IN ('jtbd','competitor','market','other')) DEFAULT 'other',
  tags        TEXT[]      DEFAULT '{}',
  blocks      JSONB       NOT NULL DEFAULT '[]',
  status      TEXT        DEFAULT 'published' CHECK (status IN ('published','draft')),
  views       INTEGER     DEFAULT 0,
  downloads   INTEGER     DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS reports_category_idx ON reports(category);
CREATE INDEX IF NOT EXISTS reports_status_idx   ON reports(status);
CREATE INDEX IF NOT EXISTS reports_created_idx  ON reports(created_at DESC);

-- ── Row Level Security ───────────────────────────────────────
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

-- Anyone can read published reports (public portal)
DROP POLICY IF EXISTS "Public read published reports" ON reports;
CREATE POLICY "Public read published reports"
  ON reports FOR SELECT
  USING (status = 'published');

-- Anyone can insert a new report (no login required for MVP)
DROP POLICY IF EXISTS "Anyone can create reports" ON reports;
CREATE POLICY "Anyone can create reports"
  ON reports FOR INSERT
  WITH CHECK (true);

-- ── Auto-update updated_at ───────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS reports_updated_at ON reports;
CREATE TRIGGER reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Verify setup ─────────────────────────────────────────────
-- Run this to check everything is correct:
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_name = 'reports' ORDER BY ordinal_position;
