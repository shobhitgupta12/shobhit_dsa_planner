chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message.type !== 'read-sheet') return
  import(chrome.runtime.getURL('reader.js'))
    .then(({ readSheet }) => {
      const scripts = Array.from(document.scripts, (s) => s.textContent).filter((s) =>
        s.includes('__next_f.push'),
      )
      reply(
        readSheet(
          scripts.map((s) => '<script>' + s + '</script>').join('') +
            Array.from(document.querySelectorAll('table'), (t) => t.outerHTML).join(''),
        ),
      )
    })
    .catch(() =>
      reply({ error: 'Unable to read the sheet format. Refresh the signed-in TUF sheet and retry.' }),
    )
  return true
})
chrome.runtime.sendMessage({ type: 'sheet-ready' }).catch(() => {})
