# Implementation Plan: @strudel/locale

## Progress Checklist
- [x] 1. Implement `alias` in core/pattern.mjs
- [x] 2. Implement `setLocale` in the REPL
- [ ] 3. Script to generate a template `locale.json` from the function registry

## Context and Goals

The `@strudel/locale` package aims to make Strudel's live coding environment more accessible to users of different natural languages. By allowing function names and pattern methods to be aliased to localized terms, users can write Strudel code using their preferred language, lowering the barrier to entry and fostering a more inclusive creative coding community.

This plan outlines how to:
- Implement a robust aliasing system for pattern methods.
- Provide a convenient `setLocale` function for switching languages in the REPL.
- Automate the generation of locale template files to streamline the translation process.

The following sections detail the technical approach for each of these goals, ensuring the locale system is maintainable, extensible, and easy to use for both developers and end users.

## 1. Where should the `alias` method be defined?
- **Location:** `@/core` (e.g., in `core/pattern.mjs`)
- **Reasoning:**
  - Aliasing is a fundamental operation on the pattern API, not just a REPL concern.
  - Needs access to the function registry where all pattern methods are registered.
  - Keeps logic reusable for both REPL and other environments.
- **Implementation:**
  - Add an `alias(source, target)` function to `core/pattern.mjs` (or a new file if preferred).
  - This function updates the function registry so that `target` becomes an alias for `source`.
  - Should support both single names and arrays for batch aliasing.

## 2. How do we provide `setLocale` in the @/repl?
- **Location:** `@/repl`
- **Functionality:**
  - Loads a locale JSON (from disk or a provided object).
  - Calls the core `alias` function for each mapping in the locale.
  - Exposed as a global in the REPL context.
- **Implementation:**
  - Define a `setLocale(locale)` function in `@/repl`.
  - This function iterates over the locale dictionary and calls `alias(source, target)` for each entry.
  - Expose `setLocale` in the REPL’s global context (e.g., by adding it to the context object in the REPL setup).

## 3. How can we generate a template `locale.json` based on all functions in strudel?
- **Goal:** Automate the generation of a template by introspecting the function registry.
- **Implementation:**
  - In `@/core/pattern.mjs`, ensure all registered functions are accessible (e.g., via a `getRegisteredFunctions()` method or by exporting the registry object).
  - Write a script (could be in `tools/` or as a CLI command) that:
    - Imports the function registry.
    - Outputs a JSON object with all function names as keys and empty strings as values (or the English name as the default).
  - Example output:
    ```json
    {
      "fast": "",
      "density": "",
      "slow": ""
    }
    ```
  - This template can then be filled in for each language.

## Synonyms and Aliases
- Synonyms (like `density` for `fast`) are registered at definition time.
- The aliasing system should work on top of this, so you can alias either the canonical name or any synonym.

---

| Concern         | Where?         | How?                                                                 |
|-----------------|---------------|----------------------------------------------------------------------|
| alias function  | @/core         | Add to pattern.mjs, updates function registry                        |
| setLocale       | @/repl         | Loads JSON, calls alias for each entry, exposed in REPL context      |
| locale template | tools/ or CLI  | Script introspects registry, outputs JSON with all function names    |
