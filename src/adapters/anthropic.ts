import Anthropic from '@anthropic-ai/sdk';
import { BaseAdapter, type CompletionOptions } from './base.js';

export interface AnthropicAdapterConfig {
  apiKey: string;
  model?: string;
}

export class AnthropicAdapter extends BaseAdapter {
  readonly provider = 'anthropic';
  readonly modelId: string;

  private client: Anthropic;

  constructor(config: AnthropicAdapterConfig) {
    super();
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.modelId = config.model ?? 'claude-3-5-haiku-20241022';
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const systemPrompt = this.getSystemPrompt(options);

    const response = await this.client.messages.create({
      model: this.modelId,
      max_tokens: this.getMaxTokens(options),
      temperature: this.getTemperature(options),
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    const firstContent = response.content[0];
    if (firstContent.type === 'text') {
      return firstContent.text;
    }

    throw new Error('Unexpected response type from Anthropic API');
  }

  async *stream(prompt: string, options?: CompletionOptions): AsyncIterable<string> {
    const systemPrompt = this.getSystemPrompt(options);

    const stream = await this.client.messages.create({
      model: this.modelId,
      max_tokens: this.getMaxTokens(options),
      temperature: this.getTemperature(options),
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      stream: true,
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        yield event.delta.text;
      }
    }
  }
}
