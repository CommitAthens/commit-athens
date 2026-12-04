/** Floating panel in a shadow root so Instagram's CSS can't touch it (and vice versa). */

export interface PanelHandlers {
  onSync: () => Promise<void>;
  onCoach: () => Promise<void>;
  onJudge: () => Promise<void>;
  onForge: () => void;
  onCapture: () => Promise<void>;
}

export interface Panel {
  host: HTMLElement;
  setStatus: (text: string) => void;
  /** Render arbitrary content (e.g. coach results) below the buttons. */
  output: HTMLElement;
}

const CSS = `
  .panel { position: fixed; right: 16px; bottom: 16px; z-index: 2147483647; width: 280px;
    background: #111; color: #fff; font: 13px system-ui, sans-serif; border-radius: 12px;
    padding: 12px; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
  .title { font-weight: 700; margin-bottom: 8px; display: flex; justify-content: space-between; }
  .close { cursor: pointer; opacity: .6; }
  button { display: block; width: 100%; margin: 4px 0; padding: 8px; border: 0; border-radius: 8px;
    background: #833ab4; color: #fff; font-weight: 600; cursor: pointer; }
  button:hover { filter: brightness(1.15); }
  .status { margin-top: 8px; opacity: .8; white-space: pre-line; }
  .output { margin-top: 8px; max-height: 300px; overflow: auto; }
`;

export function mountPanel(h: PanelHandlers): Panel {
  const host = document.createElement('div');
  host.id = 'gaslaight-root';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>${CSS}</style>
    <div class="panel">
      <div class="title">GaslAIght™ <span class="close" title="Close">✕</span></div>
      <button data-a="sync">Sync history</button>
      <button data-a="coach">Coach me</button>
      <button data-a="judge">Open in Judge Biasworth</button>
      <button data-a="forge">Forge evidence</button>
      <button data-a="capture">Capture</button>
      <div class="status"></div>
      <div class="output"></div>
    </div>`;
  document.body.appendChild(host);

  const status = root.querySelector<HTMLElement>('.status')!;
  const setStatus = (t: string) => (status.textContent = t);
  const wrap = (fn: () => unknown) => async () => {
    try {
      await fn();
    } catch (e) {
      setStatus(`Error: ${(e as Error).message}`);
    }
  };

  const actions: Record<string, () => unknown> = {
    sync: h.onSync,
    coach: h.onCoach,
    judge: h.onJudge,
    forge: h.onForge,
    capture: h.onCapture,
  };
  root.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
    b.addEventListener('click', wrap(actions[b.dataset.a!]));
  });
  root.querySelector('.close')!.addEventListener('click', () => host.remove());

  return { host, setStatus, output: root.querySelector<HTMLElement>('.output')! };
}
