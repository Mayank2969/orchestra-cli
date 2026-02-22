import { BaseAdapter, type CompletionOptions } from './base.js';

export interface MockAdapterOptions {
  modelId?: string;
  defaultResponse?: string;
}

interface MockCall {
  prompt: string;
  options?: CompletionOptions;
}

export class MockAdapter extends BaseAdapter {
  readonly modelId: string;
  readonly provider = 'mock';

  private response: string;
  private streamResponse: string[] = [];
  private lastCall: MockCall | null = null;

  constructor(options?: MockAdapterOptions) {
    super();
    this.modelId = options?.modelId || 'mock-model';
    this.response = options?.defaultResponse || 'Mock response';
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    this.lastCall = { prompt, options };
    return this.response;
  }

  async *stream(prompt: string, options?: CompletionOptions): AsyncIterable<string> {
    this.lastCall = { prompt, options };

    if (this.streamResponse.length > 0) {
      for (const chunk of this.streamResponse) {
        yield chunk;
      }
    } else {
      for (const char of this.response) {
        yield char;
        await new Promise((resolve) => setTimeout(resolve, 1));
      }
    }
  }

  setResponse(response: string): void {
    this.response = response;
  }

  setStreamResponse(chunks: string[]): void {
    this.streamResponse = chunks;
  }

  getLastCall(): MockCall | null {
    return this.lastCall;
  }

  reset(): void {
    this.lastCall = null;
    this.response = 'Mock response';
    this.streamResponse = [];
  }
}
