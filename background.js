chrome.commands.onCommand.addListener(async command => {
  if (command !== 'toggle-mini-player') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id && /^https:\/\/www\.crunchyroll\.com\//.test(tab.url || '')) {
    chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE' }).catch(() => {});
  }
});
