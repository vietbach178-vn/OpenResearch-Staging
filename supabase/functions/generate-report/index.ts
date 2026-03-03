/**
 * OpenResearch — Generate Report Edge Function
 *
 * Runs on Supabase Edge (Deno runtime).
 * Takes a report brief + block stubs → calls Groq API (free) → returns completed blocks JSON.
 *
 * Deploy:
 *   supabase login --token <your-access-token>
 *   supabase link --project-ref YOUR_PROJECT_REF
 *   supabase secrets set GROQ_API_KEY=gsk_...
 *   supabase functions deploy generate-report --no-verify-jwt
 *
 * Free AI: Groq (console.groq.com) — Llama 3.3 70B, 1000 req/day free
 */

const corsHeaders = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { brief, blockStubs } = await req.json();

    if (!brief || !blockStubs?.length) {
      return Response.json(
        { error: 'Missing brief or blockStubs' },
        { status: 400, headers: corsHeaders }
      );
    }

    const groqKey = Deno.env.get('GROQ_API_KEY') ?? '';
    if (!groqKey) {
      return Response.json(
        { error: 'GROQ_API_KEY secret not set. Run: supabase secrets set GROQ_API_KEY=gsk_...' },
        { status: 500, headers: corsHeaders }
      );
    }

    const prompt = buildPrompt(brief, blockStubs);

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 8000,
        temperature: 0.3,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      throw new Error(`Groq API error ${groqRes.status}: ${errText}`);
    }

    const groqJson = await groqRes.json();
    const rawText = groqJson.choices?.[0]?.message?.content ?? '';
    const blocks  = extractJSON(rawText);

    return Response.json({ blocks }, { headers: corsHeaders });

  } catch (err) {
    console.error('generate-report error:', err);
    return Response.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500, headers: corsHeaders }
    );
  }
});

// ── Build the prompt ───────────────────────────────────────

function buildPrompt(brief: Record<string, string>, blockStubs: Array<{ type: string; aiDescription: string }>) {
  const stubsText = blockStubs
    .map((b, i) => `Block ${i + 1}: ${b.type}\nAI instructions: "${b.aiDescription}"`)
    .join('\n\n');

  return `You are a professional research report generator for OpenResearch, a platform for sharing structured market research.

REPORT BRIEF
============
Title: ${brief.title || 'Untitled'}
Category: ${brief.category || 'other'}
Author: ${brief.author || 'Anonymous'}
Purpose / Goal: ${brief.description || '(not specified)'}
Reference data / context: ${brief.dataContext || '(none provided)'}

BLOCK OUTLINE
=============
The user wants the report structured as these blocks in this order:

${stubsText}

TASK
====
Generate complete, specific, realistic content for every block listed above.
Use the brief, purpose, and reference data to make the content accurate and insightful.
Do NOT use placeholder text like "Lorem ipsum" or "[Example]".
Write content as if you are a professional analyst who deeply understands this topic.

Return ONLY a valid JSON array of block objects — no explanations, no markdown fences, just the raw JSON array.

BLOCK TYPE SCHEMAS (use these exactly)
=======================================

hero:
{ "type": "hero", "title": "string", "subtitle": "string", "badge": "string", "stats": [{"value": "string", "label": "string"}] }

section-header:
{ "type": "section-header", "number": "string (e.g. '01')", "title": "string", "description": "string" }

text:
{ "type": "text", "content": "string (may include \\n for line breaks)" }

callout:
{ "type": "callout", "variant": "info|success|warning|danger", "title": "string", "text": "string" }

stat-grid:
{ "type": "stat-grid", "items": [{"value": "string", "label": "string"}] }

cards:
{ "type": "cards", "items": [{"title": "string", "description": "string", "badge": "string", "icon": "emoji (optional)"}] }

table:
{ "type": "table", "headers": ["string"], "rows": [["string"]] }

progress:
{ "type": "progress", "title": "string", "items": [{"label": "string", "value": 0-100}] }

chart-bar:
{ "type": "chart-bar", "title": "string", "labels": ["string"], "data": [number], "color": "#hex (optional)" }

chart-line:
{ "type": "chart-line", "title": "string", "labels": ["string"], "datasets": [{"label": "string", "data": [number], "color": "#hex"}] }

chart-doughnut:
{ "type": "chart-doughnut", "title": "string", "labels": ["string"], "data": [number], "colors": ["#hex"] }

divider:
{ "type": "divider" }

sources:
{ "type": "sources", "items": [{"text": "string", "url": "string (optional)"}] }

IMPORTANT:
- Return a JSON array starting with [ and ending with ]
- Every block must have "type" field matching exactly one of the types above
- For chart data, use realistic numbers that sum correctly if they represent percentages
- For sources, cite real, relevant sources for the topic described
- Match the number of blocks to the user's outline — do not add or remove blocks
- Each block should be content-rich, not minimal
`;
}

// ── Extract JSON array from AI response ────────────────────

function extractJSON(text: string): unknown[] {
  // Try direct parse first
  try {
    const parsed = JSON.parse(text.trim());
    if (Array.isArray(parsed)) return parsed;
  } catch (_) { /* continue */ }

  // Try to find JSON array in the text
  const match = text.match(/\[[\s\S]*\]/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]);
      if (Array.isArray(parsed)) return parsed;
    } catch (_) { /* continue */ }
  }

  // If all else fails, throw
  throw new Error('AI did not return valid JSON. Raw response: ' + text.slice(0, 200));
}
