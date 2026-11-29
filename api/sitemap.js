// Serves /sitemap.xml (rewritten in vercel.json). Built on request from the
// database so new listings are discoverable without a redeploy; cached at the
// edge for an hour. Uses only the public API (the same listings anyone can
// browse) and the publishable key.

const SITE = 'https://relayadaptive.com';

const STATIC_PAGES = ['/', '/club-gear', '/how-it-works', '/about', '/faq', '/terms', '/privacy'];

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function query(base, key, path) {
  const res = await fetch(`${base}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

function urlEntry(path, lastmod) {
  const loc = escapeXml(`${SITE}${path}`);
  const mod = lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : '';
  return `  <url><loc>${loc}</loc>${mod}</url>`;
}

export default async function handler(req, res) {
  const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

  const entries = STATIC_PAGES.map((p) => urlEntry(p));

  if (base && key) {
    try {
      // Same set Browse shows: individually sellable and not yet sold.
      const [listings, bundles] = await Promise.all([
        query(base, key, 'listings?select=id,created_at&sellable_individually=eq.true&sold_at=is.null&order=created_at.desc&limit=5000'),
        query(base, key, 'listing_bundles?select=id,created_at&status=eq.active&order=created_at.desc&limit=1000'),
      ]);
      for (const l of listings) entries.push(urlEntry(`/listing/${l.id}`, l.created_at));
      for (const b of bundles) entries.push(urlEntry(`/club-gear/${b.id}`, b.created_at));
    } catch {
      // Fall through with the static pages: a partial sitemap beats an error.
    }
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`,
  );
}
