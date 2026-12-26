// Any provider with an OpenAI-compatible chat endpoint works. Change the
// provider with environment variables, not code.
export interface Msg { role: 'system' | 'user' | 'assistant'; content: string }
export interface Llm { chat(messages: Msg[]): Promise<string> }

export function llmFromEnv(env: Record<string, string | undefined>): Llm | null {
  const key = env.AI_PROVIDER_API_KEY, model = env.AI_MODEL, base = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  if (!key || !model) return null;
  return {
    async chat(messages) {
      const r = await fetch(`${base}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(25_000), headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model, messages }) });
      if (!r.ok) throw new Error(`AI provider returned ${r.status}`);
      const text = ((await r.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error('AI provider returned nothing');
      return text;
    },
  };
}
