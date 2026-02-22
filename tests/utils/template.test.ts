import { describe, expect, it } from 'vitest';
import { type TemplateData, renderTemplate } from '../../src/utils/template.js';

describe('TemplateRenderer', () => {
  it('should render simple variables', () => {
    const template = 'Hello {{name}}!';
    const data: TemplateData = { name: 'World' };
    const result = renderTemplate(template, data);
    expect(result).toBe('Hello World!');
  });

  it('should render nested variables with dot notation', () => {
    const template = 'Hello {{user.name}}!';
    const data: TemplateData = {
      user: { name: 'Alice' },
    };
    const result = renderTemplate(template, data);
    expect(result).toBe('Hello Alice!');
  });

  it('should render sections with arrays', () => {
    const template = '{{#items}}* {{name}}\n{{/items}}';
    const data: TemplateData = {
      items: [{ name: 'Item 1' }, { name: 'Item 2' }],
    };
    const result = renderTemplate(template, data);
    expect(result).toBe('* Item 1\n* Item 2\n');
  });

  it('should render sections with objects', () => {
    const template = '{{#user}}Name: {{name}}{{/user}}';
    const data: TemplateData = {
      user: { name: 'Bob' },
    };
    const result = renderTemplate(template, data);
    expect(result).toBe('Name: Bob');
  });

  it('should render inverted sections when value is falsy', () => {
    const template = '{{^logged_in}}Please log in{{/logged_in}}';
    const data: TemplateData = { logged_in: false };
    const result = renderTemplate(template, data);
    expect(result).toBe('Please log in');
  });

  it('should not render inverted sections when value is truthy', () => {
    const template = '{{^logged_in}}Please log in{{/logged_in}}';
    const data: TemplateData = { logged_in: true };
    const result = renderTemplate(template, data);
    expect(result).toBe('');
  });

  it('should handle missing variables gracefully', () => {
    const template = 'Hello {{missing}}!';
    const data: TemplateData = {};
    const result = renderTemplate(template, data);
    expect(result).toBe('Hello !');
  });

  it('should handle empty sections', () => {
    const template = '{{#items}}Item{{/items}}';
    const data: TemplateData = { items: [] };
    const result = renderTemplate(template, data);
    expect(result).toBe('');
  });

  it('should render boolean values as strings', () => {
    const template = 'Status: {{active}}';
    const data: TemplateData = { active: true };
    const result = renderTemplate(template, data);
    expect(result).toBe('Status: true');
  });

  it('should render numeric values', () => {
    const template = 'Count: {{count}}';
    const data: TemplateData = { count: 42 };
    const result = renderTemplate(template, data);
    expect(result).toBe('Count: 42');
  });

  it('should handle whitespace in variable tags', () => {
    const template = 'Hello {{ name }}!';
    const data: TemplateData = { name: 'World' };
    const result = renderTemplate(template, data);
    expect(result).toBe('Hello World!');
  });
});
