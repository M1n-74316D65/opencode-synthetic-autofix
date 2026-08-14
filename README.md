# opencode-synthetic-autofix

An [opencode](https://opencode.ai) plugin that uses [Synthetic's](https://synthetic.new) `hf:syntheticlab/diff-apply` model to automatically fix failed edits before they run.

When the agent's edit tool is called with a `oldString` that doesn't match the file, the plugin sends the file contents and the broken edit to the diff-apply model. If the model returns a corrected search string that uniquely matches, the plugin patches `oldString` in-place before the edit executes — saving a round-trip and keeping the agent in flow.

## How it works

1. Intercepts every `edit` tool call via the `tool.execute.before` hook.
2. Reads the target file from disk.
3. If `oldString` already matches, does nothing (fast path, no API call).
4. If `oldString` doesn't match, calls `hf:syntheticlab/diff-apply` on the Synthetic API with the file contents and the broken edit.
5. If the model returns a fixed search string, verifies it appears exactly once in the file, then patches `oldString`.
6. If anything fails (API error, ambiguous match, timeout), the original edit proceeds unchanged — silent fallback.

## Prerequisites

- An opencode installation (v1.18+).
- A Synthetic API key. Get one at [synthetic.new](https://synthetic.new).

## Installation

### Option A: Global (all projects)

Clone the repo and add to your global config:

```bash
git clone https://github.com/synthetic-lab/opencode-synthetic-autofix.git \
  ~/.config/opencode/plugins/synthetic-autofix
```

Then add the plugin path to `~/.config/opencode/opencode.json`:

```json
{
  "plugin": [
    "./plugins/synthetic-autofix/plugin.ts"
  ]
}
```

### Option B: Per-project

Clone or copy `plugin.ts` into your project's `.opencode/plugin/` directory:

```bash
mkdir -p .opencode/plugin
cp plugin.ts .opencode/plugin/synthetic-autofix.ts
```

Files in `.opencode/plugin/` are auto-discovered — no config entry needed.

### Option C: Absolute path

Add the absolute path directly to any config's `plugin` array:

```json
{
  "plugin": [
    "/path/to/opencode-synthetic-autofix/plugin.ts"
  ]
}
```

## Configuration

Set `SYNTHETIC_API_KEY` in your shell environment:

```bash
export SYNTHETIC_API_KEY="sk-..."
```

Add it to your `~/.zshrc` or `~/.bashrc` to persist across sessions.

### Optional overrides

| Env var | Default | Description |
|---|---|---|
| `SYNTHETIC_API_KEY` | _(required)_ | API key for Synthetic |
| `SYNTHETIC_BASE_URL` | `https://api.synthetic.new/openai/v1` | Synthetic API base URL |
| `SYNTHETIC_DIFF_APPLY_MODEL` | `hf:syntheticlab/diff-apply` | Model to use for diff repair |

## Verification

After restarting opencode, trigger an edit with a deliberately wrong `oldString`. The plugin will call the diff-apply model and fix it before the edit runs. Check opencode logs with `logLevel: "DEBUG"` to see the hook firing.

## Limitations

- **fix-json is not supported.** opencode parses tool-call JSON internally before any plugin hook fires, so malformed JSON from the model cannot be intercepted by a plugin. This plugin only covers diff-apply (edit search-string repair).
- The plugin adds one synchronous API call (max 15s timeout) per failed edit. If the diff-apply model is slow or unavailable, the original edit proceeds without repair.
- `replaceAll` edits are skipped (ambiguous target for search-string repair).

## License

MIT
