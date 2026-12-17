const sheet = 'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet'
const origins = ['https://shobhit-prep-os.vercel.app', 'http://127.0.0.1:4100', 'http://127.0.0.1:5173']
const pending = new Map()
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.frameId !== 0 || !sender.tab || sender.id !== chrome.runtime.id) return
  const url = new URL(sender.url)
  if (message.type === 'open-sheet' && origins.includes(url.origin)) {
    chrome.tabs
      .create({ url: sheet, active: false })
      .then((tab) => {
        const timer = setTimeout(() => {
          pending.delete(tab.id)
          reply({ error: 'The sheet did not load. Sign in to TUF in this browser and retry.' })
        }, 22000)
        pending.set(tab.id, (result) => {
          clearTimeout(timer)
          pending.delete(tab.id)
          reply(result)
        })
      })
      .catch(() => reply({ error: 'Could not open the A2Z sheet.' }))
    return true
  }
  if (message.type === 'sheet-ready' && url.origin + url.pathname === sheet) {
    const finish = pending.get(sender.tab.id)
    if (!finish) return
    chrome.tabs
      .sendMessage(sender.tab.id, { type: 'read-sheet' })
      .then((result) => {
        finish(result || { error: 'No sheet data returned.' })
      })
      .catch(() => finish({ error: 'Unable to read the A2Z tab. Reload and try again.' }))
  }
})
