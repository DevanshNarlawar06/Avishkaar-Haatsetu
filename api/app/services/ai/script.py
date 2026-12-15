"""Which script a language is written in, and whether a text is in it.

Whisper is told the language, but it still writes Marathi or Telugu in Latin
letters now and then, and an English screen gives it no hint at all. These
helpers let the caller notice that and ask for the right script.
"""

from __future__ import annotations

# Unicode blocks of the Indian scripts, by our language codes.
_BLOCKS: dict[str, tuple[int, int]] = {
    "deva": (0x0900, 0x097F),
    "beng": (0x0980, 0x09FF),
    "guru": (0x0A00, 0x0A7F),
    "gujr": (0x0A80, 0x0AFF),
    "orya": (0x0B00, 0x0B7F),
    "taml": (0x0B80, 0x0BFF),
    "telu": (0x0C00, 0x0C7F),
    "knda": (0x0C80, 0x0CFF),
    "mlym": (0x0D00, 0x0D7F),
}
SCRIPT_OF: dict[str, str] = {
    "hi": "deva", "mr": "deva", "ne": "deva", "sa": "deva", "mai": "deva", "kok": "deva",
    "doi": "deva", "brx": "deva",
    "bn": "beng", "as": "beng",
    "pa": "guru", "gu": "gujr", "or": "orya", "ta": "taml", "te": "telu", "kn": "knda",
    "ml": "mlym",
}
NAMES: dict[str, str] = {
    "hi": "Hindi", "mr": "Marathi", "ne": "Nepali", "sa": "Sanskrit", "bn": "Bengali",
    "as": "Assamese", "pa": "Punjabi", "gu": "Gujarati", "or": "Odia", "ta": "Tamil",
    "te": "Telugu", "kn": "Kannada", "ml": "Malayalam", "mai": "Maithili", "kok": "Konkani",
    "doi": "Dogri", "brx": "Bodo",
}

# A line of everyday craft talk in each language, handed to Whisper as its
# prompt. Whisper copies the prompt's script and spelling, so this is the
# strongest hint it takes. No names in them: on a silent clip Whisper can echo
# its prompt, and an echoed name would be saved as hers.
WHISPER_PROMPT: dict[str, str] = {
    "hi": "नमस्ते। मैं हाथ से कपड़ा बुनती हूँ, यह मेरे गाँव का काम है।",
    "mr": "नमस्कार. मी हाताने कापड विणते, हे आमच्या गावचं काम आहे.",
    "te": "నమస్కారం. నేను చేనేత పని చేస్తాను, ఇది మా ఊరి పని.",
    "ta": "வணக்கம். நான் கைத்தறி நெசவு செய்கிறேன், இது எங்கள் ஊர் வேலை.",
    "bn": "নমস্কার। আমি হাতে কাপড় বুনি, এটা আমাদের গ্রামের কাজ।",
    "gu": "નમસ્તે. હું હાથે કાપડ વણું છું, આ અમારા ગામનું કામ છે.",
    "kn": "ನಮಸ್ಕಾರ. ನಾನು ಕೈಮಗ್ಗದ ಕೆಲಸ ಮಾಡುತ್ತೇನೆ, ಇದು ನಮ್ಮ ಊರಿನ ಕೆಲಸ.",
    "ml": "നമസ്കാരം. ഞാൻ കൈത്തറി നെയ്ത്ത് ചെയ്യുന്നു, ഇത് ഞങ്ങളുടെ ഗ്രാമത്തിലെ ജോലിയാണ്.",
    "pa": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ। ਮੈਂ ਹੱਥ ਨਾਲ ਕੱਪੜਾ ਬੁਣਦੀ ਹਾਂ, ਇਹ ਸਾਡੇ ਪਿੰਡ ਦਾ ਕੰਮ ਹੈ।",
}


def base(language: str | None) -> str:
    return (language or "").split("-")[0].lower()


def has_script(language: str | None) -> bool:
    """Is this a language we expect in its own (non-Latin) script?"""
    return base(language) in SCRIPT_OF


def share_in_script(text: str, language: str | None) -> float:
    """Share of the letters in `text` written in `language`'s script, 0 to 1."""
    block = _BLOCKS.get(SCRIPT_OF.get(base(language), ""))
    letters = [c for c in text if c.isalpha()]
    if not block or not letters:
        return 0.0
    lo, hi = block
    return sum(lo <= ord(c) <= hi for c in letters) / len(letters)


def is_latin(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    return bool(letters) and sum(c.isascii() for c in letters) / len(letters) > 0.8


def in_right_script(text: str, language: str | None) -> bool:
    """True when the text is (mostly) in the language's own script."""
    if not has_script(language) or not text.strip():
        return True
    return share_in_script(text, language) >= 0.6


def name_of(language: str | None) -> str:
    return NAMES.get(base(language), "English")
