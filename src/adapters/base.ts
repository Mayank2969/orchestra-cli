export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
}

export interface OrchestratorAdapter {
  complete(prompt: string, options?: CompletionOptions): Promise<string>;
  stream(prompt: string, options?: CompletionOptions): AsyncIterable<string>;
  readonly modelId: string;
  readonly provider: string;
}

export abstract class BaseAdapter implements OrchestratorAdapter {
  abstract readonly modelId: string;
  abstract readonly provider: string;

  abstract complete(prompt: string, options?: CompletionOptions): Promise<string>;
  abstract stream(prompt: string, options?: CompletionOptions): AsyncIterable<string>;

  protected getMaxTokens(options?: CompletionOptions): number {
    return options?.maxTokens ?? 4096;
  }

  protected getTemperature(options?: CompletionOptions): number {
    return options?.temperature ?? 0.7;
  }

  protected getSystemPrompt(options?: CompletionOptions): string | undefined {
    return options?.systemPrompt;
  }
}
