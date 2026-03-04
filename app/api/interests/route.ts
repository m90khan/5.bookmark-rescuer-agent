import { getInterests, saveInterests } from '@/lib/db/supabase';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { rawText } = await req.json();

    if (!rawText || typeof rawText !== 'string') {
      return NextResponse.json({ error: 'rawText is required' }, { status: 400 });
    }

    // Extract keywords: split on common delimiters, lowercase, deduplicate
    const keywords = rawText
      .split(/[\n,;.]+/)
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 2 && k.length < 50)
      .slice(0, 30);

    await saveInterests(keywords, rawText);

    return NextResponse.json({ success: true, keywords });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const interests = await getInterests();
    return NextResponse.json(interests ?? { keywords: [], rawText: '' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
