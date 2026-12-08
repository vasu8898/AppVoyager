import 'server-only';
import { aiConfig } from '@/server/env';
import { AppError } from '@/server/http/errors';

export interface JsonGenerationRequest {
  system: string;
  user: string;
  /** JSON Schema describing the expected object. */
  schema: Record<string, unknown>;
  schemaName: string;
  maxTokens?: number;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  generateJson(request: JsonGenerationRequest): Promise<unknown>;
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    throw new AppError(
      'upstream_error',
      `AI provider unreachable: ${error instanceof Error ? error.message : 'error'}`,
    );
  }
  const text = await response.text();
  if (!response.ok) {
    // Never echo the request (it contains the key in headers) — only the provider's message.
    let detail = text.slice(0, 300);
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } };
      detail = parsed.error?.message ?? detail;
    } catch {}
    throw new AppError('upstream_error', `AI provider error ${response.status}: ${detail}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError('upstream_error', 'AI provider returned invalid JSON');
  }
}

/** OpenAI Chat Completions API, or any compatible endpoint (set AI_BASE_URL). */
export class OpenAICompatibleProvider implements AiProvider {
  readonly name = 'openai';
  constructor(
    private readonly apiKey: string,
    readonly model: string,
    private readonly baseUrl = 'https://api.openai.com/v1',
    private readonly timeoutMs = 90_000,
  ) {}

  async generateJson(req: JsonGenerationRequest): Promise<unknown> {
    const data = (await postJson(
      `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      { authorization: `Bearer ${this.apiKey}` },
      {
        model: this.model,
        messages: [
          { role: 'system', content: req.system },
          { role: 'user', content: req.user },
        ],
        response_format: {
          type: 'json_schema',
          json_schema: { name: req.schemaName, schema: req.schema, strict: false },
        },
        max_completion_tokens: req.maxTokens ?? 4000,
      },
      this.timeoutMs,
    )) as { choices?: { message?: { content?: string; refusal?: string } }[] };
    const message = data.choices?.[0]?.message;
    if (message?.refusal) throw new AppError('upstream_error', `AI refused: ${message.refusal}`);
    if (!message?.content) throw new AppError('upstream_error', 'AI returned no content');
    try {
      return JSON.parse(message.content) as unknown;
    } catch {
      throw new AppError('upstream_error', 'AI output was not valid JSON');
    }
  }
}

/** Anthropic Messages API. A forced tool call gives reliably structured JSON. */
export class AnthropicProvider implements AiProvider {
  readonly name = 'anthropic';
  constructor(
    private readonly apiKey: string,
    readonly model: string,
    private readonly baseUrl = 'https://api.anthropic.com/v1',
    private readonly timeoutMs = 90_000,
  ) {}

  async generateJson(req: JsonGenerationRequest): Promise<unknown> {
    const data = (await postJson(
      `${this.baseUrl.replace(/\/+$/, '')}/messages`,
      { 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01' },
      {
        model: this.model,
        max_tokens: req.maxTokens ?? 4000,
        system: req.system,
        messages: [{ role: 'user', content: req.user }],
        tools: [
          {
            name: req.schemaName,
            description: 'Return the structured result.',
            input_schema: req.schema,
          },
        ],
        tool_choice: { type: 'tool', name: req.schemaName },
      },
      this.timeoutMs,
    )) as { content?: { type: string; name?: string; input?: unknown }[] };
    const call = data.content?.find((c) => c.type === 'tool_use' && c.name === req.schemaName);
    if (!call?.input) throw new AppError('upstream_error', 'AI returned no structured result');
    return call.input;
  }
}

let override: AiProvider | null = null;

/** Tests inject a fake provider here. */
export function setAiProviderForTests(provider: AiProvider | null) {
  override = provider;
}

export function getAiProvider(): AiProvider {
  if (override) return override;
  const config = aiConfig();
  if (!config.enabled || !config.apiKey) {
    throw new AppError(
      'not_configured',
      'AI content generation is not configured (set AI_PROVIDER and AI_API_KEY)',
    );
  }
  if (config.provider === 'anthropic') {
    return new AnthropicProvider(
      config.apiKey,
      config.model ?? 'claude-sonnet-5-5',
      config.baseUrl ?? undefined,
      config.timeoutMs,
    );
  }
  if (!config.model) {
    throw new AppError(
      'not_configured',
      'Set AI_MODEL to the model your OpenAI-compatible provider should use',
    );
  }
  return new OpenAICompatibleProvider(
    config.apiKey,
    config.model,
    config.baseUrl ?? undefined,
    config.timeoutMs,
  );
}

export function isAiAvailable(): boolean {
  return override !== null || aiConfig().enabled;
}
