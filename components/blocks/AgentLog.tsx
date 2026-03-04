'use client';

import { useEffect, useRef } from 'react';
import { Brain, Zap, Eye, Flag, Loader2 } from 'lucide-react';
import { AgentStep } from '@/types';

interface Props {
  steps: AgentStep[];
  isRunning: boolean;
}

const stepConfig = {
  think: {
    icon: Brain,
    label: 'THINK',
    color: 'text-amber-400',
    bg: 'bg-amber-900/20',
    border: 'border-amber-800/40',
  },
  act: {
    icon: Zap,
    label: 'ACT',
    color: 'text-blue-400',
    bg: 'bg-blue-900/20',
    border: 'border-blue-800/40',
  },
  observe: {
    icon: Eye,
    label: 'OBSERVE',
    color: 'text-emerald-400',
    bg: 'bg-emerald-900/20',
    border: 'border-emerald-800/40',
  },
  final: {
    icon: Flag,
    label: 'FINAL',
    color: 'text-violet-400',
    bg: 'bg-violet-900/20',
    border: 'border-violet-800/40',
  },
};

export default function AgentLog({ steps, isRunning }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [steps]);

  if (steps.length === 0 && !isRunning) return null;

  return (
    <div className='rounded-xl border border-stone-800 bg-stone-950/80 overflow-hidden'>
      <div className='flex items-center gap-2 px-4 py-3 border-b border-stone-800 bg-stone-900/50'>
        <div className='flex gap-1'>
          <div className='w-2.5 h-2.5 rounded-full bg-red-500/60' />
          <div className='w-2.5 h-2.5 rounded-full bg-yellow-500/60' />
          <div className='w-2.5 h-2.5 rounded-full bg-green-500/60' />
        </div>
        <span className='text-xs text-stone-500 font-mono ml-1'>
          agent.log — ReAct Loop
        </span>
        {isRunning && <Loader2 className='w-3 h-3 animate-spin text-amber-400 ml-auto' />}
      </div>

      <div className='p-4 space-y-3 max-h-80 overflow-y-auto font-mono text-xs'>
        {steps.map((step, i) => {
          const cfg = stepConfig[step.type];
          const Icon = cfg.icon;

          return (
            <div
              key={i}
              className={`flex gap-3 p-3 rounded-lg border ${cfg.bg} ${cfg.border} animate-in fade-in slide-in-from-bottom-1 duration-300`}
            >
              <div className={`shrink-0 mt-0.5 ${cfg.color}`}>
                <Icon className='w-3.5 h-3.5' />
              </div>
              <div className='min-w-0'>
                <span
                  className={`text-[10px] font-bold tracking-widest ${cfg.color} mr-2`}
                >
                  {cfg.label}
                </span>
                {step.tool && (
                  <span className='text-[10px] text-stone-600 mr-2'>[{step.tool}]</span>
                )}
                <span className='text-stone-300 leading-relaxed break-words'>
                  {step.content}
                </span>
              </div>
            </div>
          );
        })}

        {isRunning && steps.length === 0 && (
          <div className='flex items-center gap-2 text-stone-500'>
            <Loader2 className='w-3 h-3 animate-spin' />
            <span>Initializing agent...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
