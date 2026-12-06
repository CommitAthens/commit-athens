// The Eternal Song: click the vinyl, pick the song you'd like played forever, and it plays here.
// Two ways in:
//  1. Connect Spotify (Authorization Code with PKCE, no server secret): search, then the full track
//     plays in this page through the Web Playback SDK, on repeat (Spotify Premium).
//  2. Paste a Spotify link: it plays through Spotify's official embed (a preview, or the full song
//     when this browser is signed in to Spotify). Also the fallback when the SDK can't play.
// The choice is remembered on this device; the vinyl wears the album art and spins while it plays.
(() => {
  const KEY = "pc-eternal", TOK = "pc-spotify", VER = "pc-spotify-verifier";
  const SCOPES = "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let clientId = null, player = null, deviceId = null, embed = null, mode = null, playing = false;
  const redirectUri = () => `${location.origin}/`;

  /* ---------- storage ---------- */
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; } };
  const save = (t) => localStorage.setItem(KEY, JSON.stringify(t));
  const tokens = () => { try { return JSON.parse(localStorage.getItem(TOK) || "null"); } catch { return null; } };

  /* ---------- PKCE ---------- */
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  async function login() {
    const v = b64url(crypto.getRandomValues(new Uint8Array(48)));
    sessionStorage.setItem(VER, v);
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
    const q = new URLSearchParams({ client_id: clientId, response_type: "code", redirect_uri: redirectUri(), scope: SCOPES, code_challenge_method: "S256", code_challenge: challenge, state: "eternal" });
    location.href = `https://accounts.spotify.com/authorize?${q}`;
  }
  async function tokenRequest(body) {
    const r = await fetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: clientId, ...body }) });
    if (!r.ok) throw new Error("token " + r.status);
    const j = await r.json();
    const prev = tokens() || {};
    const t = { access: j.access_token, refresh: j.refresh_token || prev.refresh, until: Date.now() + (j.expires_in - 60) * 1000 };
    localStorage.setItem(TOK, JSON.stringify(t));
    return t;
  }
  async function accessToken() {
    const t = tokens();
    if (!t) return null;
    if (Date.now() < t.until) return t.access;
    if (!t.refresh) return null;
    try { return (await tokenRequest({ grant_type: "refresh_token", refresh_token: t.refresh })).access; } catch { localStorage.removeItem(TOK); return null; }
  }
  async function handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (q.get("state") !== "eternal" || !(q.get("code") || q.get("error"))) return false;
    history.replaceState(null, "", location.pathname + location.hash);
    if (q.get("error")) { toast("Spotify said no this time. You can paste a link instead."); return true; }
    try { await tokenRequest({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: redirectUri(), code_verifier: sessionStorage.getItem(VER) || "" }); }
    catch { toast("Could not finish connecting to Spotify."); }
    return true;
  }
  async function api(path, opts = {}) {
    const tok = await accessToken();
    if (!tok) throw new Error("not connected");
    const r = await fetch(`https://api.spotify.com/v1${path}`, { ...opts, headers: { authorization: `Bearer ${tok}`, "content-type": "application/json", ...(opts.headers || {}) } });
    if (r.status === 204) return null;
    if (!r.ok) throw new Error(`spotify ${r.status}`);
    return r.json();
  }

  /* ---------- playback: Web Playback SDK, else the official embed ---------- */
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  function sdkPlayer() {
    if (player) return Promise.resolve(deviceId);
    return new Promise((resolve, reject) => {
      window.onSpotifyWebPlaybackSDKReady = () => {
        player = new window.Spotify.Player({ name: "Polychronis", getOAuthToken: (cb) => accessToken().then(cb), volume: 0.7 });
        player.addListener("ready", ({ device_id }) => { deviceId = device_id; resolve(device_id); });
        ["account_error", "authentication_error", "initialization_error"].forEach((e) => player.addListener(e, () => { player = null; reject(new Error(e)); }));
        player.addListener("player_state_changed", (s) => { if (s) setPlaying(!s.paused); });
        player.connect();
      };
      loadScript("https://sdk.scdn.co/spotify-player.js").catch(reject);
      setTimeout(() => reject(new Error("sdk timeout")), 12000);
    });
  }
  async function playSdk(t) {
    const id = await sdkPlayer();
    await api(`/me/player/play?device_id=${id}`, { method: "PUT", body: JSON.stringify({ uris: [t.uri] }) });
    await api(`/me/player/repeat?state=track&device_id=${id}`, { method: "PUT" }).catch(() => {});
    mode = "sdk";
    setPlaying(true);
  }
  let iframeApi = null;
  function embedApi() {
    if (iframeApi) return Promise.resolve(iframeApi);
    return new Promise((resolve, reject) => {
      window.onSpotifyIframeApiReady = (IFrameAPI) => { iframeApi = IFrameAPI; resolve(IFrameAPI); };
      loadScript("https://open.spotify.com/embed/iframe-api/v1").catch(reject);
    });
  }
  async function playEmbed(t) {
    const host = $("#eternalEmbed");
    host.hidden = false;
    $("#eternalBar").classList.add("has-embed");
    const IFrameAPI = await embedApi();
    if (embed) { embed.loadUri(t.uri); embed.play(); mode = "embed"; return; }
    host.innerHTML = "<div></div>";
    IFrameAPI.createController(host.firstChild, { uri: t.uri, width: "100%", height: 80, theme: "dark" }, (c) => {
      embed = c;
      c.addListener("playback_update", (e) => {
        setPlaying(!e.data.isPaused);
        // keep it playing: when the song ends, start it again
        if (!e.data.isPaused && e.data.duration && e.data.position >= e.data.duration - 400) c.seek(0);
      });
      c.play();
    });
    mode = "embed";
  }
  async function play(t) {
    stopOther();
    paintChosen(t);
    if (t.uri.startsWith("spotify:track:") && (await accessToken())) {
      try { await playSdk(t); return; } catch (e) { toast(e.message === "account_error" ? "Full playback needs Spotify Premium, so here is the Spotify player instead." : "Using the Spotify player instead."); }
    }
    await playEmbed(t);
  }
  // one song at a time: whichever player was going stops before the next one starts
  function stopOther() {
    if (embed) embed.pause();
    if (player) player.pause().catch(() => {});
  }
  function toggle() {
    if (mode === "sdk" && player) player.togglePlay();
    else if (mode === "embed" && embed) embed.togglePlay();
    else { const t = saved(); if (t) play(t); }
  }
  function setPlaying(on) {
    playing = on;
    document.body.classList.toggle("eternal-playing", on);
    const v = $("#vinyl"); if (v) v.classList.toggle("play", on);
    const b = $("#eternalToggle"); if (b) b.textContent = on ? "❚❚" : "▶";
  }

  /* ---------- the chosen song on the record and in the bar ---------- */
  function paintChosen(t) {
    const v = $("#vinyl");
    if (v) { v.style.setProperty("--art", t.art ? `url("${t.art}")` : "none"); v.classList.toggle("has-art", !!t.art); }
    const title = $("#eternalTrack");
    if (title) title.innerHTML = `Your eternal song: <b>${esc(t.name)}</b>${t.artist ? ` · ${esc(t.artist)}` : ""}`;
    const bar = $("#eternalBar");
    bar.hidden = false;
    $("#eternalArt").style.backgroundImage = t.art ? `url("${t.art}")` : "";
    $("#eternalName").textContent = t.name;
    $("#eternalArtist").textContent = t.artist || "Spotify";
  }

  /* ---------- the picker ---------- */
  function parseLink(s) {
    const m = String(s).trim().match(/(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?|spotify:)(track|album|playlist|episode)[/:]([A-Za-z0-9]{22})/);
    return m ? { type: m[1], id: m[2], uri: `spotify:${m[1]}:${m[2]}` } : null;
  }
  async function fromLink(link) {
    const p = parseLink(link);
    if (!p) { note("That doesn't look like a Spotify link. Try Share, then Copy song link."); return; }
    let t = { uri: p.uri, name: "A song from Spotify", artist: "", art: "" };
    try {
      const o = await (await fetch(`/showcase-oembed?url=${encodeURIComponent(`https://open.spotify.com/${p.type}/${p.id}`)}`)).json();
      t = { ...t, name: o.title || t.name, art: o.thumbnail || "" };
    } catch { /* the embed still plays without the details */ }
    choose(t);
  }
  function choose(t) {
    save(t);
    close();
    play(t);
    if (window.PC && PC.voice) PC.voice.speak("[warmly] Excellent choice, darling. They will play it forever. [whispers] Or at least until the cake.", { show: true });
  }
  async function search(q) {
    const list = $("#eternalResults");
    list.innerHTML = `<li class="muted">Searching…</li>`;
    try {
      const j = await api(`/search?type=track&limit=8&q=${encodeURIComponent(q)}`);
      const items = (j.tracks && j.tracks.items) || [];
      if (!items.length) { list.innerHTML = `<li class="muted">Nothing found. Try the artist's name too.</li>`; return; }
      list.innerHTML = items.map((it, k) => `<li><button type="button" data-k="${k}"><span class="art" style="background-image:url('${esc((it.album.images.at(-1) || {}).url || "")}')"></span><span class="meta"><b>${esc(it.name)}</b><small>${esc(it.artists.map((a) => a.name).join(", "))}</small></span><span class="pick">Pick</span></button></li>`).join("");
      list.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
        const it = items[+b.dataset.k];
        choose({ uri: it.uri, name: it.name, artist: it.artists.map((a) => a.name).join(", "), art: (it.album.images[0] || {}).url || "" });
      }));
    } catch (e) {
      list.innerHTML = `<li class="muted">${e.message === "not connected" ? "Connect Spotify to search." : "Spotify search did not answer. Paste a link instead."}</li>`;
    }
  }

  let modal, toastT;
  function note(t) { $("#eternalNote").textContent = t; }
  function toast(t) {
    let el = $("#eternalToast");
    if (!el) { el = document.createElement("div"); el.id = "eternalToast"; document.body.appendChild(el); }
    el.textContent = t; el.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 4200);
  }
  async function open() {
    const connected = !!(await accessToken());
    modal.querySelector(".connect").hidden = connected || !clientId;
    modal.querySelector(".search").hidden = !connected;
    modal.querySelector(".noclient").hidden = !!clientId || connected;
    note("");
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add("on"));
    (connected ? $("#eternalQuery") : $("#eternalLink")).focus();
  }
  function close() { modal.classList.remove("on"); setTimeout(() => (modal.hidden = true), 250); }

  function build() {
    modal = document.createElement("div");
    modal.id = "eternalModal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "eternalTitle");
    modal.innerHTML = `
      <div class="sheet">
        <button type="button" class="x" aria-label="Close">✕</button>
        <span class="tag">Spotify · forever</span>
        <h3 id="eternalTitle">Your eternal song</h3>
        <p class="lede">The one they play at the send-off, and on every anniversary after. Choose wisely, darling. It is forever.</p>
        <div class="connect"><button type="button" class="btn spotify" id="eternalConnect">Connect Spotify</button><span class="note">Search every song and play it in full here (Premium)</span></div>
        <p class="noclient note">To search Spotify from here, set NEXT_PUBLIC_SPOTIFY_CLIENT_ID. You can still paste a link.</p>
        <form class="search" hidden><input id="eternalQuery" type="search" placeholder="Search a song or artist" autocomplete="off"><button class="btn" type="submit">Search</button></form>
        <ul id="eternalResults"></ul>
        <form class="paste"><label for="eternalLink">Or paste a Spotify link</label><div class="row"><input id="eternalLink" type="text" inputmode="url" placeholder="https://open.spotify.com/track/…"><button class="btn" type="submit">Play it</button></div></form>
        <p id="eternalNote" class="note" aria-live="polite"></p>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.querySelector(".x").addEventListener("click", close);
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) close(); });
    $("#eternalConnect").addEventListener("click", login);
    modal.querySelector(".search").addEventListener("submit", (e) => { e.preventDefault(); const q = $("#eternalQuery").value.trim(); if (q) search(q); });
    modal.querySelector(".paste").addEventListener("submit", (e) => { e.preventDefault(); fromLink($("#eternalLink").value); });

    const bar = document.createElement("div");
    bar.id = "eternalBar";
    bar.hidden = true;
    bar.innerHTML = `
      <span id="eternalArt" class="art" aria-hidden="true"></span>
      <span class="meta"><small>Eternal song</small><b id="eternalName"></b><span id="eternalArtist"></span></span>
      <button type="button" id="eternalToggle" class="ctl" aria-label="Play or pause the eternal song">▶</button>
      <button type="button" id="eternalChange" class="ctl" aria-label="Change the eternal song">↺</button>
      <div id="eternalEmbed" hidden></div>`;
    document.body.appendChild(bar);
    $("#eternalToggle").addEventListener("click", toggle);
    $("#eternalChange").addEventListener("click", open);
  }

  async function init() {
    build();
    const v = $("#vinyl");
    if (v) {
      v.setAttribute("role", "button");
      v.setAttribute("tabindex", "0");
      v.setAttribute("aria-label", "Choose your eternal song on Spotify");
      v.title = "Choose your eternal song";
      v.addEventListener("click", open);
      v.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
      const t = v.nextElementSibling;
      if (t && t.classList.contains("track-title")) t.id = "eternalTrack";
      const hint = document.createElement("p");
      hint.className = "eternal-hint";
      hint.textContent = "Tap the record to choose your eternal song";
      (t || v).after(hint);
    }
    try { clientId = (await (await fetch("/showcase-config")).json()).spotifyClientId || null; } catch { clientId = null; }
    const back = await handleRedirect();
    const t = saved();
    if (t) paintChosen(t);
    if (back) { document.getElementById("dispatch")?.scrollIntoView(); open(); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
