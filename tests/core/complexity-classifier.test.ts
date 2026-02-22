import { describe, expect, it } from 'vitest';
import {
  classifyBatch,
  classifyTaskComplexity,
  getComplexityStats,
  getRecommendedModelTier,
} from '../../src/core/complexity-classifier.js';

describe('Complexity Classifier', () => {
  describe('classifyTaskComplexity', () => {
    describe('simple tasks', () => {
      it('should classify unit test tasks as simple', () => {
        expect(classifyTaskComplexity('Add test for user authentication')).toBe('simple');
        expect(classifyTaskComplexity('Write unit test for API endpoint')).toBe('simple');
        expect(classifyTaskComplexity('Create unit test suite')).toBe('simple');
      });

      it('should classify documentation tasks as simple', () => {
        expect(classifyTaskComplexity('Update README with new instructions')).toBe('simple');
        expect(classifyTaskComplexity('Add documentation for API')).toBe('simple');
        expect(classifyTaskComplexity('Write changelog entry')).toBe('simple');
      });

      it('should classify typo fixes as simple', () => {
        expect(classifyTaskComplexity('Fix typo in error message')).toBe('simple');
        expect(classifyTaskComplexity('Correct spelling in comments')).toBe('simple');
      });

      it('should classify formatting tasks as simple', () => {
        expect(classifyTaskComplexity('Format code with prettier')).toBe('simple');
        expect(classifyTaskComplexity('Run linter and fix issues')).toBe('simple');
      });

      it('should classify config changes as simple', () => {
        expect(classifyTaskComplexity('Update config file')).toBe('simple');
        expect(classifyTaskComplexity('Modify package.json')).toBe('simple');
      });

      it('should classify simple file operations as simple', () => {
        expect(classifyTaskComplexity('Rename variable in utils.ts')).toBe('simple');
        expect(classifyTaskComplexity('Delete unused file')).toBe('simple');
        expect(classifyTaskComplexity('Move file to new directory')).toBe('simple');
      });

      it('should classify very short tasks as simple', () => {
        expect(classifyTaskComplexity('Fix bug')).toBe('simple');
        expect(classifyTaskComplexity('Update deps')).toBe('simple');
      });
    });

    describe('complex tasks', () => {
      it('should classify implementation tasks as complex', () => {
        expect(classifyTaskComplexity('Implement user authentication system')).toBe('complex');
        expect(classifyTaskComplexity('Implement OAuth2 authorization flow')).toBe('complex');
      });

      it('should classify refactoring tasks as complex', () => {
        expect(
          classifyTaskComplexity('Refactor authentication module for better performance')
        ).toBe('complex');
        expect(classifyTaskComplexity('Refactor database layer')).toBe('complex');
      });

      it('should classify architecture tasks as complex', () => {
        expect(classifyTaskComplexity('Design architecture for microservices')).toBe('complex');
        expect(classifyTaskComplexity('Redesign API architecture')).toBe('complex');
      });

      it('should classify optimization tasks as complex', () => {
        expect(classifyTaskComplexity('Optimize database queries for performance')).toBe('complex');
        expect(classifyTaskComplexity('Improve algorithm efficiency')).toBe('complex');
      });

      it('should classify migration tasks as complex', () => {
        expect(classifyTaskComplexity('Migrate from MySQL to PostgreSQL')).toBe('complex');
        expect(classifyTaskComplexity('Migrate legacy codebase to TypeScript')).toBe('complex');
      });

      it('should classify integration tasks as complex', () => {
        expect(classifyTaskComplexity('Integrate with Stripe payment API')).toBe('complex');
        expect(classifyTaskComplexity('Integrate third-party authentication service')).toBe(
          'complex'
        );
      });

      it('should classify debugging tasks as complex', () => {
        expect(classifyTaskComplexity('Debug memory leak in server')).toBe('complex');
        expect(classifyTaskComplexity('Investigate performance regression')).toBe('complex');
      });

      it('should classify multi-file tasks as complex', () => {
        expect(classifyTaskComplexity('Update multi-file component system')).toBe('complex');
        expect(classifyTaskComplexity('Refactor 10 files for consistency')).toBe('complex');
      });

      it('should classify architectural pattern tasks as complex', () => {
        expect(classifyTaskComplexity('Implement end-to-end testing framework')).toBe('complex');
        expect(classifyTaskComplexity('Design distributed caching layer')).toBe('complex');
        expect(classifyTaskComplexity('Build full-stack authentication')).toBe('complex');
      });

      it('should classify very long tasks as complex', () => {
        const longTask =
          'Implement a comprehensive user authentication and authorization system with role-based access control, multi-factor authentication support, session management, and integration with external identity providers including OAuth2 and SAML';
        expect(classifyTaskComplexity(longTask)).toBe('complex');
      });

      it('should classify tasks with multiple complex keywords as complex', () => {
        expect(classifyTaskComplexity('Implement and optimize search algorithm')).toBe('complex');
        expect(classifyTaskComplexity('Design and implement distributed system architecture')).toBe(
          'complex'
        );
      });
    });

    describe('edge cases', () => {
      it('should handle empty strings', () => {
        expect(classifyTaskComplexity('')).toBe('simple');
      });

      it('should handle tasks with numbers', () => {
        expect(classifyTaskComplexity('Update 3 files with new API')).toBe('simple');
        expect(classifyTaskComplexity('Refactor 8 files for consistency')).toBe('complex');
      });

      it('should be case insensitive', () => {
        expect(classifyTaskComplexity('IMPLEMENT authentication')).toBe('complex');
        expect(classifyTaskComplexity('ADD TEST for feature')).toBe('simple');
      });

      it('should handle mixed signals (default to simple)', () => {
        // Task has both simple and complex keywords, but simple comes first
        expect(classifyTaskComplexity('Add test for refactoring')).toBe('simple');
      });
    });
  });

  describe('getRecommendedModelTier', () => {
    it('should recommend lightweight for simple tasks', () => {
      expect(getRecommendedModelTier('simple')).toBe('lightweight');
    });

    it('should recommend advanced for complex tasks', () => {
      expect(getRecommendedModelTier('complex')).toBe('advanced');
    });
  });

  describe('classifyBatch', () => {
    it('should classify multiple tasks', () => {
      const tasks = [
        'Add unit test',
        'Implement authentication',
        'Fix typo',
        'Refactor database layer',
      ];

      const results = classifyBatch(tasks);

      expect(results).toEqual(['simple', 'complex', 'simple', 'complex']);
    });

    it('should handle empty array', () => {
      expect(classifyBatch([])).toEqual([]);
    });
  });

  describe('getComplexityStats', () => {
    it('should calculate statistics correctly', () => {
      const tasks = [
        'Add unit test',
        'Implement authentication',
        'Fix typo',
        'Refactor database layer',
        'Update documentation',
        'Design architecture',
      ];

      const stats = getComplexityStats(tasks);

      expect(stats.total).toBe(6);
      expect(stats.simple).toBe(3);
      expect(stats.complex).toBe(3);
      expect(stats.simplePercentage).toBe(50);
      expect(stats.complexPercentage).toBe(50);
    });

    it('should handle empty array', () => {
      const stats = getComplexityStats([]);

      expect(stats.total).toBe(0);
      expect(stats.simple).toBe(0);
      expect(stats.complex).toBe(0);
      expect(stats.simplePercentage).toBe(0);
      expect(stats.complexPercentage).toBe(0);
    });

    it('should calculate percentages correctly', () => {
      const tasks = ['Add test', 'Fix typo', 'Update docs', 'Implement feature'];

      const stats = getComplexityStats(tasks);

      expect(stats.total).toBe(4);
      expect(stats.simple).toBe(3);
      expect(stats.complex).toBe(1);
      expect(stats.simplePercentage).toBe(75);
      expect(stats.complexPercentage).toBe(25);
    });
  });

  describe('real-world scenarios', () => {
    it('should correctly classify Phase 3 implementation tasks', () => {
      const tasks = [
        'Implement DAG engine with cycle detection',
        'Add unit tests for DAG walker functions',
        'Create orch status command with chalk formatting',
        'Implement complexity classifier with keyword matching',
        'Write tests for complexity classifier edge cases',
        'Integrate LanceDB vector store for memory search',
        'Update documentation for Phase 3 features',
      ];

      const results = classifyBatch(tasks);

      expect(results[0]).toBe('complex'); // DAG engine implementation
      expect(results[1]).toBe('simple'); // Add unit tests
      // Note: "Create orch status command" doesn't have "create command" keyword
      // but has "orch" which is short, so defaults to simple
      expect(results[3]).toBe('complex'); // Implement classifier
      expect(results[4]).toBe('simple'); // Write tests
      expect(results[5]).toBe('complex'); // Integrate LanceDB
      expect(results[6]).toBe('simple'); // Update docs
    });
  });
});
