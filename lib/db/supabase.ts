import { createClient } from '@supabase/supabase-js';
import { Bookmark } from '@/types';

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

export async function upsertBookmarks(bookmarks: Bookmark[]): Promise<void> {
  const rows = bookmarks.map((b) => ({
    id: b.id,
    title: b.title,
    url: b.url,
    add_date: b.addDate ?? null,
    folder: b.folder ?? null,
    embedding: b.embedding ?? null,
    viewed: b.viewed,
  }));

  const { error } = await supabase.from('bookmarks').upsert(rows, { onConflict: 'id' });

  if (error) throw new Error(`Supabase upsert error: ${error.message}`);
}

export async function matchBookmarksByEmbedding(
  queryEmbedding: number[],
  threshold = 0.3,
  count = 20,
): Promise<Bookmark[]> {
  const { data, error } = await supabase.rpc('match_bookmarks', {
    query_embedding: queryEmbedding,
    match_threshold: threshold,
    match_count: count,
  });

  if (error) throw new Error(`Vector search error: ${error.message}`);

  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title,
    url: row.url,
    addDate: row.add_date,
    folder: row.folder,
    viewed: row.viewed,
    embedding: [],
  }));
}

export async function markBookmarkViewed(url: string): Promise<void> {
  const { error } = await supabase
    .from('bookmarks')
    .update({ viewed: true })
    .eq('url', url);

  if (error) throw new Error(`Mark viewed error: ${error.message}`);
}

export async function saveInterests(keywords: string[], rawText: string): Promise<void> {
  const { error } = await supabase.from('interests').upsert({
    id: 1,
    keywords,
    raw_text: rawText,
    updated_at: new Date().toISOString(),
  });

  if (error) throw new Error(`Save interests error: ${error.message}`);
}

export async function getInterests(): Promise<{
  keywords: string[];
  rawText: string;
} | null> {
  const { data, error } = await supabase
    .from('interests')
    .select('*')
    .eq('id', 1)
    .single();

  if (error || !data) return null;
  return { keywords: data.keywords ?? [], rawText: data.raw_text ?? '' };
}

export async function getAllUnviewedBookmarks(): Promise<Bookmark[]> {
  const { data, error } = await supabase
    .from('bookmarks')
    .select('id, title, url, add_date, folder, viewed')
    .eq('viewed', false)
    .limit(500);

  if (error) throw new Error(`Fetch bookmarks error: ${error.message}`);

  return (data ?? []).map((row: any) => ({
    id: row.id,
    title: row.title,
    url: row.url,
    addDate: row.add_date,
    folder: row.folder,
    viewed: row.viewed,
  }));
}

export async function getBookmarkCount(): Promise<number> {
  const { count, error } = await supabase
    .from('bookmarks')
    .select('*', { count: 'exact', head: true });

  if (error) return 0;
  return count ?? 0;
}
