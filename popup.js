const $ = id => document.getElementById(id);
const defaults = { auto: false, subs: true, mode: 'custom' };
(async () => {
  const prefs = await chrome.storage.sync.get(defaults);
  for (const key of ['auto','subs']) $(key).checked = prefs[key];
  $('mode').value = prefs.mode;
})();
for (const key of ['auto','subs','mode']) $(key).addEventListener('change', async () => {
  await chrome.storage.sync.set({[key]: key === 'mode' ? $(key).value : $(key).checked});
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  if (tab?.id) chrome.tabs.sendMessage(tab.id,{type:'PREFS'}).catch(()=>{});
});
$('toggle').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  if (!tab?.url?.startsWith('https://www.crunchyroll.com/')) { $('status').textContent='Open a Crunchyroll episode first.'; return; }
  try { const result = await chrome.tabs.sendMessage(tab.id,{type:'TOGGLE'}); $('status').textContent=result?.message || 'Command sent.'; }
  catch { $('status').textContent='Refresh the Crunchyroll tab and retry.'; }
});
