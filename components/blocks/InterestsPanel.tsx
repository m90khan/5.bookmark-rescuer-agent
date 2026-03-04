'use client';

import { useState, useEffect } from 'react';
import { Sparkles, Save, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Props {
  onInterestsSaved: (keywords: string[]) => void;
}

export default function InterestsPanel({ onInterestsSaved }: Props) {
  const [text, setText] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/interests')
      .then((r) => r.json())
      .then((data) => {
        if (data.rawText) setText(data.rawText);
        if (data.keywords?.length) setKeywords(data.keywords);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/interests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: text }),
      });
      const data = await res.json();
      setKeywords(data.keywords ?? []);
      onInterestsSaved(data.keywords ?? []);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className='border-stone-800 bg-stone-950/50'>
      <CardContent className='p-6'>
        <div className='flex items-start gap-4'>
          <div className='p-2 rounded-lg bg-violet-900/20'>
            <Sparkles className='w-5 h-5 text-violet-400' />
          </div>
          <div className='flex-1 min-w-0'>
            <h3 className='text-sm font-semibold text-stone-200 mb-1'>
              Current Interests
            </h3>
            <p className='text-xs text-stone-500 mb-3'>
              What are you thinking about lately? Topics, projects, questions — anything.
            </p>

            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='e.g. AI agents, ReAct loops, building side projects, learning Rust, electric vehicles, productivity systems...'
              className='min-h-[80px] bg-stone-900 border-stone-800 text-stone-200 placeholder:text-stone-600 text-sm resize-none focus:border-violet-600'
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSave();
              }}
            />

            <div className='flex items-center justify-between mt-3'>
              <div className='flex flex-wrap gap-1 flex-1 mr-2'>
                {keywords.slice(0, 8).map((k) => (
                  <Badge
                    key={k}
                    variant='outline'
                    className='text-xs border-violet-800/50 text-violet-400 bg-violet-900/10'
                  >
                    {k}
                  </Badge>
                ))}
              </div>
              <Button
                size='sm'
                onClick={handleSave}
                disabled={saving || !text.trim()}
                className={`shrink-0 text-xs ${
                  saved
                    ? 'bg-emerald-700 hover:bg-emerald-700'
                    : 'bg-violet-700 hover:bg-violet-600'
                }`}
              >
                {saving ? (
                  <RefreshCw className='w-3 h-3 animate-spin mr-1' />
                ) : (
                  <Save className='w-3 h-3 mr-1' />
                )}
                {saved ? 'Saved!' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
