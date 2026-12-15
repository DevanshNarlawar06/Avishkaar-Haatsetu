export const BRAND = { name: "HaatSetu Bazaar", taglineHi: "हाथ का हुनर, सीधा बाज़ार तक।" } as const;

export const STUDIO_URL = (process.env.NEXT_PUBLIC_STUDIO_URL || "https://haathsetu.vercel.app").replace(/\/$/, "");

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
