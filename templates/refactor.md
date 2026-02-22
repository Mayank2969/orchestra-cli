---
name: Refactoring
description: For code restructuring without behavior changes
questions:
  - id: target
    prompt: "What code needs to be refactored?"
    required: true
  - id: motivation
    prompt: "Why is this refactor needed? (performance, maintainability, etc.)"
    required: true
  - id: scope
    prompt: "What is the scope of changes?"
    required: true
  - id: behavior_preservation
    prompt: "What existing behavior must be preserved?"
    required: true
  - id: testing_strategy
    prompt: "How will you verify behavior is unchanged?"
    required: true
  - id: constraints
    prompt: "Any constraints? (can't break APIs, must ship in phases)"
    required: false
---

# Refactoring Template

This template is optimized for code refactoring projects.
