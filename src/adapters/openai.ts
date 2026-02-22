import OpenAI from 'openai';
import { BaseAdapter, type CompletionOptions } from './base.js';

export interface OpenAIAdapterConfig {
  apiKey: string;
  model?: string;
  baseURL?: string;
}

export class OpenAIAdapter extends BaseAdapter {
  readonly provider = 'openai';
  readonly modelId: string;

  private client: OpenAI;

  constructor(config: OpenAIAdapterConfig) {
    super();
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    });
    this.modelId = config.model ?? 'gpt-4o-mini';
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const systemPrompt = this.getSystemPrompt(options);
    const messages: OpenAI.ChatCompletionMessageParam[] = [];

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await this.client.chat.completions.create({
      model: this.modelId,
      max_tokens: this.getMaxTokens(options),
      temperature: this.getTemperature(options),
      messages,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error('No response content from OpenAI API');
    }

    return content;
  }

  async *stream(prompt: string, options?: CompletionOptions): AsyncIterable<string> {
    const systemPrompt = this.getSystemPrompt(options);
    const messages: OpenAI.ChatCompletionMessageParam[] = [];

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const stream = await this.client.chat.completions.create({
      model: this.modelId,
      max_tokens: this.getMaxTokens(options),
      temperature: this.getTemperature(options),
      messages,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  }
}
