# CODING_STANDARDS.md

Purpose. This file holds the code rules for {{project_name}}.
Read when. You write or review code.
Do not read when. You only edit docs. Docs do not need code rules.

## 1. Language

Code, variable names, function names, class names, file names, and folder names use English.
Docs use English for this template. Change the doc language in PRD when the project needs another language.

## 2. Naming

- Files. Use kebab-case and English words.
- Functions. Use camelCase and a verb first, like getUser or saveOrder.
- Constants. Use upper snake case, like MAX_RETRIES.

## 3. Function format

One function should do one task.

Keep a function short enough to read at a glance. Pass data in through params. Return one result. If a function needs a comment to explain what it does, split it.

## 4. Comments

Write a comment only when logic is hard to follow without it. Use simple comments. For one line use two slashes. For many lines use slash star and star slash. Do not use decorative comment lines.

## 5. File structure

Put imports first. Then constants. Then the main function. Then helpers. Keep one topic per file. If a file grows past a few hundred lines, split it.

## 6. What to avoid

Avoid em dashes. Avoid colons in prose. Avoid formal and cliché words. Avoid words like delve, leverage, seamless, robust, and cutting edge. If a sentence sounds like a sales page, rewrite it.

## 7. Enforcement

This file states intent. Config files enforce it. Examples are editor config, lint config, and format config. Keep both in sync. When a rule here changes, update the config too.
