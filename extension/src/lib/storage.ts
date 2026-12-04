import type { ExportThread, Settings } from './types';

export async function getSettings(): Promise<Settings> {
  return (await chrome.storage.local.get(['apiKey', 'myName'])) as Settings;
}

export async function saveSettings(s: Settings): Promise<void> {
  await chrome.storage.local.set(s);
}

export async function saveThreads(threads: ExportThread[]): Promise<void> {
  await chrome.storage.local.set({ threads });
}

export async function getThreads(): Promise<ExportThread[]> {
  const { threads } = await chrome.storage.local.get('threads');
  return (threads as ExportThread[] | undefined) ?? [];
}
