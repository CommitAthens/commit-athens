import { runCoach } from './lib/coach';
import { JUDGE_LIMIT, JUDGE_URL } from './lib/judge';
import { getSettings } from './lib/storage';
import type { BgRequest, BgResponse, JudgeTranscript } from './lib/types';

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

const transcriptKey = (tabId: number) => `judge-transcript:${tabId}`;
chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(transcriptKey(tabId));
});

async function handle(req: BgRequest, sender: chrome.runtime.MessageSender): Promise<BgResponse> {
  switch (req.type) {
    case 'open-judge': {
      if (!sender.url?.startsWith('https://www.instagram.com/direct/')) {
        return { ok: false, error: 'Open the extension in an Instagram chat first.' };
      }
      const { myName } = await getSettings();
      const transcript: JudgeTranscript = {
        names: { main: myName?.trim().slice(0, 24) || 'You', partner: req.partner.trim().slice(0, 24) || 'Partner' },
        messages: req.history.slice(-JUDGE_LIMIT).map<JudgeTranscript['messages'][number]>(({ sender, text }) => ({
          from: sender === 'me' ? 'main' : 'partner', text: text.trim().slice(0, 500),
        })).filter(({ text }) => text),
      };
      if (!transcript.messages.length) return { ok: false, error: 'There are no text messages to import.' };
      const tab = await chrome.tabs.create({ url: 'about:blank' });
      if (tab.id === undefined) return { ok: false, error: 'Could not open Judge Biasworth.' };
      await chrome.storage.session.set({ [transcriptKey(tab.id)]: transcript });
      try {
        await chrome.tabs.update(tab.id, { url: JUDGE_URL });
      } catch (error) {
        await chrome.storage.session.remove(transcriptKey(tab.id));
        throw error;
      }
      return { ok: true };
    }
    case 'judge-transcript': {
      if (sender.url !== JUDGE_URL || sender.frameId !== 0 || sender.tab?.id === undefined) {
        return { ok: false, error: 'Transcript request from an unexpected tab.' };
      }
      const key = transcriptKey(sender.tab.id);
      const { [key]: transcript } = await chrome.storage.session.get(key) as Record<string, JudgeTranscript | undefined>;
      await chrome.storage.session.remove(key);
      return { ok: true, transcript };
    }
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
