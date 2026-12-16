// Connection check: asks one cheap free-tier model on Vercel AI Gateway to say hello.
// Run with: node --env-file=.env.local scripts/check-ai-gateway.mjs
import { generateText } from 'ai';

const result = await generateText({
  model: 'nvidia/nemotron-3.5-lightning-free',
  prompt: 'Say hello in one short sentence.',
  maxOutputTokens: 2000,
});

console.log('text:', JSON.stringify(result.text));
console.log('finishReason:', result.finishReason);
console.log('usage:', JSON.stringify(result.usage));
console.log('content types:', result.content.map((c) => c.type).join(', '));
