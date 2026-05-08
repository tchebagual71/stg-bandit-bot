# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

`stg-bandit-bot` is a Discord music bot that plays songs from the artist **STG Bandit** in Discord voice channels. It uses slash commands and streams audio from YouTube via `play-dl`.

- **Discord Application ID:** `1502209667282239638`
- **Runtime:** Node.js ≥ 18
- **License:** MIT

## Commands

```bash
npm install           # Install dependencies
npm start             # Run the bot (requires .env)
npm run deploy        # Register slash commands with Discord (run once, or after changes)
```

Copy `.env.example` → `.env` and set `DISCORD_TOKEN` before starting.

## Architecture

All bot logic lives in two files:

- **`index.js`** — Client setup, voice connection lifecycle, audio pipeline, and all slash command handlers.
- **`deploy-commands.js`** — One-shot script that registers slash commands globally via the Discord REST API. Run after adding/changing any command.

### Per-guild state (`guilds` Map)

Each Discord server gets an entry in `Map<guildId, { queue, player, connection, current }>`:

- `queue` — array of upcoming songs (`{ title, url, duration, thumbnail }`)
- `player` — `AudioPlayer` instance from `@discordjs/voice`
- `connection` — `VoiceConnection` instance; created on first `/play`, destroyed by `/stop` or the 60 s idle timeout
- `current` — the song currently playing, or `null`

### Audio pipeline

`/play <song>` → `play.search("stg bandit <song>")` (YouTube) → `play.stream(url)` → `createAudioResource` → `AudioPlayer.play()`. The stream type returned by `play-dl` is passed directly to `createAudioResource` so transcoding only happens when needed. `ffmpeg-static` provides the bundled ffmpeg binary; `opusscript` provides the Opus encoder; `tweetnacl` handles voice encryption — no native compilation required.

### Slash commands

| Command | Description |
|---|---|
| `/play <song>` | Search YouTube for "stg bandit \<song\>" and play/queue it |
| `/skip` | Stop the current track and play the next in queue |
| `/stop` | Clear queue, stop playback, disconnect |
| `/queue` | List up to 10 upcoming tracks |
| `/nowplaying` | Show the current track with thumbnail |

## Environment Variables

| Variable | Description |
|---|---|
| `DISCORD_TOKEN` | Bot token from the Discord Developer Portal → Bot tab |
| `DISCORD_CLIENT_ID` | Application ID (`1502209667282239638`) |
