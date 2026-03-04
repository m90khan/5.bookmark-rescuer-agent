'use client';

import { useState, useEffect, useCallback } from 'react';
import { BookMarked, Play, RotateCcw, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import BookmarkUpload from '@/components/blocks/BookmarkUpload';
import InterestsPanel from '@/components/blocks/InterestsPanel';
import AgentLog from '@/components/blocks/AgentLog';
import { AgentStep, RescuedBookmark } from '@/types';
import RescuedCards from '@/components/blocks/RescueCards';

export default function Home() {
  const [bookmarkCount, setBookmarkCount] = useState(0);
  const [interests, setInterests] = useState<string[]>([]);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [rescued, setRescued] = useState<RescuedBookmark[]>([]);
  const [agentStatus, setAgentStatus] = useState<'idle' | 'running' | 'done' | 'error'>(
    'idle',
  );
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [agentError, setAgentError] = useState('');

  // Check counts & Ollama health on load
  useEffect(() => {
    fetch('/api/bookmarks')
      .then((r) => r.json())
      .then((d) => setBookmarkCount(d.count ?? 0))
      .catch(() => {});

    fetch('/api/interests')
      .then((r) => r.json())
      .then((d) => {
        if (d.keywords?.length) setInterests(d.keywords);
      })
      .catch(() => {});

    // Check Ollama via a simple fetch
    fetch('http://localhost:11434/api/tags')
      .then((r) => setOllamaOnline(r.ok))
      .catch(() => setOllamaOnline(false));
  }, []);

  const runAgent = useCallback(async () => {
    setAgentStatus('running');
    setAgentSteps([]);
    setRescued([]);
    setAgentError('');

    try {
      const response = await fetch('/api/agent', { method: 'POST' });
      if (!response.body) throw new Error('No response body');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value);
        const lines = text.split('\n').filter((l) => l.startsWith('data: '));

        for (const line of lines) {
          try {
            const data = JSON.parse(line.slice(6));

            if (data.type === 'step') {
              setAgentSteps((prev) => [...prev, data.step]);
            } else if (data.type === 'complete') {
              setRescued(data.rescued ?? []);
              setAgentStatus(data.error ? 'error' : 'done');
              if (data.error) setAgentError(data.error);
            } else if (data.type === 'error') {
              setAgentError(data.message);
              setAgentStatus('error');
            }
          } catch {}
        }
      }
    } catch (err: any) {
      setAgentError(err.message);
      setAgentStatus('error');
    }
  }, []);

  const reset = () => {
    setAgentSteps([]);
    setRescued([]);
    setAgentStatus('idle');
    setAgentError('');
  };

  const canRun = bookmarkCount > 0 && agentStatus !== 'running';

  return (
    <div className='min-h-screen bg-[#080808]'>
      {/* Header */}
      <header className='border-b border-stone-900 bg-stone-950/80 backdrop-blur sticky top-0 z-10'>
        <div className='max-w-3xl mx-auto px-6 py-4 flex items-center justify-between'>
          <div className='flex items-center gap-3'>
            <div className='p-1.5 rounded-lg bg-amber-900/30 border border-amber-800/30'>
              <BookMarked className='w-5 h-5 text-amber-400' />
            </div>
            <div>
              <h1
                className='text-base font-semibold text-stone-100 tracking-tight'
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Bookmark Rescuer
              </h1>
              <p className='text-[10px] text-stone-600 font-mono'>
                local · private · intelligent
              </p>
            </div>
          </div>

          <div className='flex items-center gap-3'>
            {/* Ollama status */}
            <div className='flex items-center gap-1.5 text-xs'>
              {ollamaOnline === null ? (
                <div className='w-1.5 h-1.5 rounded-full bg-stone-600 animate-pulse' />
              ) : ollamaOnline ? (
                <>
                  <div className='w-1.5 h-1.5 rounded-full bg-emerald-500' />
                  <span className='text-stone-500 hidden sm:block'>ollama</span>
                </>
              ) : (
                <>
                  <div className='w-1.5 h-1.5 rounded-full bg-red-500' />
                  <span className='text-red-500/70 hidden sm:block'>ollama offline</span>
                </>
              )}
            </div>

            {/* DB count */}
            {bookmarkCount > 0 && (
              <div className='flex items-center gap-1 text-xs text-stone-500'>
                <Database className='w-3 h-3' />
                <span>{bookmarkCount}</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className='max-w-3xl mx-auto px-6 py-8 space-y-6'>
        {/* Setup section */}
        <div className='space-y-3'>
          <p
            className='text-2xl text-stone-300 font-light leading-tight'
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Rediscover what you <em className='text-amber-400'>meant to read.</em>
          </p>
          <p className='text-xs text-stone-600'>
            Upload your Chrome bookmarks once. Set your current interests. The agent finds
            the ones worth revisiting — right now.
          </p>
        </div>

        <div className='grid gap-3 sm:grid-cols-1'>
          <BookmarkUpload
            bookmarkCount={bookmarkCount}
            onUploadComplete={(count) => setBookmarkCount(count)}
          />
          <InterestsPanel onInterestsSaved={setInterests} />
        </div>

        <Separator className='bg-stone-900' />

        {/* Run agent */}
        <div className='flex items-center gap-3'>
          <Button
            onClick={agentStatus === 'done' || agentStatus === 'error' ? reset : runAgent}
            disabled={!canRun}
            size='lg'
            className={`font-mono text-sm h-10 px-6 ${
              agentStatus === 'done' || agentStatus === 'error'
                ? 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                : 'bg-amber-700 hover:bg-amber-600 text-white'
            }`}
          >
            {agentStatus === 'running' ? (
              <>
                <div className='w-3 h-3 rounded-full bg-amber-300 animate-pulse mr-2' />
                Agent running...
              </>
            ) : agentStatus === 'done' ? (
              <>
                <RotateCcw className='w-4 h-4 mr-2' />
                Run again
              </>
            ) : agentStatus === 'error' ? (
              <>
                <RotateCcw className='w-4 h-4 mr-2' />
                Retry
              </>
            ) : (
              <>
                <Play className='w-4 h-4 mr-2' />
                Rescue bookmarks
              </>
            )}
          </Button>

          {!canRun && agentStatus === 'idle' && (
            <p className='text-xs text-stone-600'>
              {bookmarkCount === 0 ? 'Upload bookmarks first' : ''}
            </p>
          )}
        </div>

        {/* Agent log */}
        <AgentLog steps={agentSteps} isRunning={agentStatus === 'running'} />

        {/* Error */}
        {agentError && (
          <div className='rounded-lg border border-red-900/50 bg-red-900/10 p-4 text-xs text-red-400'>
            <strong>Error:</strong> {agentError}
          </div>
        )}

        {/* Results */}
        {rescued.length > 0 && (
          <>
            <Separator className='bg-stone-900' />
            <RescuedCards rescued={rescued} onMarkViewed={() => {}} />
          </>
        )}

        {/* Empty done state */}
        {agentStatus === 'done' && rescued.length === 0 && !agentError && (
          <div className='text-center py-8 text-stone-600 text-sm'>
            No matching bookmarks found. Try adding more interests or uploading more
            bookmarks.
          </div>
        )}
      </main>

      <footer className='text-center py-8 text-[10px] text-stone-800 font-mono'>
        all data stays local — ollama + supabase self-hosted
      </footer>
    </div>
  );
}
