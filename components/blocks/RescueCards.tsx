'use client';

import { useState } from 'react';
import { ExternalLink, Check, Clock, Folder, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RescuedBookmark } from '@/types';
import { formatBookmarkAge } from '@/lib/agent/bookmarks-parser';

interface Props {
  rescued: RescuedBookmark[];
  onMarkViewed: (url: string) => void;
}

export default function RescuedCards({ rescued, onMarkViewed }: Props) {
  const [viewed, setViewed] = useState<Set<string>>(new Set());
  const [marking, setMarking] = useState<string | null>(null);

  const handleOpen = async (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');

    if (!viewed.has(url)) {
      setMarking(url);
      try {
        await fetch('/api/mark-viewed', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        setViewed((prev) => new Set([...prev, url]));
        onMarkViewed(url);
      } finally {
        setMarking(null);
      }
    }
  };

  if (rescued.length === 0) return null;

  return (
    <div className='space-y-4'>
      <div className='flex items-center gap-2'>
        <Zap className='w-4 h-4 text-amber-400' />
        <h2 className='text-sm font-semibold text-stone-200'>Rescued Bookmarks</h2>
        <Badge className='bg-amber-900/40 text-amber-400 border-amber-800 text-xs'>
          {rescued.length} found
        </Badge>
      </div>

      <div className='grid gap-3'>
        {rescued.map((item, i) => {
          const isViewed = viewed.has(item.bookmark.url);
          const isMarking = marking === item.bookmark.url;
          const scorePercent = Math.round(item.relevanceScore * 100);

          return (
            <div
              key={item.bookmark.id}
              className={`group relative rounded-xl border p-5 transition-all duration-200 ${
                isViewed
                  ? 'border-stone-800 bg-stone-950/30 opacity-60'
                  : 'border-stone-800 bg-stone-950 hover:border-amber-800/50 hover:bg-stone-900/80'
              }`}
            >
              {/* Rank indicator */}
              <div className='absolute -left-px top-4 bottom-4 w-0.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-800 opacity-60' />

              <div className='flex items-start justify-between gap-4'>
                <div className='flex-1 min-w-0'>
                  {/* Title row */}
                  <div className='flex items-start gap-2 mb-2'>
                    <span className='text-xs text-stone-600 font-mono mt-0.5 shrink-0'>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <h3 className='text-sm font-semibold text-stone-100 leading-snug line-clamp-2'>
                      {item.bookmark.title}
                    </h3>
                  </div>

                  {/* Meta row */}
                  <div className='flex flex-wrap items-center gap-2 mb-3 ml-6'>
                    {item.bookmark.addDate && (
                      <span className='flex items-center gap-1 text-xs text-stone-500'>
                        <Clock className='w-3 h-3' />
                        Saved {formatBookmarkAge(item.bookmark.addDate)}
                      </span>
                    )}
                    {item.bookmark.folder && (
                      <span className='flex items-center gap-1 text-xs text-stone-600'>
                        <Folder className='w-3 h-3' />
                        {item.bookmark.folder}
                      </span>
                    )}
                    {/* Relevance bar */}
                    <div className='flex items-center gap-1.5'>
                      <div className='w-16 h-1 rounded-full bg-stone-800 overflow-hidden'>
                        <div
                          className='h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400'
                          style={{ width: `${scorePercent}%` }}
                        />
                      </div>
                      <span className='text-[10px] text-amber-600 font-mono'>
                        {scorePercent}%
                      </span>
                    </div>
                  </div>

                  {/* Reasoning */}
                  <p className='text-xs text-stone-400 leading-relaxed ml-6 mb-3'>
                    {item.reasoning}
                  </p>

                  {/* Matched interests */}
                  {item.matchedInterests.length > 0 && (
                    <div className='flex flex-wrap gap-1 ml-6'>
                      {item.matchedInterests.map((k) => (
                        <Badge
                          key={k}
                          variant='outline'
                          className='text-[10px] border-amber-900/50 text-amber-600/80 bg-amber-900/10 py-0'
                        >
                          {k}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action */}
                <div className='shrink-0 flex flex-col items-end gap-2'>
                  <Button
                    size='sm'
                    onClick={() => handleOpen(item.bookmark.url)}
                    disabled={isMarking}
                    className={`text-xs h-8 ${
                      isViewed
                        ? 'bg-stone-800 text-stone-500'
                        : 'bg-amber-700 hover:bg-amber-600 text-white'
                    }`}
                  >
                    {isViewed ? (
                      <>
                        <Check className='w-3 h-3 mr-1' />
                        Opened
                      </>
                    ) : (
                      <>
                        <ExternalLink className='w-3 h-3 mr-1' />
                        Open
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* URL */}
              <p className='text-[10px] text-stone-700 truncate ml-6 mt-1'>
                {item.bookmark.url}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
