import { runCoach } from './lib/coach';
import { getSettings } from './lib/storage';
import type { BgRequest, BgResponse } from './lib/types';

// Activation: only runs when the user clicks the icon (or presses Alt+G).
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url?.startsWith('https://www.instagram.com/direct/')) {
    console.warn('[GaslAIght] Open an Instagram DM chat first.');
    return;
  }
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
});

chrome.runtime.onMessage.addListener((req: BgRequest, sender, sendResponse: (r: BgResponse) => void) => {
  handle(req, sender)
    .then(sendResponse)
    .catch((e) => sendResponse({ ok: false, error: String(e?.message ?? e) }));
  return true; // keep the channel open for the async response
});

async function handle(req: BgRequest, sender: chrome.runtime.MessageSender): Promise<BgResponse> {
  switch (req.type) {
    case 'capture': {
      const dataUrl = await chrome.tabs.captureVisibleTab(sender.tab!.windowId, { format: 'png' });
      return { ok: true, dataUrl };
    }
    case 'coach': {
      const { apiKey } = await getSettings();
      if (!apiKey) return { ok: false, error: 'Add your Claude API key in the options page.' };
      return { ok: true, coach: await runCoach(apiKey, req.history) };
    }
  }
}
