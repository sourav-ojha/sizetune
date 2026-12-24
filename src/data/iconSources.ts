import { ICON_FILES, type IconSourceId } from './iconSets';

/** Official pages the icon sizes come from. Imported only by server-rendered components: tool pages must not carry third-party URLs. */
type SourceId = IconSourceId | 'apple-web-app' | 'chrome-extensions';

export const ICON_SOURCES: Record<SourceId, { title: string; url: string; read: string; lastRead?: string }> = {
  'google-favicon': { title: 'Google Search Central: define a favicon to show in search results', url: 'https://developers.google.com/search/docs/appearance/favicon-in-search', read: 'The favicon must be square, at least 8 by 8 px, and Google recommends larger than 48 by 48 px. ICO and PNG are among the supported formats.' },
  'mdn-icons': { title: 'MDN Web Docs: the icons member of a web app manifest', url: 'https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/icons', read: 'Lists the sizes, type and purpose fields of manifest icons, and the purpose values monochrome, maskable and any.' },
  'web-dev-manifest': { title: 'web.dev: add a web app manifest', url: 'https://web.dev/articles/add-manifest', read: 'Chromium needs at least a 192 by 192 px and a 512 by 512 px icon, and each manifest icon needs src, sizes and type.' },
  'android-adaptive': { title: 'Android Developers: adaptive icons', url: 'https://developer.android.com/develop/ui/views/launch/icon_design_adaptive', read: 'Layers are 108 by 108 dp, and the safe zone that is never clipped is 66 by 66 dp in the centre.' },
  'google-play-icon': { title: 'Android Developers: Google Play icon design specifications', url: 'https://developer.android.com/distribute/google-play/resources/icon-design-specifications', read: 'A 512 by 512 px, 32-bit PNG up to 1,024 KB, as a full square without rounded corners, preferably without transparency.' },
  'apple-hig': { title: 'Apple Human Interface Guidelines: app icons', url: 'https://developer.apple.com/design/human-interface-guidelines/app-icons', read: 'iOS, iPadOS and macOS app icons are 1,024 by 1,024 px, and the system scales smaller variants. The newest change-log entry is dated October 28, 2026.' },
  'apple-web-app': { title: 'Apple archived guide: configuring web applications', url: 'https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html', read: 'An archived page. Its sample code gives a 180 by 180 px apple-touch-icon for Retina iPhones.', lastRead: '2026-12-24' },
  'chrome-extensions': { title: 'Chrome for Developers: extension manifest icons', url: 'https://developer.chrome.com/docs/extensions/reference/manifest/icons', read: 'Always provide a 128 by 128 px icon; extensions should also provide 48 by 48 px, and can give 16 by 16 px as the favicon of their own pages.', lastRead: '2026-12-24' },
};

export interface IconTableRow {
  file: string;
  size: string;
  use: string;
  /** The page that states this size. Left out when the size is common practice. */
  source?: SourceId;
  /** A common-practice row may still point at a page that is related, without claiming it states the size. */
  related?: { id: SourceId; text: string };
}

/** Sizes of a file the generator makes, taken from its own list so the table cannot drift from it. */
const generated = (file: string): { file: string; size: string } => {
  const f = ICON_FILES.find((i) => i.file === file)!;
  return { file, size: f.ico ? `${f.ico.join(', ')} px in one file` : `${f.size} × ${f.size} px` };
};

export const ICON_TABLE: IconTableRow[] = [
  { ...generated('favicon.ico'), use: 'Browser tab and bookmarks', related: { id: 'google-favicon', text: 'Google lists ICO as a supported format' } },
  { ...generated('favicon-48x48.png'), use: 'Browser tab and bookmarks' },
  { ...generated('favicon-96x96.png'), use: 'Google Search results: square, at least 8 × 8 px, larger than 48 × 48 px recommended', source: 'google-favicon' },
  { ...generated('apple-touch-icon.png'), use: 'Website added to an iPhone home screen', related: { id: 'apple-web-app', text: 'Apple archived sample' } },
  { ...generated('icon-192.png'), use: 'Installable web app in Chromium browsers', source: 'web-dev-manifest' },
  { ...generated('icon-512.png'), use: 'Installable web app in Chromium browsers', source: 'web-dev-manifest' },
  { ...generated('icon-maskable-512.png'), use: 'Android maskable icon', related: { id: 'android-adaptive', text: 'Android safe zone' } },
  { ...generated('play-store-512.png'), use: 'Google Play store listing', source: 'google-play-icon' },
  { ...generated('apple-1024.png'), use: 'iOS, iPadOS and macOS app icon', source: 'apple-hig' },
  { file: 'Extension icon', size: '128 × 128 px', use: 'Chrome extension: installation and the Chrome Web Store', source: 'chrome-extensions' },
  { file: 'Extension icons', size: '48 × 48 and 16 × 16 px', use: 'Chrome extension: management page (48) and favicon of its pages (16)', source: 'chrome-extensions' },
];
