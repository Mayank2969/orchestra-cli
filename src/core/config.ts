import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { withFileLock } from '../utils/file-lock.js';

export const OrchestratorModelConfigSchema = z.object({
  provider: z.enum(['anthropic', 'openai', 'gemini', 'ollama']),
  model: z.string(),
  api_key_env: z.string(),
  base_url: z.string().optional(),
});

export const ConfigSchema = z.object({
  orch_model: OrchestratorModelConfigSchema,
  chatbot_guard: z.enum(['strict', 'warn', 'off']).default('warn'),
  max_parallel_agents: z.number().int().positive().default(3),
  template: z.string().default('default'),
  agent_timeout_ms: z.number().int().positive().default(120000),
  skills_pattern_threshold: z.number().int().positive().default(3),
  rag_top_k: z.number().int().positive().default(3),
});

export type OrchestratorModelConfig = z.infer<typeof OrchestratorModelConfigSchema>;
export type Config = z.infer<typeof ConfigSchema>;

export const DEFAULT_CONFIG: Config = {
  orch_model: {
    provider: 'anthropic',
    model: 'claude-3-5-haiku-20241022',
    api_key_env: 'ANTHROPIC_API_KEY',
  },
  chatbot_guard: 'warn',
  max_parallel_agents: 3,
  template: 'default',
  agent_timeout_ms: 120000,
  skills_pattern_threshold: 3,
  rag_top_k: 3,
};

export class ConfigManager {
  private readonly configPath: string;
  private cachedConfig: Config | null = null;

  constructor(projectRoot: string = process.cwd()) {
    this.configPath = path.join(projectRoot, '.orchestra', 'config.json');
  }

  async exists(): Promise<boolean> {
    try {
      await fs.access(this.configPath);
      return true;
    } catch {
      return false;
    }
  }

  async load(): Promise<Config> {
    if (this.cachedConfig) {
      return this.cachedConfig;
    }

    try {
      const content = await fs.readFile(this.configPath, 'utf-8');
      const json = JSON.parse(content);
      this.cachedConfig = ConfigSchema.parse(json);
      return this.cachedConfig;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(
          `Configuration file not found at ${this.configPath}. Run 'orch init' first.`
        );
      }
      if (error instanceof z.ZodError) {
        throw new Error(`Invalid configuration: ${error.errors.map((e) => e.message).join(', ')}`);
      }
      throw error;
    }
  }

  async save(config: Config): Promise<void> {
    const validated = ConfigSchema.parse(config);
    await withFileLock(this.configPath, async () => {
      await fs.mkdir(path.dirname(this.configPath), { recursive: true });
      await fs.writeFile(this.configPath, JSON.stringify(validated, null, 2), 'utf-8');
    });
    this.cachedConfig = validated;
  }

  async get<K extends keyof Config>(key: K): Promise<Config[K]> {
    const config = await this.load();
    return config[key];
  }

  async set<K extends keyof Config>(key: K, value: Config[K]): Promise<void> {
    const config = await this.load();
    config[key] = value;
    await this.save(config);
  }

  async update(partial: Partial<Config>): Promise<void> {
    const config = await this.load();
    const updated = { ...config, ...partial };
    const validated = ConfigSchema.parse(updated);
    await this.save(validated);
  }

  invalidateCache(): void {
    this.cachedConfig = null;
  }
}

export const createConfigManager = (projectRoot?: string): ConfigManager => {
  return new ConfigManager(projectRoot);
};
