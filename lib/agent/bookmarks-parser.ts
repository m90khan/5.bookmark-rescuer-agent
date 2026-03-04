import { Bookmark } from '@/types';
import { createHash } from 'crypto';

export function parseBookmarksHTML(html: string): Bookmark[] {
  const bookmarks: Bookmark[] = [];

  // Chrome bookmark export uses <DT><A HREF="..." ADD_DATE="...">Title</A>
  const linkRegex =
    /<DT><A\s+HREF="([^"]+)"(?:[^>]*ADD_DATE="(\d+)")?(?:[^>]*)>([^<]*)<\/A>/gi;

  // Track current folder by scanning H3 tags before each link
  const folderRegex = /<DT><H3[^>]*>([^<]+)<\/H3>/gi;

  // Build a simple position-based folder map
  const folderPositions: Array<{ index: number; name: string }> = [];
  let folderMatch;
  while ((folderMatch = folderRegex.exec(html)) !== null) {
    folderPositions.push({
      index: folderMatch.index,
      name: folderMatch[1].trim(),
    });
  }

  const getFolderAtPosition = (pos: number): string => {
    let folder = 'Bookmarks';
    for (const fp of folderPositions) {
      if (fp.index < pos) folder = fp.name;
      else break;
    }
    return folder;
  };

  let match;
  while ((match = linkRegex.exec(html)) !== null) {
    const url = match[1];
    const addDate = match[2] ? parseInt(match[2]) : undefined;
    const title = match[3].trim() || url;

    // Skip chrome:// and javascript: URLs
    if (url.startsWith('chrome://') || url.startsWith('javascript:')) continue;

    const id = createHash('md5').update(url).digest('hex');
    const folder = getFolderAtPosition(match.index);

    bookmarks.push({
      id,
      title,
      url,
      addDate,
      folder,
      viewed: false,
    });
  }

  // Deduplicate by URL
  const seen = new Set<string>();
  return bookmarks.filter((b) => {
    if (seen.has(b.url)) return false;
    seen.add(b.url);
    return true;
  });
}

export function formatBookmarkAge(addDate?: number): string {
  if (!addDate) return 'Unknown age';
  const savedMs = addDate * 1000;
  const now = Date.now();
  const diffDays = Math.floor((now - savedMs) / (1000 * 60 * 60 * 24));

  if (diffDays < 1) return 'Today';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return `${Math.floor(diffDays / 365)} years ago`;
}
