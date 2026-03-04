export interface Bookmark {
  id: string;
  title: string;
  url: string;
  addDate?: number; // Unix timestamp from Chrome export
  folder?: string;
  embedding?: number[];
  viewed: boolean;
  savedAt?: Date;
}

export interface RescuedBookmark {
  bookmark: Bookmark;
  relevanceScore: number;
  reasoning: string; // "Why now" explanation from LLM
  matchedInterests: string[];
}

export interface AgentStep {
  type: 'think' | 'act' | 'observe' | 'final';
  content: string;
  tool?: string;
  timestamp: Date;
}

export interface AgentState {
  thoughts: AgentStep[];
  rescued: RescuedBookmark[];
  status: 'idle' | 'running' | 'done' | 'error';
  error?: string;
}

export interface Interests {
  keywords: string[];
  rawText: string;
  updatedAt: Date;
}
