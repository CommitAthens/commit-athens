"""Generate the data files the TypeScript gift matcher needs.

    npm run gen:gift-emoji

Writes two committed files next to src/lib/gift-emoji/index.ts:

  unicode-emoji.json  [name, emoji] for every emoji the reference keeps (same
                      ranges, allowlists and skin-tone exclusion), in code
                      point order. Emojis that only render as emoji with U+FE0F
                      get it appended; code points that are not a real (RGI)
                      emoji either way are dropped. The RGI check runs in Node.
  parity.json         What the Python reference (scripts/gift_emoji.py)
                      returns for ~1,000 single words, using the CURRENT
                      synonyms.json. The TS tests check the port against it.

Uses only the standard library, plus `node` for the RGI check. The table is
pinned to the Unicode version of the Python that generated it; rerun after a
Python upgrade to pick up new emojis.
"""

import json
import os
import subprocess
import sys
import unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "lib", "gift-emoji")
sys.path.insert(0, HERE)

import gift_emoji as ref  # noqa: E402  (the teammate's reference, unmodified)

# Run the reference against the app's current curated table, not its built-in copy.
with open(os.path.join(OUT, "synonyms.json"), encoding="utf-8") as f:
    groups = json.load(f)
ref.GIFT_EMOJIS = {w: e for g in groups.values() for e, ws in g.items() for w in ws.split()}
ref.ALL_EMOJIS = {**ref.UNICODE_EMOJIS, **ref.GIFT_EMOJIS}
ref._GIFT_KEYS = list(ref.GIFT_EMOJIS)
ref._ALL_KEYS = list(ref.ALL_EMOJIS)

# --- unicode-emoji.json ------------------------------------------------------

entries = []
for lo, hi in ref._EMOJI_RANGES:
    for cp in range(lo, hi + 1):
        if cp in ref._SKIP:
            continue
        name = unicodedata.name(chr(cp), "")
        if name:
            entries.append([name.lower(), chr(cp)])

RGI_JS = r"""
const rgi = new RegExp("^\\p{RGI_Emoji}$", "v");
const chars = JSON.parse(require("fs").readFileSync(0, "utf8"));
process.stdout.write(JSON.stringify(chars.map((c) =>
  rgi.test(c) ? c : rgi.test(c + "️") ? c + "️" : null)));
"""
fixed = json.loads(subprocess.run(
    ["node", "-e", RGI_JS], input=json.dumps([c for _, c in entries]),
    capture_output=True, text=True, encoding="utf-8", check=True).stdout)

table, dropped = [], []
for (name, ch), emoji in zip(entries, fixed):
    if emoji:
        table.append([name, emoji])
    else:
        dropped.append(f"U+{ord(ch):04X} {name}")

with open(os.path.join(OUT, "unicode-emoji.json"), "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(e, ensure_ascii=False) for e in table) + "\n]\n")

# --- parity.json -------------------------------------------------------------

inputs = ["bike", "Socks", "books", "penguin", "trumpet", "bicyle", "headfones", "skatebord",
          "chocolat", "spaceship", "umbrella", "xyz", "kombucha", "", "perfume", "drone",
          "slippers", "car", "hot", "finger", "bus", "dress", "glasses", "candies", "puzzles",
          "BIKE!!", "  Lego  ", "t-shirt", "iphone 15", "ps5", "e-reader", "qwerty", "asdfgh",
          "blorp", "zzzz", "q", "1234", "--", "kombu", "glorp", "snorkel", "jetpack", "waffle",
          "kimono", "harmonica", "telescope", "hammock", "lantern", "bonsai", "mochi"]
curated = list(ref.GIFT_EMOJIS)
inputs += curated
inputs += [w + "s" for w in curated[::3]] + [w[:-1] + "ies" for w in curated if w.endswith("y")]
for w in curated:
    if len(w) >= 5:
        mid = len(w) // 2
        inputs.append(w[:mid] + w[mid + 1:])                    # dropped letter
        inputs.append(w[0] + w[2] + w[1] + w[3:])               # swapped letters
unicode_words = sorted(ref.UNICODE_EMOJIS)
inputs += unicode_words[::6]
inputs += [w[:-1] for w in unicode_words[::90] if len(w) > 4]   # near-misses, best-guess path

seen, cases = set(), []
for text in inputs:
    if text in seen:
        continue
    seen.add(text)
    r = ref.match_gift(text)
    cases.append({"input": text, "emoji": r["emoji"], "confident": r["confident"]})

with open(os.path.join(OUT, "parity.json"), "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(c, ensure_ascii=False) for c in cases) + "\n]\n")

print(f"unicode-emoji.json: {len(table)} emojis (Unicode {unicodedata.unidata_version}), "
      f"{sum(e[1].endswith(chr(0xFE0F)) for e in table)} with U+FE0F added, {len(dropped)} dropped")
for d in dropped:
    print("  dropped (not an RGI emoji):", d)
print(f"parity.json: {len(cases)} cases")
