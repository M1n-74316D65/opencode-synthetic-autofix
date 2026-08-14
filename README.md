# opencode-synthetic-autofix

An [opencode](https://opencode.ai) plugin that uses the [Synthetic](https://synthetic.new) `hf:syntheticlab/diff-apply` model to fix failed edits before they run.

When the agent calls the edit tool with an `oldString` that does not match the file, the plugin sends the file contents and the broken edit to the diff-apply model. If the model returns a corrected search string that matches the file exactly once, the plugin replaces `oldString` before the edit runs. This saves a round-trip and keeps the agent in flow.

## How it works

1. The plugin intercepts each `edit` tool call through the `tool.execute.before` hook.
2. It reads the target file from disk.
3. If `oldString` already matches, the plugin does nothing. No API call is made.
4. If `oldString` does not match, the plugin calls `hf:syntheticlab/diff-apply` on the Synthetic API. It sends the file contents and the broken edit.
5. If the model returns a fixed search string, the plugin checks that the string appears exactly once in the file. Then it replaces `oldString`.
6. If any step fails (API error, ambiguous match, or timeout), the original edit runs without changes. The plugin fails silently.

## Prerequisites

- opencode v1.18 or newer.
- A Synthetic API key. Get one at [synthetic.new](https://synthetic.new).

## Installation

### Option A: global (all projects)

Clone the repo and add it to your global config:

```bash
git clone https://github.com/M1n-74316D65/opencode-synthetic-autofix.git \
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

### Option B: per-project

Copy `plugin.ts` into your project `.opencode/plugin/` directory:

```bash
mkdir -p .opencode/plugin
cp plugin.ts .opencode/plugin/synthetic-autofix.ts
```

opencode auto-discovers files in `.opencode/plugin/`. You do not need a config entry.

### Option C: absolute path

Add the absolute path to the `plugin` array in any config:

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

Add this line to your `~/.zshrc` or `~/.bashrc` to keep it across sessions.

### Optional overrides

| Env var | Default | Description |
|---|---|---|
| `SYNTHETIC_API_KEY` | _(required)_ | API key for Synthetic |
| `SYNTHETIC_BASE_URL` | `https://api.synthetic.new/openai/v1` | Synthetic API base URL |
| `SYNTHETIC_DIFF_APPLY_MODEL` | `hf:syntheticlab/diff-apply` | Model the plugin uses for diff repair |

## Verification

Restart opencode. Then trigger an edit with a wrong `oldString`. The plugin calls the diff-apply model and fixes the string before the edit runs. Set `logLevel` to `"DEBUG"` in your config to see the hook in the logs.

## Limitations

- **fix-json is not supported.** opencode parses tool-call JSON before any plugin hook runs. A plugin cannot intercept malformed JSON from the model. This plugin covers diff-apply only (edit search-string repair).
- The plugin adds one synchronous API call per failed edit. The call times out after 15 seconds. If the diff-apply model is slow or unavailable, the original edit runs without repair.
- The plugin skips `replaceAll` edits. The search string is ambiguous when the edit replaces all matches.

## License

MIT
