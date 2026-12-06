"""Map a one-word gift description to a single emoji.

Usage:
    from gift_emoji import gift_to_emoji
    gift_to_emoji("bike")   # -> "🚲"
    gift_to_emoji("Socks")  # -> "🧦"
    gift_to_emoji("xyz")    # -> "🎁" (fallback)

No dependencies. Lookup order:
  1. Curated gift synonyms (GIFT_EMOJIS)
  2. Official Unicode emoji names / name words (e.g. "guitar" -> 🎸)
  3. Fuzzy match to a curated word ("bicyle" -> 🚲)
  4. Closest fuzzy match over everything (always returns a best guess)
  FALLBACK only for empty input.
"""

import difflib
import re
import unicodedata

FALLBACK = "🎁"

# Curated synonyms -> emoji. Keys are lowercase, singular.
_GROUPS = {
    # Clothing & accessories
    "🧦": "sock socks stocking",
    "🧣": "scarf",
    "🧤": "glove gloves mitten mittens",
    "🧢": "cap hat beanie",
    "👕": "shirt tshirt t-shirt tee top",
    "🧥": "coat jacket hoodie sweater jumper",
    "👖": "jeans pants trousers",
    "👗": "dress",
    "👟": "sneaker sneakers trainers shoe shoes",
    "🥾": "boot boots",
    "🥿": "slipper slippers flats",
    "🩴": "sandal sandals flipflops",
    "👜": "bag handbag purse tote",
    "🎒": "backpack rucksack",
    "👛": "wallet",
    "🕶️": "sunglasses shades",
    "👓": "glasses",
    "⌚": "watch smartwatch",
    "💍": "ring",
    "📿": "necklace bracelet",
    "💎": "jewelry jewellery diamond gem earrings",
    "👔": "tie",
    "🩱": "swimsuit",
    "🥽": "goggles",
    # Beauty & self-care
    "🧴": "perfume cologne lotion cream skincare",
    "💄": "makeup lipstick cosmetics",
    "💅": "nailpolish manicure",
    "🛁": "bath bathbomb spa",
    "🕯️": "candle candles",
    "🧼": "soap",
    # Tech
    "📱": "phone smartphone iphone",
    "💻": "laptop computer macbook",
    "🎧": "headphones earphones earbuds airpods headset",
    "🔊": "speaker",
    "📷": "camera",
    "🎮": "game videogame console controller playstation xbox nintendo",
    "⌨️": "keyboard",
    "🖱️": "mouse",
    "🔋": "powerbank charger battery",
    "📺": "tv television",
    "💾": "usb",
    "📻": "radio",
    # Books, stationery, art
    "📚": "book books novel",
    "📓": "notebook journal diary",
    "🖊️": "pen pens",
    "✏️": "pencil pencils",
    "🖍️": "crayon crayons markers",
    "🎨": "paint paints art palette",
    "🖼️": "painting poster frame print",
    "📅": "calendar planner",
    "🗺️": "map",
    # Toys & games
    "🧸": "teddy teddybear plush plushie stuffie toy",
    "🧱": "lego bricks blocks",
    "🧩": "puzzle jigsaw",
    "🎲": "dice boardgame",
    "♟️": "chess",
    "🃏": "cards",
    "🪀": "yoyo",
    "🪁": "kite",
    "🚂": "train trainset",
    "🚗": "car toycar",
    "🪆": "doll dolls",
    "🤖": "robot",
    "🚁": "drone helicopter",
    "🚀": "rocket spaceship spacecraft",
    "🛹": "skateboard",
    "🛴": "scooter",
    "🚲": "bike bicycle",
    "⚽": "football soccer ball",
    "🏀": "basketball",
    "🎾": "tennis racket",
    "⛸️": "skates iceskates",
    "🎿": "ski skis",
    "🏂": "snowboard",
    "🧘": "yoga yogamat",
    "🏋️": "weights dumbbell dumbbells gym",
    # Music
    "🎸": "guitar",
    "🎹": "piano",
    "🥁": "drum drums",
    "🎻": "violin",
    "🎤": "microphone mic karaoke",
    "💿": "vinyl record cd album",
    "🎵": "music",
    # Food & drink
    "🍫": "chocolate chocolates",
    "🍬": "candy sweets",
    "🍪": "cookie cookies biscuits",
    "🍷": "wine",
    "🍾": "champagne prosecco",
    "🍺": "beer",
    "🥃": "whisky whiskey bourbon rum",
    "☕": "coffee",
    "🍵": "tea",
    "🧁": "cupcake",
    "🎂": "cake",
    "🧺": "hamper basket",
    "🍯": "honey",
    "🧀": "cheese",
    # Home & kitchen
    "🪴": "plant houseplant",
    "💐": "flowers bouquet",
    "🌹": "rose roses",
    "☂️": "umbrella",
    "🛏️": "pillow bedding",
    "🧶": "yarn knitting wool",
    "🍳": "pan cookware",
    "🔪": "knife knives",
    "🫖": "teapot kettle",
    "🥤": "bottle tumbler",
    "🍶": "mug cup",
    "🪞": "mirror",
    "🧳": "luggage suitcase",
    "🔦": "flashlight torch",
    "🧰": "toolbox tools",
    "🪛": "screwdriver",
    "⛺": "tent camping",
    "🎣": "fishing rod",
    # Experiences & misc
    "🎟️": "ticket tickets concert",
    "🎬": "movie film cinema",
    "✈️": "trip travel flight holiday vacation",
    "💳": "giftcard voucher card",
    "💵": "money cash",
    "🐶": "puppy dog",
    "🐱": "kitten cat",
    "🌟": "star",
    "❤️": "love",
    "🎄": "tree christmastree",
    "🎁": "gift present surprise",
}

