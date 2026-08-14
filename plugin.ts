import type { Plugin } from "@opencode-ai/plugin"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

const SYNTHETIC_BASE_URL =
  process.env.SYNTHETIC_BASE_URL ?? "https://api.synthetic.new/openai/v1"
const DIFF_APPLY_MODEL =
  process.env.SYNTHETIC_DIFF_APPLY_MODEL ?? "hf:syntheticlab/diff-apply"

interface DiffApplyResponse {
  success: boolean
  search?: string
}

async function callDiffApply(
  apiKey: string,
  file: string,
  edit: { search: string; replace: string },
  signal: AbortSignal,
): Promise<string | null> {
  const prompt = `The following diff edit is invalid: the search string does not match perfectly with the file contents.
Your task is to fix the search string if possible.

Respond only with JSON in the following format, defined as TypeScript types:

// Response if you fixed the search string:
{ success: true, search: string }

// Response if the edit is impossible to fix (search string is ambiguous or has no clear matches):
{ success: false }

Here's the broken edit and underlying file it's being applied to:
${JSON.stringify({ file, edit })}`

  const response = await fetch(`${SYNTHETIC_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: DIFF_APPLY_MODEL,
      temperature: 0,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
    signal,
  })

  if (!response.ok) return null

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content
  if (content == null) return null

  const parsed: DiffApplyResponse = JSON.parse(content)
  if (parsed.success && parsed.search) return parsed.search
  return null
}

export default (async ({ directory }) => {
  const apiKey = process.env.SYNTHETIC_API_KEY
  if (apiKey == null) return {}

  return {
    "tool.execute.before": async (input, output) => {
      if (input.tool !== "edit") return

      const args = output.args
      if (args == null) return
      const { filePath, oldString, newString, replaceAll } = args
      if (filePath == null || oldString == null || newString == null) return
      if (replaceAll) return

      const absPath = resolve(directory, filePath)
      let fileContent: string
      try {
        fileContent = readFileSync(absPath, "utf8")
      } catch {
        return
      }

      if (fileContent.includes(oldString)) return

      try {
        const fixed = await callDiffApply(
          apiKey,
          fileContent,
          { search: oldString, replace: newString },
          AbortSignal.timeout(15000),
        )
        if (fixed == null) return
        const first = fileContent.indexOf(fixed)
        if (first === -1) return
        if (fileContent.indexOf(fixed, first + 1) !== -1) return
        output.args.oldString = fixed
      } catch {
        // silent failure — let the original edit proceed
      }
    },
  }
}) satisfies Plugin
