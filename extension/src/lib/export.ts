import JSZip from 'jszip';
import type { ExportThread } from './types';

/**
 * Meta writes UTF-8 bytes as if they were Latin-1 code points, so "γεια" arrives as "Î³ÎµÎ¹Î±".
 * Re-interpret each char code as a byte and decode as UTF-8.
 */
export function fixEncoding(str: string): string {
  return new TextDecoder().decode(Uint8Array.from(str, (c) => c.charCodeAt(0)));
}

interface RawThread {
  participants?: { name: string }[];
  messages?: { sender_name: string; timestamp_ms: number; content?: string }[];
}

/** System lines Instagram stores as message content but never shows as a bubble. */
const SYSTEM_CONTENT = /^(Reacted .+ to your message|Liked a message|.+ sent an attachment\.)$/;

/**
 * Parse every messages/inbox/<thread>/message_N.json in the export zip.
 * Paths: `your_instagram_activity/messages/inbox/...` (new) or `messages/inbox/...` (old).
 * Raw shape: { participants: [{ name }], messages: [{ sender_name, timestamp_ms, content? }] },
 * with messages newest-first. Returns threads with messages oldest-first.
 */
export async function parseExport(zipFile: Blob, myName: string): Promise<ExportThread[]> {
  const zip = await JSZip.loadAsync(zipFile);
  const byThread = new Map<string, string[]>();
  for (const path of Object.keys(zip.files)) {
    const m = path.match(/^(.*messages\/inbox\/[^/]+)\/message_\d+\.json$/);
    if (m) byThread.set(m[1], [...(byThread.get(m[1]) ?? []), path]);
  }

  const me = myName.trim().toLowerCase();
  const threads: ExportThread[] = [];
  for (const paths of byThread.values()) {
    const participants = new Set<string>();
    const messages: ExportThread['messages'] = [];
    for (const p of paths) {
      const raw = JSON.parse(await zip.file(p)!.async('string')) as RawThread;
      raw.participants?.forEach((x) => participants.add(fixEncoding(x.name)));
      for (const msg of raw.messages ?? []) {
        if (!msg.content) continue;
        const text = fixEncoding(msg.content);
        if (SYSTEM_CONTENT.test(text)) continue;
        const sender = fixEncoding(msg.sender_name).trim().toLowerCase() === me ? 'me' : 'partner';
        messages.push({ sender, text, timestamp: msg.timestamp_ms, source: 'export' });
      }
    }
    messages.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
    threads.push({ participants: [...participants], messages });
  }
  console.log(`[GaslAIght] parsed ${threads.length} threads`);
  return threads;
}
