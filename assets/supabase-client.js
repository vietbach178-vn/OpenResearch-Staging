/**
 * OpenResearch — Supabase Client
 *
 * Setup:
 * 1. Run supabase-setup.sql in your Supabase project
 * 2. Replace SUPABASE_URL and SUPABASE_ANON_KEY below
 *    (Project Settings → API in the Supabase dashboard)
 * 3. Include Supabase JS CDN before this file:
 *    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
 */

// ── Config — Replace these with your project values ──────────
const SUPABASE_URL      = 'https://asyzdgzrskogmzcbjltk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_MbSBLfcrEQbUs-1GiGLK1g_zKmVuOhE';
// ─────────────────────────────────────────────────────────────

const _client = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Check if Supabase is configured (not the placeholder values)
 * @returns {boolean}
 */
function isConfigured() {
  return !SUPABASE_URL.includes('YOUR_PROJECT_ID');
}

/**
 * Fetch all published reports, ordered by newest first.
 * @param {{ category?: string, search?: string, limit?: number }} opts
 * @returns {Promise<{ data: Array, error: object|null }>}
 */
async function fetchReports({ category, search, limit = 50 } = {}) {
  let query = _client
    .from('reports')
    .select('id, slug, title, description, author_name, category, tags, views, downloads, created_at')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  if (search && search.trim()) {
    // Full-text search on title + description
    query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data, error } = await query;
  return { data: data || [], error };
}

/**
 * Fetch a single report by slug (URL-friendly id).
 * @param {string} slug
 * @returns {Promise<{ data: object|null, error: object|null }>}
 */
async function fetchReport(slug) {
  const { data, error } = await _client
    .from('reports')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .single();

  return { data: data || null, error };
}

/**
 * Create a new report.
 * @param {{ title, description, author_name, category, tags, blocks }} reportData
 * @returns {Promise<{ data: object|null, error: object|null }>}
 */
async function createReport(reportData) {
  // Generate slug from title
  const slug = _generateSlug(reportData.title);

  const { data, error } = await _client
    .from('reports')
    .insert({
      slug,
      title:       reportData.title,
      description: reportData.description || '',
      author_name: reportData.author_name || 'Anonymous',
      category:    reportData.category    || 'other',
      tags:        reportData.tags        || [],
      blocks:      reportData.blocks      || [],
      status:      'published',
    })
    .select()
    .single();

  return { data: data || null, error, slug };
}

/**
 * Increment view count for a report.
 * Uses Supabase RPC (or a simple update — RLS allows reads, not updates by default).
 * Safe to call on page load; silently fails if RLS blocks it.
 * @param {string} id  — report UUID
 */
async function incrementViews(id) {
  // We use a raw increment via RPC to avoid needing UPDATE permission
  // If you want this to work, add this policy in Supabase:
  //   CREATE POLICY "Anyone can increment views"
  //   ON reports FOR UPDATE USING (true) WITH CHECK (true);
  await _client.rpc('increment_views', { report_id: id }).catch(() => {});
}

/**
 * Increment download count for a report.
 * @param {string} id
 */
async function incrementDownloads(id) {
  await _client.rpc('increment_downloads', { report_id: id }).catch(() => {});
}

// ── Optional: RPC functions to add in Supabase SQL Editor ────
// CREATE OR REPLACE FUNCTION increment_views(report_id UUID)
// RETURNS void AS $$
//   UPDATE reports SET views = views + 1 WHERE id = report_id;
// $$ LANGUAGE sql SECURITY DEFINER;
//
// CREATE OR REPLACE FUNCTION increment_downloads(report_id UUID)
// RETURNS void AS $$
//   UPDATE reports SET downloads = downloads + 1 WHERE id = report_id;
// $$ LANGUAGE sql SECURITY DEFINER;
// ─────────────────────────────────────────────────────────────

// ── Helpers ──────────────────────────────────────────────────

/**
 * Generate a URL-friendly slug from a title string.
 * Appends a short random suffix to avoid collisions.
 * @param {string} title
 * @returns {string}
 */
function _generateSlug(title) {
  const base = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .replace(/[^a-z0-9\s-]/g, '')   // keep alphanumeric + spaces + dashes
    .trim()
    .replace(/\s+/g, '-')            // spaces → dashes
    .replace(/-+/g, '-')             // collapse multiple dashes
    .slice(0, 60);                   // max 60 chars

  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}

/**
 * Format a date string for display.
 * @param {string} isoString
 * @returns {string}  e.g. "Mar 3, 2025"
 */
function formatDate(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleDateString('en-US', {
    year: 'month', month: 'short', day: 'numeric',
  });
}

// ── Public API ────────────────────────────────────────────────
window.OR_DB = {
  isConfigured,
  fetchReports,
  fetchReport,
  createReport,
  incrementViews,
  incrementDownloads,
  formatDate,
};

// Expose auth client for auth.html
if (typeof window._initAuthClient === 'function') {
  window._initAuthClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
  // Provide the raw client for auth use
  window._supabaseAuth = _client;
}
