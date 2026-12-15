"""The 22 languages of the Eighth Schedule, plus English.

`bhashini` is the code Bhashini expects where it differs from ours (Konkani is
"gom" there). `rtl` marks scripts read right to left.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Language:
    code: str
    english: str
    native: str
    bhashini: str
    rtl: bool = False


LANGUAGES: list[Language] = [
    Language("en", "English", "English", "en"),
    Language("hi", "Hindi", "हिंदी", "hi"),
    Language("bn", "Bengali", "বাংলা", "bn"),
    Language("mr", "Marathi", "मराठी", "mr"),
    Language("te", "Telugu", "తెలుగు", "te"),
    Language("ta", "Tamil", "தமிழ்", "ta"),
    Language("gu", "Gujarati", "ગુજરાતી", "gu"),
    Language("ur", "Urdu", "اردو", "ur", rtl=True),
    Language("kn", "Kannada", "ಕನ್ನಡ", "kn"),
    Language("or", "Odia", "ଓଡ଼ିଆ", "or"),
    Language("ml", "Malayalam", "മലയാളം", "ml"),
    Language("pa", "Punjabi", "ਪੰਜਾਬੀ", "pa"),
    Language("as", "Assamese", "অসমীয়া", "as"),
    Language("mai", "Maithili", "मैथिली", "mai"),
    Language("sat", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "sat"),
    Language("ks", "Kashmiri", "کٲشُر", "ks", rtl=True),
    Language("ne", "Nepali", "नेपाली", "ne"),
    Language("kok", "Konkani", "कोंकणी", "gom"),
    Language("sd", "Sindhi", "سنڌي", "sd", rtl=True),
    Language("doi", "Dogri", "डोगरी", "doi"),
    Language("mni", "Manipuri", "ꯃꯤꯇꯩꯂꯣꯟ", "mni"),
    Language("brx", "Bodo", "बड़ो", "brx"),
    Language("sa", "Sanskrit", "संस्कृतम्", "sa"),
]

BY_CODE = {lang.code: lang for lang in LANGUAGES}


def get(code: str) -> Language | None:
    return BY_CODE.get(code)
