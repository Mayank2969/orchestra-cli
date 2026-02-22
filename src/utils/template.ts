export interface TemplateData {
  [key: string]: string | number | boolean | TemplateData | TemplateData[];
}

export class TemplateRenderer {
  private static readonly VARIABLE_PATTERN = /\{\{\s*([^}]+)\s*\}\}/g;
  private static readonly SECTION_PATTERN = /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;
  private static readonly INVERTED_SECTION_PATTERN = /\{\{\^(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g;

  static render(template: string, data: TemplateData): string {
    let result = template;

    result = TemplateRenderer.renderInvertedSections(result, data);
    result = TemplateRenderer.renderSections(result, data);
    result = TemplateRenderer.renderVariables(result, data);

    return result;
  }

  private static renderVariables(template: string, data: TemplateData): string {
    return template.replace(TemplateRenderer.VARIABLE_PATTERN, (_, key) => {
      const value = TemplateRenderer.getValue(data, key.trim());
      return value !== undefined ? String(value) : '';
    });
  }

  private static renderSections(template: string, data: TemplateData): string {
    return template.replace(TemplateRenderer.SECTION_PATTERN, (_, key, content) => {
      const value = TemplateRenderer.getValue(data, key);

      if (!value) return '';

      if (Array.isArray(value)) {
        return value.map((item) => TemplateRenderer.render(content, item as TemplateData)).join('');
      }

      if (typeof value === 'object') {
        return TemplateRenderer.render(content, value as TemplateData);
      }

      if (value) {
        return TemplateRenderer.render(content, data);
      }

      return '';
    });
  }

  private static renderInvertedSections(template: string, data: TemplateData): string {
    return template.replace(TemplateRenderer.INVERTED_SECTION_PATTERN, (_, key, content) => {
      const value = TemplateRenderer.getValue(data, key);

      if (!value || (Array.isArray(value) && value.length === 0)) {
        return TemplateRenderer.render(content, data);
      }

      return '';
    });
  }

  private static getValue(data: TemplateData, path: string): unknown {
    const keys = path.split('.');
    let current: unknown = data;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = (current as Record<string, unknown>)[key];
      } else {
        return undefined;
      }
    }

    return current;
  }
}

export const renderTemplate = (template: string, data: TemplateData): string => {
  return TemplateRenderer.render(template, data);
};
