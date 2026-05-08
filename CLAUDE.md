# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`stg-bandit-bot` is a Node.js bot project (staging environment). The repository was just initialized — only a Node.js `.gitignore` and MIT `LICENSE` exist so far. No source code, package manager config, or framework has been committed yet.

## What Is Known

- **Runtime**: Node.js (inferred from the standard Node.js `.gitignore`)
- **License**: MIT
- **Stage**: Pre-development — no `package.json`, no source files, no test runner configured

## Getting Started (once code is added)

As the project grows, update this file with:

- **Install**: the package manager used (`npm install`, `yarn`, `pnpm install`, etc.)
- **Run**: how to start the bot in development mode
- **Test**: test runner and command (e.g. `npm test`, `jest`, `vitest`)
- **Lint/Format**: linting command and config location

## Conventions to Follow

- Keep this file up to date as the tech stack solidifies (package manager, framework, test runner, env vars).
- Add an `.env.example` when environment variables are introduced — the `.gitignore` already excludes `.env` and `.env.*`.
