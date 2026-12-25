// Tells the IndexNow search engines (Bing and others) which pages exist. Run by hand after a release; CI never runs it.
//   node scripts/indexnow.mjs --dry-run     list the addresses, send nothing
//   node scripts/indexnow.mjs               read the live sitemap and submit it
// Options: --dist reads dist/ instead of the live sitemap; --endpoint <url> sends somewhere else (used by the tests).
// The key is public by design: it only proves that whoever submits can publish files on this host. https://www.indexnow.org/documentation
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const SITE = 'https://sizetune.com';
const TIMEOUT_MS = 20_000;
const MAX_URLS = 10_000; // the most one request may carry
const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const endpoint = args.includes('--endpoint') ? args[args.indexOf('--endpoint') + 1] : 'https://api.indexnow.org/indexnow';

const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
const read = args.includes('--dist')
  ? async (url) => readFileSync(join(root, 'dist', new URL(url).pathname), 'utf8')
  : async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!r.ok) throw new Error(`${url} answered ${r.status}`);
    return r.text();
  };

try {
  const keys = readdirSync(join(root, 'public')).filter((f) => /^[0-9a-f]{32}\.txt$/.test(f));
  if (keys.length !== 1) throw new Error(`expected one key file in public/, found ${keys.length}`);
  const key = keys[0].slice(0, -4);
  const urlList = (await Promise.all(locs(await read(`${SITE}/sitemap-index.xml`)).map(read))).flatMap(locs);
  if (urlList.length === 0 || urlList.length > MAX_URLS) throw new Error(`the sitemap lists ${urlList.length} addresses`);

  if (args.includes('--dry-run')) {
    console.log(urlList.join('\n') + `\n\n${urlList.length} addresses. Dry run: nothing was sent.`);
  } else {
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(SITE).host, key, keyLocation: `${SITE}/${keys[0]}`, urlList }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) throw new Error(`the service answered ${r.status} ${r.statusText}`);
    console.log(`Submitted ${urlList.length} addresses (${r.status}${r.status === 202 ? ', key check pending' : ''}).`);
  }
} catch (e) {
  console.error(`Not submitted: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}`);
  process.exitCode = 1;
}
