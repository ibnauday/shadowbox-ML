type Downloads = { save: (o: { filename: string; data: Blob }) => Promise<unknown> }
type ClaudeRuntime = { use: (n: string) => Promise<unknown> }

/** Saves a generated file. Inside the Claude preview it uses the host's download prompt. */
export async function saveFile(filename: string, data: Blob) {
  const rt = (window as unknown as { claude?: ClaudeRuntime }).claude
  if (rt?.use) {
    try {
      const d = (await rt.use('downloads')) as Downloads | null
      if (d) { await d.save({ filename, data }); return true }
    } catch { /* fall through */ }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return true
}
