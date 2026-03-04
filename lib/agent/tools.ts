import { Bookmark, RescuedBookmark } from '@/types';
import {
  matchBookmarksByEmbedding,
  getAllUnviewedBookmarks,
  getInterests,
  markBookmarkViewed,
} from './../db/supabase';
import { embedText } from './embeddings';
import { ollamaChat } from './ollama';

export interface ToolResult {
  success: boolean;
  data?: any;
  error?: string;
}
const CHAT_MODEL = 'qwen3.5:9b'; // match exactly what `ollama list` shows

// Tool 1: Get bookmarks — either via vector search or fetch all unviewed
export async function parse_bookmarks(interestQuery?: string): Promise<ToolResult> {
  try {
    let bookmarks: Bookmark[];

    if (interestQuery) {
      const queryEmbedding = await embedText(interestQuery);
      bookmarks = await matchBookmarksByEmbedding(queryEmbedding, 0.25, 30);
    } else {
      bookmarks = await getAllUnviewedBookmarks();
    }

    return {
      success: true,
      data: {
        bookmarks: bookmarks.slice(0, 30),
        count: bookmarks.length,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Tool 2: Get recent interests from Supabase
export async function get_recent_interests(): Promise<ToolResult> {
  try {
    const interests = await getInterests();
    if (!interests) {
      return {
        success: true,
        data: { keywords: [], rawText: '', hasInterests: false },
      };
    }
    return {
      success: true,
      data: {
        keywords: interests.keywords,
        rawText: interests.rawText,
        hasInterests: interests.keywords.length > 0,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Tool 3: Rank relevance using LLM
// Tool 3: Rank relevance using LLM
export async function rank_relevance(
  bookmarks: Bookmark[],
  interests: { keywords: string[]; rawText: string },
): Promise<ToolResult> {
  try {
    if (bookmarks.length === 0) {
      return { success: true, data: { rescued: [] } };
    }

    const bookmarkList = bookmarks
      .slice(0, 20)
      .map(
        (b, i) =>
          `[${i}] Title: "${b.title}" | Saved: ${
            b.addDate
              ? Math.floor((Date.now() - b.addDate * 1000) / 86400000) + ' days ago'
              : 'unknown'
          } | Folder: ${b.folder ?? 'Unknown'}`,
      )
      .join('\n');

    const prompt = `You are a bookmark relevance expert. Identify the 3-5 most relevant bookmarks for the user's current interests.

USER INTERESTS: ${interests.rawText || interests.keywords.join(', ')}

BOOKMARKS:
${bookmarkList}

YOU MUST respond with ONLY this exact JSON structure, no other text, no markdown, no explanation:
{
  "rescued": [
    {
      "index": 0,
      "relevanceScore": 0.9,
      "reasoning": "Why this bookmark is relevant right now and how long ago it was saved.",
      "matchedInterests": ["keyword1", "keyword2"]
    }
  ]
}

Rules:
- The root key MUST be "rescued" (not "items" or anything else)
- index must be the integer index from the BOOKMARKS list above
- relevanceScore must be a float between 0.0 and 1.0
- reasoning must be a non-empty string
- matchedInterests must be an array of strings
- Return 3-5 items only
- NO markdown fences, NO extra text before or after the JSON`;

    console.log('[rank_relevance] Calling ollama with model:', CHAT_MODEL);

    const response = await ollamaChat(
      [{ role: 'user', content: prompt }],
      CHAT_MODEL,
      0.1, // lower temperature = more deterministic JSON
    );

    console.log('[rank_relevance] Raw response:', response.slice(0, 500));

    // Strip markdown fences
    const cleaned = response
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    // Extract JSON object
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error(`No JSON found in response: ${cleaned.slice(0, 200)}`);
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Handle model returning "items" instead of "rescued"
    const rawItems = parsed.rescued ?? parsed.items ?? parsed.results ?? [];

    console.log('[rank_relevance] Parsed items count:', rawItems.length);

    const rescued: RescuedBookmark[] = rawItems
      .map((item: any) => {
        const index = item.index ?? item.id ?? item.bookmarkIndex;
        const bookmark = bookmarks[index];

        if (!bookmark) {
          console.warn('[rank_relevance] No bookmark at index:', index);
          return null;
        }

        return {
          bookmark,
          relevanceScore: item.relevanceScore ?? item.score ?? item.relevance ?? 0.5,
          reasoning:
            item.reasoning ??
            item.reason ??
            item.explanation ??
            'Relevant to your current interests.',
          matchedInterests: item.matchedInterests ?? item.keywords ?? item.matched ?? [],
        };
      })
      .filter(Boolean)
      .sort(
        (a: RescuedBookmark, b: RescuedBookmark) => b.relevanceScore - a.relevanceScore,
      );

    console.log('[rank_relevance] Final rescued count:', rescued.length);

    return { success: true, data: { rescued } };
  } catch (err: any) {
    console.error('[rank_relevance] Full error:', err);
    return { success: false, error: `Ranking failed: ${err.message}` };
  }
}

// Tool 4: Mark bookmark as viewed
export async function mark_viewed(url: string): Promise<ToolResult> {
  try {
    await markBookmarkViewed(url);
    return { success: true, data: { marked: url } };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
