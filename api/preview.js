// Link previews. The site is a single-page app, so every URL normally serves
// the same index.html with the same generic share tags. For link-preview
// crawlers only (WhatsApp, Facebook, iMessage, Slack, search bots — see the
// user-agent rewrite in vercel.json) listing and club gear lot pages are
// routed here instead: we take the real index.html and swap in that item's
// title, price, location and photo. Everyone else still gets the static shell
// with no function call. Only public data is used (the same fields anyone can
// see on the page); nothing about the seller is included.

const SITE = 'https://relayadaptive.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function clip(text, max) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
}

function formatPrice(price, currency) {
  if (price === null || price === undefined) return 'Free to a good home';
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency || 'GBP',
      maximumFractionDigits: Number.isInteger(Number(price)) ? 0 : 2,
    }).format(Number(price));
  } catch {
    return `£${price}`;
  }
}

// Replace a <meta> tag's content, or add the tag if the page doesn't have it.
function setMeta(html, attr, name, content) {
  const tag = `<meta ${attr}="${name}" content="${escapeAttr(content)}" />`;
  const existing = new RegExp(`<meta\\s+${attr}="${name}"[^>]*>`, 'i');
  return existing.test(html) ? html.replace(existing, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

export function renderPreview(html, item) {
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(item.title)}</title>`);
  out = setMeta(out, 'name', 'description', item.description);
  out = setMeta(out, 'property', 'og:title', item.title);
  out = setMeta(out, 'property', 'og:description', item.description);
  out = setMeta(out, 'property', 'og:url', item.url);
  out = setMeta(out, 'name', 'twitter:title', item.title);
  out = setMeta(out, 'name', 'twitter:description', item.description);
  if (item.image) {
    out = setMeta(out, 'property', 'og:image', item.image);
    out = setMeta(out, 'name', 'twitter:image', item.image);
  }
  return out;
}

async function query(base, key, path) {
  const res = await fetch(`${base}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

async function loadItem(type, id, base, key) {
  if (type === 'listing') {
    const [row] = await query(
      base,
      key,
      `listings?select=title,description,price,currency,location,condition,photos,sold_at&id=eq.${id}&limit=1`,
    );
    if (!row) return null;
    const bits = [row.sold_at ? 'Sold' : formatPrice(row.price, row.currency), row.condition, row.location].filter(Boolean);
    return {
      title: `${row.sold_at ? 'Sold: ' : ''}${row.title} — Relay`,
      description: `${bits.join(' · ')}. ${clip(row.description, 140)}`,
      image: Array.isArray(row.photos) && row.photos[0] ? row.photos[0] : null,
      url: `${SITE}/listing/${id}`,
    };
  }
  if (type === 'club-gear') {
    const [lot] = await query(base, key, `listing_bundles?select=title,description,status&id=eq.${id}&limit=1`);
    if (!lot) return null;
    const items = await query(base, key, `listings?select=photos&bundle_id=eq.${id}&order=created_at.asc&limit=10`);
    const withPhoto = items.find((i) => Array.isArray(i.photos) && i.photos[0]);
    return {
      title: `${lot.title} — club gear on Relay`,
      description: `Club gear lot (${items.length} item${items.length === 1 ? '' : 's'}). ${clip(lot.description, 140)}`,
      image: withPhoto ? withPhoto.photos[0] : null,
      url: `${SITE}/club-gear/${id}`,
    };
  }
  return null;
}

export default async function handler(req, res) {
  const { type, id } = req.query || {};
  const base = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

  // The untouched app shell, fetched from this same deployment. /index.html is
  // a real static file, so it is served directly and never loops back here.
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'relayadaptive.com';
  const shellRes = await fetch(`https://${host}/index.html`);
  const shell = await shellRes.text();

  let html = shell;
  if (base && key && typeof id === 'string' && UUID.test(id)) {
    try {
      const item = await loadItem(type, id, base, key);
      if (item) html = renderPreview(shell, item);
    } catch {
      // Any failure just means the generic preview — never an error page.
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.status(200).send(html);
}
