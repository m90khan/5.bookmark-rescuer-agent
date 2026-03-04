import { AgentStep, RescuedBookmark } from '@/types';
import { parse_bookmarks, get_recent_interests, rank_relevance } from './tools';

export interface AgentRunResult {
  steps: AgentStep[];
  rescued: RescuedBookmark[];
  error?: string;
}

type StepCallback = (step: AgentStep) => void;

function makeStep(type: AgentStep['type'], content: string, tool?: string): AgentStep {
  return { type, content, tool, timestamp: new Date() };
}

export async function runBookmarkRescuerAgent(
  onStep?: StepCallback,
): Promise<AgentRunResult> {
  const steps: AgentStep[] = [];
  let rescued: RescuedBookmark[] = [];

  const emit = (step: AgentStep) => {
    steps.push(step);
    onStep?.(step);
  };

  try {
    // === THINK 1 ===
    emit(
      makeStep(
        'think',
        "I need to resurface forgotten bookmarks. First, I'll check what the user is currently interested in to understand their context.",
      ),
    );

    // === ACT 1: Get interests ===
    emit(
      makeStep(
        'act',
        'Fetching recent interests and keywords...',
        'get_recent_interests',
      ),
    );
    const interestsResult = await get_recent_interests();

    if (!interestsResult.success) {
      emit(makeStep('observe', `Error fetching interests: ${interestsResult.error}`));
      return { steps, rescued, error: interestsResult.error };
    }

    const { keywords, rawText, hasInterests } = interestsResult.data;

    // === OBSERVE 1 ===
    if (hasInterests) {
      emit(
        makeStep(
          'observe',
          `Found interests: ${keywords.slice(0, 8).join(', ')}. Good — I can use these to find semantically relevant bookmarks.`,
        ),
      );
    } else {
      emit(
        makeStep(
          'observe',
          "No specific interests set. I'll surface the oldest forgotten bookmarks with general relevance.",
        ),
      );
    }

    // === THINK 2 ===
    const interestQuery = hasInterests ? rawText || keywords.join(' ') : undefined;

    emit(
      makeStep(
        'think',
        hasInterests
          ? `I'll search the bookmark database using vector similarity for: "${keywords
              .slice(0, 4)
              .join(
                ', ',
              )}". This will surface semantically related bookmarks even if titles don't exactly match keywords.`
          : "No interests found. I'll fetch the most recently saved but never revisited bookmarks.",
      ),
    );

    // === ACT 2: Parse bookmarks ===
    emit(
      makeStep(
        'act',
        hasInterests
          ? `Running vector search for bookmarks matching: ${keywords
              .slice(0, 4)
              .join(', ')}`
          : 'Fetching all unviewed bookmarks from database...',
        'parse_bookmarks',
      ),
    );

    const bookmarksResult = await parse_bookmarks(interestQuery);

    if (!bookmarksResult.success) {
      emit(makeStep('observe', `Error fetching bookmarks: ${bookmarksResult.error}`));
      return { steps, rescued, error: bookmarksResult.error };
    }

    const { bookmarks, count } = bookmarksResult.data;

    // === OBSERVE 2 ===
    emit(
      makeStep(
        'observe',
        count === 0
          ? "No unviewed bookmarks found in the database. Make sure you've uploaded your Chrome bookmarks first."
          : `Found ${count} candidate bookmarks${
              hasInterests ? ' matching your interests' : ''
            }. Top matches include: ${bookmarks
              .slice(0, 3)
              .map((b: any) => `"${b.title}"`)
              .join(', ')}. Now I'll rank them for relevance.`,
      ),
    );

    if (count === 0) {
      emit(
        makeStep(
          'final',
          'No bookmarks available to rescue. Please upload your Chrome bookmarks HTML file first.',
        ),
      );
      return { steps, rescued };
    }

    // === THINK 3 ===
    emit(
      makeStep(
        'think',
        `I have ${Math.min(
          count,
          20,
        )} bookmarks to evaluate. I'll use the LLM to deeply reason about which ones are most valuable to resurface right now, considering both relevance to current interests and how long they've been forgotten.`,
      ),
    );

    // === ACT 3: Rank relevance ===
    emit(
      makeStep(
        'act',
        "Asking LLM to rank bookmarks by relevance and generate 'why now' reasoning...",
        'rank_relevance',
      ),
    );

    const rankResult = await rank_relevance(bookmarks, {
      keywords,
      rawText: rawText || keywords.join(' '),
    });

    if (!rankResult.success) {
      emit(makeStep('observe', `Ranking error: ${rankResult.error}`));
      return { steps, rescued, error: rankResult.error };
    }

    rescued = rankResult.data.rescued as RescuedBookmark[];

    // === OBSERVE 3 ===
    emit(
      makeStep(
        'observe',
        `LLM identified ${rescued.length} high-value bookmarks. Top pick: "${
          rescued[0]?.bookmark.title
        }" with relevance score ${rescued[0]?.relevanceScore.toFixed(2)}.`,
      ),
    );

    // === FINAL ===
    const summary = rescued
      .map((r, i) => `${i + 1}. "${r.bookmark.title}" — ${r.reasoning.split('.')[0]}.`)
      .join(' | ');

    emit(
      makeStep(
        'final',
        `Rescued ${rescued.length} forgotten bookmarks worth revisiting now. ${summary}`,
      ),
    );

    return { steps, rescued };
  } catch (err: any) {
    emit(makeStep('observe', `Unexpected agent error: ${err.message}`));
    return { steps, rescued, error: err.message };
  }
}
