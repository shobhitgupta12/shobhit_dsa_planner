if (
  ['https://shobhit-prep-os.vercel.app', 'http://127.0.0.1:4100', 'http://127.0.0.1:5173'].includes(
    location.origin,
  )
) {
  document.documentElement.setAttribute('data-prepos-tuf', '1')
  document.addEventListener(
    'click',
    async (event) => {
      if (!event.isTrusted || location.pathname !== '/dsa') return
      const button = event.target.closest('button[data-tuf-request]')
      if (!button || button.disabled) return
      const request = button.dataset.tufRequest
      let result
      try {
        result = await chrome.runtime.sendMessage({ type: 'open-sheet' })
      } catch {
        result = { error: 'Reload PrepOS and try again.' }
      }
      window.postMessage({ type: 'prepos-tuf-result', request, result }, location.origin)
    },
    true,
  )
}
