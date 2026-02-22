import { GoogleGenerativeAI } from '@google/generative-ai';
import { BaseAdapter, type CompletionOptions } from './base.js';

export interface GeminiAdapterConfig {
  apiKey: string;
  model?: string;
}

export class GeminiAdapter extends BaseAdapter {
  readonly provider = 'gemini';
  readonly modelId: string;

  private client: GoogleGenerativeAI;

  constructor(config: GeminiAdapterConfig) {
    super();
    this.client = new GoogleGenerativeAI(config.apiKey);
    this.modelId = config.model ?? 'gemini-2.0-flash-exp';
  }

  async complete(prompt: string, options?: CompletionOptions): Promise<string> {
    const model = this.client.getGenerativeModel({
      model: this.modelId,
      systemInstruction: this.getSystemPrompt(options),
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: this.getMaxTokens(options),
        temperature: this.getTemperature(options),
      },
    });

    const response = result.response;
    const text = response.text();

    if (!text) {
      throw new Error('No response content from Gemini API');
    }

    return text;
  }

  async *stream(prompt: string, options?: CompletionOptions): AsyncIterable<string> {
    const model = this.client.getGenerativeModel({
      model: this.modelId,
      systemInstruction: this.getSystemPrompt(options),
    });

    const result = await model.generateContentStream({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: this.getMaxTokens(options),
        temperature: this.getTemperature(options),
      },
    });

    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) {
        yield text;
      }
    }
  }
}
