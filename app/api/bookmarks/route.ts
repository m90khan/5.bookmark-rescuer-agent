import { NextRequest, NextResponse } from 'next/server';

import { Bookmark } from '@/types';
import { parseBookmarksHTML } from '@/lib/agent/bookmarks-parser';
import { embedBatch } from '@/lib/agent/embeddings';
import { getBookmarkCount, upsertBookmarks } from '@/lib/db/supabase';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const html = await file.text();
    const bookmarks = parseBookmarksHTML(html);

    if (bookmarks.length === 0) {
      return NextResponse.json({ error: 'No bookmarks found in file' }, { status: 400 });
    }

    // Embed in batches (title + url as text)
    const texts = bookmarks.map((b) => `${b.title} ${b.url}`);
    const embeddings = await embedBatch(texts, 5);

    const withEmbeddings: Bookmark[] = bookmarks.map((b, i) => ({
      ...b,
      embedding: embeddings[i],
    }));

    await upsertBookmarks(withEmbeddings);

    return NextResponse.json({
      success: true,
      count: bookmarks.length,
      sample: bookmarks.slice(0, 3).map((b) => ({ title: b.title, url: b.url })),
    });
  } catch (err: any) {
    console.error('Bookmarks upload error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const count = await getBookmarkCount();
    return NextResponse.json({ count });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
