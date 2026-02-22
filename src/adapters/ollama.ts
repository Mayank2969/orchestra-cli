import { BaseAdapter, type CompletionOptions } from './base.js';

export interface OllamaAdapterConfig {
  model?: string;
  baseURL?: string;
}

interface OllamaGenerateResponse {
  model: string;
  response: string;
  done: boolean;
}

export class OllamaAdapter extends BaseAdapter {
  readonly provider = 'ollama';
  readonly modelId: string;

  private baseURL: string;

  constructor(config: OllamaAdapterConfig = {}) {
    super();
    this.modelId = config.model ?? 'llama3.2';
    this.baseURL = config.baseURL ?? 'http://localhost:11434';
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const systemPrompt = this.getSystemPrompt(options);
    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;

    const response = await fetch(`${this.baseURL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.modelId,
        prompt: fullPrompt,
        stream: false,
        options: {
          temperature: this.getTemperature(options),
          num_predict: this.getMaxTokens(options),
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data = (await response.json()) as OllamaGenerateResponse;
    return data.response;
  }

  async *stream(prompt: string, options?: CompletionOptions): AsyncIterable<string> {
    const systemPrompt = this.getSystemPrompt(options);
    const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;

    const response = await fetch(`${this.baseURL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.modelId,
        prompt: fullPrompt,
        stream: true,
        options: {
          temperature: this.getTemperature(options),
          num_predict: this.getMaxTokens(options),
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    if (!response.body) {
      throw new Error('No response body from Ollama API');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter((line) => line.trim());

      for (const line of lines) {
        try {
          const json = JSON.parse(line) as OllamaGenerateResponse;
          if (json.response) {
            yield json.response;
          }
          if (json.done) {
            return;
          }
        } catch {
          // Ignore JSON parse errors
        }
      }
    }
  }
}
