/**
 * Copy for the landing page, in every scheduled language. Layout code never
 * holds words. en.json and hi.json are written by hand; the other 21 are
 * generated from en.json by api/scripts/translate_content.py (Bhashini, or
 * Gemini without Bhashini keys) and committed. To change a sentence, edit
 * en.json and hi.json, then run that script with --force.
 */
import { LANGUAGES, isLang, type LangCode } from "@/i18n/languages";

import as from "./home/as.json";
import bn from "./home/bn.json";
import brx from "./home/brx.json";
import doi from "./home/doi.json";
import en from "./home/en.json";
import gu from "./home/gu.json";
import hi from "./home/hi.json";
import kn from "./home/kn.json";
import kok from "./home/kok.json";
import ks from "./home/ks.json";
import mai from "./home/mai.json";
import ml from "./home/ml.json";
import mni from "./home/mni.json";
import mr from "./home/mr.json";
import ne from "./home/ne.json";
import or from "./home/or.json";
import pa from "./home/pa.json";
import sa from "./home/sa.json";
import sat from "./home/sat.json";
import sd from "./home/sd.json";
import ta from "./home/ta.json";
import te from "./home/te.json";
import ur from "./home/ur.json";

export type Copy = typeof en;
export type Locale = LangCode;

export const LOCALES = LANGUAGES.map((l) => ({ code: l.code, label: l.native, english: l.english }));

export function resolveLocale(value: string | string[] | undefined): Locale {
  const v = Array.isArray(value) ? value[0] : value;
  return isLang(v) ? v : "en";
}

export const COPY: Record<Locale, Copy> = {
  en, hi, bn, mr, te, ta, gu, ur, kn, or, ml, pa, as, mai, sat, ks, ne, kok, sd, doi, mni, brx, sa,
};
