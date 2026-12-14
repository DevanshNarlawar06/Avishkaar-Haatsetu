/**
 * The 22 languages of the Eighth Schedule, plus English. Mirrors
 * api/app/services/i18n/languages.py; keep the two in step.
 * `speech` is the voice the phone uses to read a screen aloud.
 */
export const LANGUAGES = [
  { code: "en", english: "English", native: "English", speech: "en-IN" },
  { code: "hi", english: "Hindi", native: "हिंदी", speech: "hi-IN" },
  { code: "bn", english: "Bengali", native: "বাংলা", speech: "bn-IN" },
  { code: "mr", english: "Marathi", native: "मराठी", speech: "mr-IN" },
  { code: "te", english: "Telugu", native: "తెలుగు", speech: "te-IN" },
  { code: "ta", english: "Tamil", native: "தமிழ்", speech: "ta-IN" },
  { code: "gu", english: "Gujarati", native: "ગુજરાતી", speech: "gu-IN" },
  { code: "ur", english: "Urdu", native: "اردو", speech: "ur-IN", rtl: true },
  { code: "kn", english: "Kannada", native: "ಕನ್ನಡ", speech: "kn-IN" },
  { code: "or", english: "Odia", native: "ଓଡ଼ିଆ", speech: "or-IN" },
  { code: "ml", english: "Malayalam", native: "മലയാളം", speech: "ml-IN" },
  { code: "pa", english: "Punjabi", native: "ਪੰਜਾਬੀ", speech: "pa-IN" },
  { code: "as", english: "Assamese", native: "অসমীয়া", speech: "as-IN" },
  { code: "mai", english: "Maithili", native: "मैथिली", speech: "hi-IN" },
  { code: "sat", english: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", speech: "hi-IN" },
  { code: "ks", english: "Kashmiri", native: "کٲشُر", speech: "ur-IN", rtl: true },
  { code: "ne", english: "Nepali", native: "नेपाली", speech: "ne-NP" },
  { code: "kok", english: "Konkani", native: "कोंकणी", speech: "mr-IN" },
  { code: "sd", english: "Sindhi", native: "سنڌي", speech: "ur-IN", rtl: true },
  { code: "doi", english: "Dogri", native: "डोगरी", speech: "hi-IN" },
  { code: "mni", english: "Manipuri", native: "ꯃꯤꯇꯩꯂꯣꯟ", speech: "bn-IN" },
  { code: "brx", english: "Bodo", native: "बड़ो", speech: "hi-IN" },
  { code: "sa", english: "Sanskrit", native: "संस्कृतम्", speech: "hi-IN" },
] as const satisfies readonly { code: string; english: string; native: string; speech: string; rtl?: boolean }[];

export type LangCode = (typeof LANGUAGES)[number]["code"];

export function isLang(v: unknown): v is LangCode {
  return typeof v === "string" && LANGUAGES.some((l) => l.code === v);
}

export function langInfo(code: string) {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function isRtl(code: string): boolean {
  return "rtl" in langInfo(code);
}