GIFT_EMOJIS = {w: emoji for emoji, words in _GROUPS.items() for w in words.split()}

_EMOJI_RANGES = [
    (0x2600, 0x26FF),    # misc symbols (☂ ☕ ⚽ ⛺ ...)
    (0x1F300, 0x1F64F),  # pictographs + faces
    (0x1F680, 0x1F6FF),  # transport & map
    (0x1F900, 0x1F9FF),  # supplemental pictographs
    (0x1FA70, 0x1FAFF),  # extended pictographs
]
_SKIP = set(range(0x1F3FB, 0x1F400))  # skin-tone modifiers

# U+1F546..1F5FF is mostly plain symbols, not emojis: keep only the real ones.
_KEEP_1F5 = set("🕉🕊🕋🕌🕍🕎🕐🕑🕒🕓🕔🕕🕖🕗🕘🕙🕚🕛🕜🕝🕞🕟🕠🕡🕢🕣🕤🕥🕦🕧🕯🕰🕳🕴🕵🕶🕷🕸🕹🕺🖇🖊🖋🖌🖍🖐🖕🖖🖤🖥🖨🖱🖲🖼🗂🗃🗄🗑🗒🗓🗜🗝🗞🗡🗣🗨🗯🗳🗺🗻🗼🗽🗾🗿")
# U+2600..26FF is the same: keep only the real emojis.
_KEEP_26 = set("☀☁☂☃☄☎☑☔☕☘☝☠☢☣☦☪☮☯☸☹☺♀♂♈♉♊♋♌♍♎♏♐♑♒♓♟♠♣♥♦♨♻♾♿⚒⚓⚔⚕⚖⚗⚙⚛⚜⚠⚡⚧⚪⚫⚰⚱⚽⚾⛄⛅⛈⛎⛏⛑⛓⛔⛩⛪⛰⛱⛲⛳⛴⛵⛷⛸⛹⛺⛽")
_SKIP |= {cp for cp in range(0x2600, 0x2700) if chr(cp) not in _KEEP_26}
_SKIP |= {cp for cp in range(0x1F546, 0x1F600) if chr(cp) not in _KEEP_1F5}

