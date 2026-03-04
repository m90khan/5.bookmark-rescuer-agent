import ollama from 'ollama';
const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';

export interface OllamaMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function ollamaChat(
  messages: OllamaMessage[],
  model = 'qwen3.5:9b',
  temperature = 0.3,
): Promise<string> {
  try {
    const response = await ollama.chat({
      model,
      messages,
      options: { temperature },
    });

    return response?.message?.content ?? '';
  } catch (err: any) {
    console.error('[ollamaChat] Model:', model);
    console.error('[ollamaChat] Error name:', err?.name);
    console.error('[ollamaChat] Error message:', err?.message);
    console.error('[ollamaChat] Error cause:', err?.cause);
    console.error('[ollamaChat] Full error:', JSON.stringify(err, null, 2));
    throw err;
  }
}

export async function ollamaChatStream(
  messages: OllamaMessage[],
  model = 'qwen3.5:9b',
  onToken?: (token: string) => void,
): Promise<string> {
  const stream = await ollama.chat({
    model,
    messages,
    stream: true,
    options: { temperature: 0.3 },
  });

  let full = '';

  for await (const chunk of stream) {
    if (chunk.done) break;

    const token = chunk?.message?.content ?? '';
    if (!token) continue;

    full += token;
    onToken?.(token);
  }

  return full;
}

export async function checkOllamaHealth(): Promise<boolean> {
  try {
    await ollama.list();
    return true;
  } catch (err) {
    console.error('[checkOllamaHealth] Ollama not reachable');
    return false;
  }
}

// import ollama from 'ollama';

// export interface OllamaMessage {
//   role: 'system' | 'user' | 'assistant';
//   content: string;
// }

// export async function ollamaChat(
//   messages: OllamaMessage[],
//   model = 'qwen3.5:9b',
//   temperature = 0.3,
// ): Promise<string> {
//   try {
//     const response = await ollama.chat({
//       model,
//       messages,
//       options: { temperature },
//     });

//     return response.message.content;
//   } catch (err: any) {
//     console.error('[ollamaChat] Model:', model);
//     console.error('[ollamaChat] Error name:', err?.name);
//     console.error('[ollamaChat] Error message:', err?.message);
//     console.error('[ollamaChat] Error cause:', err?.cause);
//     console.error('[ollamaChat] Full error:', JSON.stringify(err, null, 2));
//     throw err; // re-throw so rank_relevance still catches it upstream
//   }
// }
// export async function ollamaChatStream(
//   messages: OllamaMessage[],
//   model = 'qwen3.5:9b',
//   onToken?: (token: string) => void,
// ): Promise<string> {
//   const stream = await ollama.chat({
//     model,
//     messages,
//     stream: true,
//     options: { temperature: 0.3 },
//   });

//   let full = '';
//   for await (const chunk of stream) {
//     const token = chunk.message.content;
//     full += token;
//     onToken?.(token);
//   }

//   return full;
// }

// export async function checkOllamaHealth(): Promise<boolean> {
//   try {
//     await ollama.list();
//     return true;
//   } catch {
//     return false;
//   }
// }
