'use client';
import { useState, useCallback } from 'react';
import { Upload, BookOpen, CheckCircle, Loader2, AlertCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface Props {
  bookmarkCount: number;
  onUploadComplete: (count: number) => void;
}

export default function BookmarkUpload({ bookmarkCount, onUploadComplete }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [lastCount, setLastCount] = useState<number | null>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.endsWith('.html') && !file.name.endsWith('.htm')) {
        setError("Please upload Chrome's bookmarks HTML export file.");
        return;
      }

      setUploading(true);
      setError('');
      setProgress('Parsing bookmarks...');

      try {
        const formData = new FormData();
        formData.append('file', file);

        setProgress('Generating embeddings (this may take a minute)...');
        const res = await fetch('/api/bookmarks', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();

        if (!res.ok) throw new Error(data.error || 'Upload failed');

        setLastCount(data.count);
        setProgress(`✓ ${data.count} bookmarks indexed`);
        onUploadComplete(data.count);
      } catch (err: any) {
        setError(err.message);
        setProgress('');
      } finally {
        setUploading(false);
      }
    },
    [onUploadComplete],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  return (
    <Card className='border-dashed border-2 border-amber-800/30 bg-stone-950/50'>
      <CardContent className='p-6'>
        <div className='flex items-start gap-4'>
          <div className='p-2 rounded-lg bg-amber-900/20'>
            <BookOpen className='w-5 h-5 text-amber-500' />
          </div>
          <div className='flex-1 min-w-0'>
            <div className='flex items-center gap-2 mb-1'>
              <h3 className='text-sm font-semibold text-stone-200'>Chrome Bookmarks</h3>
              {bookmarkCount > 0 && (
                <Badge
                  variant='outline'
                  className='text-xs border-amber-800 text-amber-400'
                >
                  {bookmarkCount} indexed
                </Badge>
              )}
            </div>
            <p className='text-xs text-stone-500 mb-3'>
              Export from Chrome:{' '}
              <code className='text-amber-600'>
                Bookmarks Manager → ⋮ → Export bookmarks
              </code>
            </p>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`relative border rounded-lg p-4 text-center transition-all cursor-pointer ${
                dragging
                  ? 'border-amber-500 bg-amber-900/10'
                  : 'border-stone-800 hover:border-stone-600'
              }`}
              onClick={() => document.getElementById('bookmark-file')?.click()}
            >
              <input
                id='bookmark-file'
                type='file'
                accept='.html,.htm'
                className='hidden'
                onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              {uploading ? (
                <div className='flex items-center justify-center gap-2 text-amber-400'>
                  <Loader2 className='w-4 h-4 animate-spin' />
                  <span className='text-xs'>{progress}</span>
                </div>
              ) : lastCount ? (
                <div className='flex items-center justify-center gap-2 text-emerald-400'>
                  <CheckCircle className='w-4 h-4' />
                  <span className='text-xs'>{progress}</span>
                </div>
              ) : (
                <div className='flex items-center justify-center gap-2 text-stone-500'>
                  <Upload className='w-4 h-4' />
                  <span className='text-xs'>
                    Drop bookmarks.html here or click to browse
                  </span>
                </div>
              )}
            </div>

            {error && (
              <div className='mt-2 flex items-center gap-1 text-xs text-red-400'>
                <AlertCircle className='w-3 h-3' />
                {error}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
