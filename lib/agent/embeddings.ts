// const OLLAMA_BASE = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';

// export async function embedText(text: string): Promise<number[]> {
//   const response = await fetch(`${OLLAMA_BASE}/api/embeddings`, {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({
//       model: 'nomic-embed-text',
//       prompt: text.slice(0, 2000), // Truncate to avoid token limits
//     }),
//   });

//   if (!response.ok) {
//     throw new Error(`Embedding error: ${response.status} ${response.statusText}`);
//   }

//   const data = await response.json();
//   return data.embedding as number[];
// }

// export async function embedBatch(texts: string[], batchSize = 10): Promise<number[][]> {
//   const embeddings: number[][] = [];

//   for (let i = 0; i < texts.length; i += batchSize) {
//     const batch = texts.slice(i, i + batchSize);
//     const results = await Promise.all(batch.map(embedText));
//     embeddings.push(...results);

//     // Small delay to avoid overwhelming Ollama
//     if (i + batchSize < texts.length) {
//       await new Promise((r) => setTimeout(r, 100));
//     }
//   }

//   return embeddings;
// }
import ollama from 'ollama';

export async function embedText(text: string): Promise<number[]> {
  const response = await ollama.embeddings({
    model: 'nomic-embed-text',
    prompt: text.slice(0, 2000),
  });

  return response.embedding;
}

export async function embedBatch(texts: string[], batchSize = 10): Promise<number[][]> {
  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const results = await Promise.all(batch.map(embedText));
    embeddings.push(...results);

    if (i + batchSize < texts.length) {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  return embeddings;
}
