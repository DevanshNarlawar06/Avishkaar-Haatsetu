/**
 * Copy for the landing page, in every language we ship. Layout code never
 * holds words: to add a language, copy the `en` block, translate it, and add
 * the code to LOCALES. Keep it short: the people we build for read little.
 */

export const LOCALES = [
  { code: "en", label: "English", short: "EN" },
  { code: "hi", label: "हिंदी", short: "हिं" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

export function resolveLocale(value: string | string[] | undefined): Locale {
  const v = Array.isArray(value) ? value[0] : value;
  return LOCALES.some((l) => l.code === v) ? (v as Locale) : "en";
}

const en = {
  skip: "Skip to content",
  nav: { how: "How it works", film: "The film", passport: "Craft Passport", console: "For programmes" },
  cta: "Open the app",
  hero: {
    eyebrow: "For India’s makers",
    title: ["Made by hand.", "Sold by the maker."],
    body: "Speak about your work in your own language. HaatSetu makes the listing, works out a fair price and signs a Craft Passport any buyer can check.",
    primary: "Start with your voice",
    secondary: "See a passport",
    watch: "Watch the film",
    phone: {
      listening: "Listening…",
      said: "This stole took me eighteen hours. Sujani stitch, the way my mother taught me.",
    },
  },
  film: {
    eyebrow: "The film",
    title: ["One minute.", "One maker’s day."],
    sound: "Watch with sound",
    mute: "Mute",
  },
  how: {
    eyebrow: "How it works",
    title: "Three steps. No typing.",
    steps: [
      { title: "Speak", body: "Tap the button and talk about the piece, in any language." },
      { title: "Snap", body: "One to three photos. We clean up the best one." },
      { title: "Say yes", body: "See the story and the fair price. Nothing goes out until you say yes." },
    ],
  },
  reel: {
    eyebrow: "Made for sharing",
    title: ["Then a few clips", "become a reel."],
    body: "Her own clips, cut into a reel with her name and her town on it. She checks it, then shares it to Instagram or WhatsApp in one tap.",
    caption: "Hand-stitched in Kolhapur",
    maker: "Kamla Devi · Kolhapur",
    share: "Share to Instagram",
    sample: "Sample reel",
  },
  passport: {
    eyebrow: "The Craft Passport",
    title: "Every piece carries proof of who made it.",
    body: "A QR on the tag opens a signed record. Change one letter and the check fails, so a copy cannot pass as the real thing.",
    points: ["Who made it, and where", "How many hours of handwork", "How much of the price pays the maker"],
    sample: "Example passport",
    open: "Open a live passport",
  },
  promise: {
    eyebrow: "For the people, by the people",
    title: "Built around three promises.",
    items: [
      { title: "A wage floor", body: "Hours and costs set a price that cannot be pushed below a fair wage, by anyone." },
      { title: "The maker’s yes, always", body: "No post, price or message goes out without the maker’s own approval." },
      { title: "In your language", body: "Voice first, read aloud, Hindi first. Built for a first smartphone on a weak signal." },
    ],
  },
  closing: {
    title: "Bring your craft. We will bring the market.",
    tagline: "The voice-first marketplace for India’s makers",
    primary: "Open the app",
    apk: "Android app",
  },
  footer: {
    console: "Programme console",
    code: "Source code",
    note: "Made for AVISHKAAR · Digital Empowerment for Rural Communities",
    photos: "Craft photos: Wikimedia Commons",
  },
};

export type Copy = typeof en;

const hi: Copy = {
  skip: "सीधे सामग्री पर जाएँ",
  nav: { how: "कैसे काम करता है", film: "फ़िल्म", passport: "शिल्प पासपोर्ट", console: "संस्थाओं के लिए" },
  cta: "ऐप खोलें",
  hero: {
    eyebrow: "भारत के कारीगरों के लिए",
    title: ["हाथ का हुनर,", "सीधा बाज़ार तक।"],
    body: "अपनी भाषा में अपने काम के बारे में बोलिए। हाटसेतु लिस्टिंग बनाता है, सही दाम निकालता है और शिल्प पासपोर्ट पर मुहर लगाता है, जिसे कोई भी खरीदार जाँच सकता है।",
    primary: "बोलकर शुरू करें",
    secondary: "पासपोर्ट देखें",
    watch: "फ़िल्म देखें",
    phone: {
      listening: "सुन रहे हैं…",
      said: "इस दुपट्टे में अठारह घंटे लगे। सुजनी कढ़ाई, जैसे माँ ने सिखाई थी।",
    },
  },
  film: {
    eyebrow: "फ़िल्म",
    title: ["एक मिनट।", "एक कारीगर का दिन।"],
    sound: "आवाज़ के साथ देखें",
    mute: "आवाज़ बंद",
  },
  how: {
    eyebrow: "कैसे काम करता है",
    title: "तीन कदम। कुछ लिखना नहीं।",
    steps: [
      { title: "बोलिए", body: "बटन दबाइए और अपनी चीज़ के बारे में किसी भी भाषा में बोलिए।" },
      { title: "फ़ोटो", body: "एक से तीन फ़ोटो। सबसे अच्छी हम साफ़ कर देते हैं।" },
      { title: "हाँ कहिए", body: "कहानी और सही दाम देखिए। आपकी हाँ के बिना कुछ नहीं जाता।" },
    ],
  },
  reel: {
    eyebrow: "बाँटने के लिए बना",
    title: ["फिर कुछ क्लिप", "बन जाते हैं रील।"],
    body: "उनके अपने क्लिप, उनके नाम और शहर के साथ एक रील में। वे देख लेती हैं, फिर एक टैप में इंस्टाग्राम या व्हाट्सऐप पर भेज देती हैं।",
    caption: "कोल्हापुर में हाथ से सिला",
    maker: "कमला देवी · कोल्हापुर",
    share: "इंस्टाग्राम पर भेजें",
    sample: "नमूना रील",
  },
  passport: {
    eyebrow: "शिल्प पासपोर्ट",
    title: "हर चीज़ के साथ सबूत कि उसे किसने बनाया।",
    body: "टैग पर लगा QR एक मुहर लगा रिकॉर्ड खोलता है। एक अक्षर भी बदला तो जाँच विफल, इसलिए नकल असली नहीं बन सकती।",
    points: ["किसने बनाया, और कहाँ", "कितने घंटे का हाथ का काम", "दाम का कितना हिस्सा कारीगर को"],
    sample: "नमूना पासपोर्ट",
    open: "असली पासपोर्ट खोलें",
  },
  promise: {
    eyebrow: "जनता के लिए, जनता द्वारा",
    title: "तीन वादों पर बना।",
    items: [
      { title: "मज़दूरी पक्की", body: "घंटे और लागत से ऐसा दाम बनता है जो सही मज़दूरी से नीचे नहीं जा सकता।" },
      { title: "हमेशा आपकी हाँ", body: "कोई पोस्ट, दाम या संदेश कारीगर की हाँ के बिना नहीं जाता।" },
      { title: "आपकी भाषा", body: "आवाज़ से चलता है, पढ़कर सुनाता है। पहले स्मार्टफ़ोन और कमज़ोर नेटवर्क के लिए बना।" },
    ],
  },
  closing: {
    title: "आप हुनर लाइए। बाज़ार हम लाएँगे।",
    tagline: "भारत के कारीगरों का, आवाज़ से चलने वाला बाज़ार",
    primary: "ऐप खोलें",
    apk: "एंड्रॉइड ऐप",
  },
  footer: {
    console: "कार्यक्रम कंसोल",
    code: "सोर्स कोड",
    note: "AVISHKAAR के लिए बना · ग्रामीण समुदायों का डिजिटल सशक्तिकरण",
    photos: "शिल्प की तस्वीरें: विकिमीडिया कॉमन्स",
  },
};

export const COPY: Record<Locale, Copy> = { en, hi };
