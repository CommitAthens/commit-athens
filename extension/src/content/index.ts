import { JUDGE_LIMIT } from '../lib/judge';
import { findOverlap, findThread, mergeHistory } from '../lib/merge';
import { getThreads } from '../lib/storage';
import type { BgRequest, BgResponse, ChatMessage } from '../lib/types';
import { cropToRect, download, hideForgeChrome, insertBubble, toggleForgeMode } from './forge';
import { mountPanel } from './panel';
import { getPartnerName, getScroller, scrollAndCollect } from './scrape';

declare global {
  interface Window {
    __gaslaight?: boolean;
  }
}

function send(req: BgRequest): Promise<BgResponse> {
  return chrome.runtime.sendMessage(req);
}

// Injected on every icon click. Only mount once per page.
if (!window.__gaslaight) {
  window.__gaslaight = true;

  let history: ChatMessage[] = [];
  let syncedChat: { path: string; partner: string } | undefined;

  const panel = mountPanel({
    async onSync() {
      panel.setStatus('Syncing...');
      const path = location.pathname;
      syncedChat = undefined;
      const partner = getPartnerName();
      const thread = findThread(await getThreads(), partner);
      const exportMsgs = thread?.messages ?? [];
      // Stop scrolling once the oldest messages on the page are found in the export.
      const isDone = (collected: ChatMessage[]) => exportMsgs.length > 0 && findOverlap(exportMsgs, collected) !== -1;
      const domMsgs = await scrollAndCollect(isDone, (n) => panel.setStatus(`Syncing... ${n} msgs on page`));
      const { history: merged, gap } = mergeHistory(exportMsgs, domMsgs);
      if (location.pathname !== path) throw new Error('The chat changed during sync. Sync the current chat again.');
      history = merged;
      syncedChat = { path, partner };
      panel.setStatus(
        `Partner: ${partner || '?'}\nExport: ${exportMsgs.length} msgs, page: ${domMsgs.length} msgs\n` +
          `Merged: ${history.length}${gap ? ' (no overlap found)' : ''}`,
      );
    },

    async onCoach() {
      panel.setStatus('Consulting the council of exes...');
      const res = await send({ type: 'coach', history });
      if (!res.ok) throw new Error(res.error);
      const c = res.coach!;
      panel.output.innerHTML = '';
      const add = (tag: string, text: string) => {
        const el = document.createElement(tag);
        el.textContent = text;
        panel.output.appendChild(el);
        return el;
      };
      add('p', `⚖️ ${c.verdict}`);
      c.tactics.forEach((t) => add('p', `• ${t}`));
      c.fakeMessages.forEach((m) => {
        const btn = add('button', `+ ${m.sender}: ${m.text}`);
        btn.addEventListener('click', async () =>
          panel.setStatus((await insertBubble(m.sender, m.text)) ? 'Bubble inserted.' : `No ${m.sender} bubble on screen to copy.`),
        );
      });
      panel.setStatus('Verdict delivered.');
    },

    async onJudge() {
      if (!syncedChat || syncedChat.path !== location.pathname || !history.length) {
        throw new Error('Sync this chat first.');
      }
      const res = await send({ type: 'open-judge', partner: syncedChat.partner, history: history.slice(-JUDGE_LIMIT) });
      if (!res.ok) throw new Error(res.error);
      panel.setStatus('Review the transcript in the Judge tab.');
    },

    onForge() {
      panel.setStatus(toggleForgeMode() ? 'Forge mode ON: click a bubble to edit.' : 'Forge mode OFF.');
    },

    async onCapture() {
      panel.host.style.display = 'none';
      const restoreForge = hideForgeChrome();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const res = await send({ type: 'capture' }).finally(() => {
        panel.host.style.display = '';
        restoreForge();
      });
      if (!res.ok) throw new Error(res.error);
      const rect = getScroller()?.getBoundingClientRect();
      download(rect ? await cropToRect(res.dataUrl!, rect) : res.dataUrl!);
      panel.setStatus('Evidence saved.');
    },
  });

  panel.setStatus('Ready. Sync history first.');
}
