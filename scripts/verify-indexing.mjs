/**
 * Checks the exported site against the indexing rules. Reads out/, changes
 * nothing.
 *
 * Nothing here is needed for the site to be indexable: `next build` alone
 * produces the robots meta, robots.txt and sitemap.xml (from src/app), and
 * public/_headers decides by domain. This script only fails the build when
 * those disagree with each other, so a bad bundle never ships. See "Indexing"
 * in README.md.
 *
 *   1. out/_headers   — noindex on /*, detached for https://havenly.ae/* only
 *   2. robots meta    — index on a production-origin build, noindex otherwise
 *                       (404 pages are always noindex)
 *   3. out/robots.txt — crawling allowed; a Sitemap line on production only
 *   4. sitemap.xml    — on production, lists every indexable exported page
 *
 * Run automatically by `npm run build`.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";

const OUT = "out";
/* Must match CANONICAL_URL in src/lib/site.ts. Check 2 below is what catches
   it if the two ever drift apart. */
const CANONICAL_URL = "https://havenly.ae";

/* Next reads .env.local and .env itself; a bare node process does not, so this
   script would otherwise judge the build by a different environment than the
   one the bundle was compiled with. Same precedence Next uses: a variable
   already set in the shell wins over any file. */
function loadEnvFiles() {
  for (const file of [".env.local", ".env.production", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (key in process.env) continue;
      process.env[key] = rawValue.replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

const problems = [];
const check = (ok, message) => ok || problems.push(message);

function read(name) {
  const path = join(OUT, name);
  if (!existsSync(path)) {
    console.error(`\nindexing: ${path} is missing. Run \`next build\` first.\n`);
    process.exit(1);
  }
  return readFileSync(path, "utf8");
}

loadEnvFiles();

/* The same rule as `indexable` in src/lib/site.ts. */
const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || CANONICAL_URL).origin;
const production =
  siteUrl === CANONICAL_URL &&
  process.env.NEXT_PUBLIC_NOINDEX !== "true" &&
  process.env.NEXT_PUBLIC_ALLOW_INDEXING !== "false";

/* (1) The domain rule. Independent of the build: every host but the live one
   is noindex, whatever the markup says. */
const headers = read("_headers");
check(
  /^\/\*\n\s+X-Robots-Tag:[^\n]*noindex/m.test(headers),
  `out/_headers: the /* block must start with an X-Robots-Tag noindex.`,
);
check(
  headers.includes(`${CANONICAL_URL}/*\n  ! X-Robots-Tag`),
  `out/_headers: missing the "${CANONICAL_URL}/*  ! X-Robots-Tag" exception, so the live site would be noindex.`,
);

/** Every exported page, as the path a crawler would request. */
function exportedPages(dir = OUT) {
  const pages = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      /* Build plumbing, not pages. */
      if (entry.name === "_next") continue;
      pages.push(...exportedPages(full));
    } else if (entry.name.endsWith(".html")) {
      const rel = relative(OUT, full).split(sep).join("/");
      const robots = [
        ...readFileSync(full, "utf8").matchAll(/<meta\s+name="robots"\s+content="([^"]*)"/gi),
      ].map((m) => m[1]);
      pages.push({
        file: rel,
        /* out/index.html -> "/", out/about/index.html -> "/about/". Matches
           trailingSlash: true, which is the form sitemap.ts emits. */
        path: "/" + rel.replace(/(^|\/)index\.html$/, "$1"),
        notFound: /^(404|_not-found)/.test(rel),
        robots,
        hidden: robots.some((value) => /noindex/i.test(value)),
      });
    }
  }
  return pages;
}

/* (2) The robots meta on every page. */
const pages = exportedPages();
for (const page of pages) {
  check(page.robots.length > 0, `${page.file}: no robots meta.`);
  if (page.notFound || !production) {
    check(page.hidden, `${page.file}: must be noindex.`);
  } else {
    check(!page.hidden, `${page.file}: production page is noindex (${page.robots.join(" + ")}).`);
  }
}

/* (3) robots.txt, from src/app/robots.ts. */
const robotsTxt = read("robots.txt");
check(/^Allow: \/$/m.test(robotsTxt), `out/robots.txt: must allow crawling.`);
check(!/^Disallow: \/$/m.test(robotsTxt), `out/robots.txt: must not say "Disallow: /" — it hides the noindex.`);
check(
  production
    ? robotsTxt.includes(`Sitemap: ${CANONICAL_URL}/sitemap.xml`)
    : !/^Sitemap:/m.test(robotsTxt),
  production
    ? `out/robots.txt: missing "Sitemap: ${CANONICAL_URL}/sitemap.xml".`
    : `out/robots.txt: a noindex build must not advertise a sitemap.`,
);

/* (4) The sitemap, from src/app/sitemap.ts. The service and concept URLs come
   from shared arrays and cannot drift, but a new hand-written route has to be
   added to sitemap.ts by hand, and nothing else would notice if it were not. */
const listed = [...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (production) {
  const listedPaths = new Set(listed.map((url) => new URL(url).pathname));
  for (const url of listed) {
    check(url.startsWith(`${CANONICAL_URL}/`), `sitemap.xml: ${url} is not on ${CANONICAL_URL}.`);
  }
  for (const page of pages) {
    if (!page.hidden && !listedPaths.has(page.path)) {
      check(false, `sitemap.xml: ${page.path} is exported but not listed (add it to src/app/sitemap.ts).`);
    }
  }
  for (const path of listedPaths) {
    check(
      pages.some((page) => page.path === path && !page.hidden),
      `sitemap.xml: ${path} is listed but not exported, or exported noindex.`,
    );
  }
} else {
  check(listed.length === 0, `sitemap.xml: a noindex build must list no URLs.`);
}

if (problems.length) {
  console.error(`\nindexing: the export breaks the indexing rules.\n  ${problems.join("\n  ")}\n`);
  process.exit(1);
}

console.log(
  production
    ? `indexing: production build for ${CANONICAL_URL} — index meta, robots.txt points at the sitemap (${listed.length} URLs). Other hosts get noindex from _headers.`
    : `indexing: noindex build for ${siteUrl} — noindex meta, no sitemap. _headers keeps every host but ${CANONICAL_URL} hidden too.`,
);
