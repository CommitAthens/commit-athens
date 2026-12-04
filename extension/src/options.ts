import { parseExport } from './lib/export';
import { getSettings, saveSettings, saveThreads } from './lib/storage';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const apiKey = $<HTMLInputElement>('apiKey');
const myName = $<HTMLInputElement>('myName');
const exportZip = $<HTMLInputElement>('exportZip');
const status = $<HTMLDivElement>('status');

getSettings().then((s) => {
  apiKey.value = s.apiKey ?? '';
  myName.value = s.myName ?? '';
});

$<HTMLButtonElement>('save').addEventListener('click', async () => {
  await saveSettings({ apiKey: apiKey.value.trim(), myName: myName.value.trim() });
  status.textContent = 'Settings saved.';

  const file = exportZip.files?.[0];
  if (file) {
    status.textContent += '\nParsing export...';
    const threads = await parseExport(file, myName.value.trim());
    await saveThreads(threads);
    status.textContent += `\nSaved ${threads.length} threads.`;
  }
});