_STOPWORDS = {"with", "and", "of", "the", "in", "on", "a", "face", "sign", "symbol", "black", "white"}


def _build_unicode_index():
    """Map every emoji's official name (and each word in it) to the emoji."""
    entries = []
    for lo, hi in _EMOJI_RANGES:
        for cp in range(lo, hi + 1):
            if cp in _SKIP:
                continue
            name = unicodedata.name(chr(cp), "")
            if name:
                entries.append((name.lower(), chr(cp)))
    entries.sort(key=lambda e: len(e[0]))  # shorter, more specific names claim words first
    index = {}
    for name, ch in entries:
        index.setdefault(name, ch)
    for name, ch in entries:
        for w in name.replace("-", " ").split():
            if len(w) > 2 and w not in _STOPWORDS:
                index.setdefault(w, ch)
    return index


UNICODE_EMOJIS = _build_unicode_index()
# Curated words override Unicode names.
ALL_EMOJIS = {**UNICODE_EMOJIS, **GIFT_EMOJIS}
_GIFT_KEYS = list(GIFT_EMOJIS)
_ALL_KEYS = list(ALL_EMOJIS)


def _normalize(text: str) -> str:
    return re.sub(r"[^a-z0-9 -]", "", text.strip().lower()).strip()


def _singulars(word: str):
    yield word
    if word.endswith("ies"):
        yield word[:-3] + "y"
    if word.endswith("es"):
        yield word[:-2]
    if word.endswith("s"):
        yield word[:-1]


LOW_CONFIDENCE_MESSAGE = "Interesting choice of a gift, no guarantees"
CONFIDENCE_THRESHOLD = 0.75  # similarity below this counts as a wild guess


def match_gift(text: str, fallback: str = FALLBACK) -> dict:
    """Return {"emoji", "confident", "message"} for a gift word.

    "message" is None when the match is clear, or LOW_CONFIDENCE_MESSAGE when the
    emoji is only a low-confidence best guess.
    """
    def result(emoji, confident):
        return {"emoji": emoji, "confident": confident,
                "message": None if confident else LOW_CONFIDENCE_MESSAGE}

    word = _normalize(text)
    if not word:
        return result(fallback, False)
    candidates = list(dict.fromkeys(_singulars(word)))

    # 1. Exact hit (curated words first, then Unicode names / name words).
    for w in candidates:
        if w in ALL_EMOJIS:
            return result(ALL_EMOJIS[w], True)

    # 2. Close typo of a curated gift word ("bicyle" -> bicycle).
    for w in candidates:
        m = difflib.get_close_matches(w, _GIFT_KEYS, n=1, cutoff=CONFIDENCE_THRESHOLD)
        if m:
            return result(GIFT_EMOJIS[m[0]], True)

    # 3. Best guess across everything, no cutoff: always picks something.
    best, best_score = None, 0.0
    for w in candidates:
        for key in difflib.get_close_matches(w, _ALL_KEYS, n=1, cutoff=0.0):
            score = difflib.SequenceMatcher(None, w, key).ratio()
            if score > best_score:
                best, best_score = key, score
    if not best:
        return result(fallback, False)
    return result(ALL_EMOJIS[best], best_score >= CONFIDENCE_THRESHOLD)


def gift_to_emoji(text: str, fallback: str = FALLBACK) -> str:
    """Return just the most probable emoji for a gift word. Never fails."""
    return match_gift(text, fallback)["emoji"]


if __name__ == "__main__":
    import sys
    tests = ["bike", "Socks", "perfume", "trumpet", "books", "bicyle", "chocolat",
             "headfones", "penguin", "skatebord", "drone", "slippers", "xyz", ""]
    for arg in sys.argv[1:] or tests:
        r = match_gift(arg)
        print(f"{arg!r:12} -> {r['emoji']}  {r['message'] or ''}")
