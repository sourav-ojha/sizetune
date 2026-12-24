// Generates public/favicon.ico (16, 32 and 48 px) and public/apple-touch-icon.png (180 px) from public/favicon.svg.
// Usage: node scripts/gen-icons.mjs   (run again only when favicon.svg changes)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { buildIco } from '../src/components/icons/ico.ts';

const file = (name) => fileURLToPath(new URL(`../public/${name}`, import.meta.url));
const svg = readFileSync(file('favicon.svg'), 'utf8');
const png = (source, size) => sharp(Buffer.from(source), { density: (72 * size) / 32 }).resize(size, size);

const images = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: new Uint8Array(await png(svg, size).png().toBuffer()) })));
writeFileSync(file('favicon.ico'), buildIco(images));
// iOS rounds the corners itself and shows transparent areas as black, so this one is a full square without transparency.
await png(svg.replace(' rx="9"', ''), 180).removeAlpha().png().toFile(file('apple-touch-icon.png'));
console.log('wrote favicon.ico and apple-touch-icon.png');
