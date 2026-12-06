export type Sender = 'me' | 'partner';

/** One chat message, normalised from either the export or the live page. */
export interface ChatMessage {
  sender: Sender;
  text: string;
  /** ms since epoch; exact for export messages, approximate (or undefined) for DOM messages. */
  timestamp?: number;
  source: 'export' | 'dom';
}

/** A thread from the Instagram export, oldest message first. */
export interface ExportThread {
  /** Display names of all participants, from the export's `participants` field. */
  participants: string[];
  messages: ChatMessage[];
}

export interface CoachResult {
  verdict: string;
  tactics: string[];
  fakeMessages: { sender: Sender; text: string }[];
}

export interface JudgeTranscript {
  names: { main: string; partner: string };
  messages: { from: 'main' | 'partner'; text: string }[];
}

/** Messages exchanged between content scripts and the background worker. */
export type BgRequest =
  | { type: 'capture' }
  | { type: 'coach'; history: ChatMessage[] }
  | { type: 'open-judge'; history: ChatMessage[]; partner: string }
  | { type: 'judge-transcript' };

export type BgResponse =
  | { ok: true; dataUrl?: string; coach?: CoachResult; transcript?: JudgeTranscript }
  | { ok: false; error: string };

export interface Settings {
  apiKey?: string;
  myName?: string;
}
