import { JUDGE_MESSAGE, JUDGE_URL } from './lib/judge';
import type { BgRequest, BgResponse } from './lib/types';

// Only the freshly opened Judge tab can claim its pending transcript.
if (location.href === JUDGE_URL) {
  const request: BgRequest = { type: 'judge-transcript' };
  void chrome.runtime.sendMessage(request).then((response: BgResponse) => {
    if (response.ok && response.transcript) {
      window.postMessage({ type: JUDGE_MESSAGE, transcript: response.transcript }, location.origin);
    }
  }).catch((error: unknown) => console.warn('[GaslAIght] Could not hand off the transcript.', error));
}
