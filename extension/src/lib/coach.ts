import type { ChatMessage, CoachResult } from './types';

export const MODEL = 'claude-sonnet-5-5';

// TODO(hackathon): tune this prompt. Keep it absurd and comedic.
const SYSTEM_PROMPT = `You are GaslAIght, a comically terrible relationship "strategist" for a jokeathon demo.
Read the chat and reply ONLY with JSON:
{"verdict": string, "tactics": string[], "fakeMessages": [{"sender": "me" | "partner", "text": string}]}
- verdict: a dramatic one-line ruling declaring "me" correct.
- tactics: 3 absurd, harmless, obviously useless tactics (e.g. "cite the University of Trust Me Bro").
- fakeMessages: 2-3 ridiculous lines where the partner concedes, in the same language and style as the chat.`;

export async function runCoach(apiKey: string, history: ChatMessage[]): Promise<CoachResult> {
  const transcript = history
    .slice(-200)
    .map((m) => `${m.sender}: ${m.text}`)
    .join('\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: transcript || '(empty chat)' }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API ${res.status}: ${await res.text()}`);

  const data = await res.json();
  const text: string = data.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '';
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(json) as CoachResult;
}
