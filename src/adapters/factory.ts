import type { OrchestratorModelConfig } from '../core/config.js';
import { AnthropicAdapter } from './anthropic.js';
import type { OrchestratorAdapter } from './base.js';
import { GeminiAdapter } from './gemini.js';
import { OllamaAdapter } from './ollama.js';
import { OpenAIAdapter } from './openai.js';

let singletonAdapter: OrchestratorAdapter | null = null;

export function createAdapter(config: OrchestratorModelConfig): OrchestratorAdapter {
  if (singletonAdapter) {
    return singletonAdapter;
  }

  const apiKey = process.env[config.api_key_env];

  switch (config.provider) {
    case 'anthropic':
      if (!apiKey) {
        throw new Error(`Environment variable ${config.api_key_env} is not set`);
      }
      singletonAdapter = new AnthropicAdapter({
        apiKey,
        model: config.model,
      });
      break;

    case 'openai':
      if (!apiKey) {
        throw new Error(`Environment variable ${config.api_key_env} is not set`);
      }
      singletonAdapter = new OpenAIAdapter({
        apiKey,
        model: config.model,
        baseURL: config.base_url,
      });
      break;

    case 'gemini':
      if (!apiKey) {
        throw new Error(`Environment variable ${config.api_key_env} is not set`);
      }
      singletonAdapter = new GeminiAdapter({
        apiKey,
        model: config.model,
      });
      break;

    case 'ollama':
      singletonAdapter = new OllamaAdapter({
        model: config.model,
        baseURL: config.base_url,
      });
      break;

    default:
      throw new Error(`Unsupported provider: ${config.provider}`);
  }

  return singletonAdapter;
}

export function resetAdapter(): void {
  singletonAdapter = null;
}

export function getAdapter(): OrchestratorAdapter | null {
  return singletonAdapter;
}
