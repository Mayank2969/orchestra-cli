---
name: Bug Fix
description: For investigating and fixing bugs or regressions
questions:
  - id: bug_description
    prompt: "What is the bug? Describe the incorrect behavior."
    required: true
  - id: expected_behavior
    prompt: "What is the expected behavior?"
    required: true
  - id: reproduction
    prompt: "How can this be reproduced?"
    required: true
  - id: impact
    prompt: "What is the impact? (severity, affected users)"
    required: true
  - id: related_code
    prompt: "Which parts of the codebase are likely involved?"
    required: false
  - id: constraints
    prompt: "Any constraints? (hotfix needed, can't break other features)"
    required: false
---

# Bug Fix Template

This template is optimized for debugging and fixing issues.
