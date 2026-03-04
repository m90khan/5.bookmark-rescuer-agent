import { NextRequest } from 'next/server';
import { AgentStep } from '@/types';
import { runBookmarkRescuerAgent } from '@/lib/agent/agent';

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const result = await runBookmarkRescuerAgent((step: AgentStep) => {
          send({ type: 'step', step });
        });

        send({
          type: 'complete',
          rescued: result.rescued,
          error: result.error,
        });
      } catch (err: any) {
        send({ type: 'error', message: err.message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
