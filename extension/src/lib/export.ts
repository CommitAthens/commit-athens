import JSZip from 'jszip';
import type { ExportThread } from './types';

/**
 * Meta writes UTF-8 bytes as if they were Latin-1 code points, so "γεια" arrives as "Î³ÎµÎ¹Î±".
 * Re-interpret each char code as a byte and decode as UTF-8.
 */
export function fixEncoding(str: string): string {
  return new TextDecoder().decode(Uint8Array.from(str, (c) => c.charCodeAt(0)));
}

/**
 * Parse every messages/inbox/<thread>/message_N.json in the export zip.
 * Paths: `your_instagram_activity/messages/inbox/...` (new) or `messages/inbox/...` (old).
 * Raw messages are newest-first; return them oldest-first.
 *
 * TODO(hackathon): implement. Raw shape:
 *   { participants: [{ name }], messages: [{ sender_name, timestamp_ms, content? }] }
 *   - group message_1.json, message_2.json, ... by thread folder
 *   - fixEncoding() on names and content; skip messages without content (photos, reactions)
 *   - sender = sender_name === myName ? 'me' : 'partner'
 */
export async function parseExport(zipFile: Blob, myName: string): Promise<ExportThread[]> {
  const zip = await JSZip.loadAsync(zipFile);
  const files = Object.keys(zip.files).filter((p) => /messages\/inbox\/[^/]+\/message_\d+\.json$/.test(p));
  void myName;
  console.log('[GaslAIght] found message files:', files.length);
  return [];
}
