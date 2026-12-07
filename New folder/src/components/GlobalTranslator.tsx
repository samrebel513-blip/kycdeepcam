import { useEffect, useRef } from "react";
import { CORE_TRANSLATIONS } from "../data/coreTranslations";

interface GlobalTranslatorProps {
  targetLanguage: string;
}

const CACHE_PREFIX = "kyc_deep_cam_i18n_v1_";
const MAX_CACHE_ENTRIES = 1200;

const origTextMap = new WeakMap<Text, string>();
const lastAppliedTextMap = new WeakMap<Text, string>();
const origAttrMap = new WeakMap<Element, { placeholder?: string; title?: string }>();
const lastAppliedAttrMap = new WeakMap<Element, { placeholder?: string; title?: string }>();

const memoryCache = new Map<string, Map<string, string>>();
const inflightStrings = new Map<string, Set<string>>();

function getLangCache(lang: string): Map<string, string> {
  let map = memoryCache.get(lang);
  if (map) return map;

  map = new Map<string, string>();
  const builtIn = CORE_TRANSLATIONS[lang];
  if (builtIn) {
    Object.entries(builtIn).forEach(([k, v]) => map!.set(k, v));
  }

  try {
    const saved = localStorage.getItem(`${CACHE_PREFIX}${lang}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object") {
        Object.entries(parsed).forEach(([k, v]) => {
          if (typeof v === "string" && !map!.has(k)) {
            map!.set(k, v);
          }
        });
      }
    }
  } catch {
    // ignore storage errors
  }

  memoryCache.set(lang, map);
  return map;
}

function saveLangCache(lang: string, map: Map<string, string>) {
  try {
    const entries = Array.from(map.entries()).slice(-MAX_CACHE_ENTRIES);
    const obj: Record<string, string> = {};
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

function isTechnicalNonTranslatable(trimmed: string): boolean {
  if (!trimmed || trimmed.length > 450) return true;
  // Must contain at least one letter
  if (!/[a-zA-Z\u00C0-\u024F]/.test(trimmed)) return true;
  // Emails or URLs
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  // License keys, UUID-like tokens, hex hashes, crypto wallet addresses
  if (/^KDC-[A-Z0-9\-]+$/i.test(trimmed)) return true;
  if (/^[0-9a-f]{1,8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return true;
  }
  if (/^(bc1[a-z0-9]{20,}|0x[a-fA-F0-9]{20,}|T[A-Za-z1-9]{25,})$/.test(trimmed)) return true;
  if (!/\s/.test(trimmed) && trimmed.length >= 26 && /^[A-Za-z0-9]+$/.test(trimmed)) return true;
  // Time strings (09:23:52 AM) or pure unit tokens (60 FPS, 1080p)
  if (/^\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?$/i.test(trimmed)) return true;
  if (/^\d+(\.\d+)?\s*(FPS|MB|GB|KB|TB|MS|PX|%)$/i.test(trimmed)) return true;
  return false;
}

function isNodeExcluded(node: Node): boolean {
  const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === "SCRIPT" ||
    tag === "STYLE" ||
    tag === "NOSCRIPT" ||
    tag === "TEXTAREA" ||
    tag === "CODE" ||
    tag === "PRE" ||
    tag === "SVG"
  ) {
    return true;
  }
  if (el.closest('[data-no-translate="true"]')) return true;
  return false;
}

async function fetchSingleTranslation(text: string, targetLang: string): Promise<string> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0]
          .map((seg: unknown[]) => (typeof seg?.[0] === "string" ? seg[0] : ""))
          .join("")
          .trim();
        if (joined) return joined;
      }
    }
  } catch {
    // fallback below
  }

  try {
    const pairLang = targetLang === "iw" ? "he" : targetLang;
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(
        `en|${pairLang}`
      )}`
    );
    if (res.ok) {
      const json = await res.json();
      const out = json?.responseData?.translatedText;
      if (typeof out === "string" && out.trim()) return out.trim();
    }
  } catch {
    // keep original on failure
  }

  return text;
}

async function fetchBatchTranslations(
  items: string[],
  targetLang: string
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (items.length === 0) return result;

  const cleanLines = items.map((s) => s.replace(/\r?\n/g, " ").trim());
  const joined = cleanLines.join("\n");

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(joined)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const fullTranslated = data[0]
          .map((seg: unknown[]) => (typeof seg?.[0] === "string" ? seg[0] : ""))
          .join("");
        const outLines = fullTranslated.split("\n");
        if (outLines.length === items.length) {
          items.forEach((orig, idx) => {
            const translated = (outLines[idx] || "").trim();
            result.set(orig, translated || orig);
          });
          return result;
        }
      }
    }
  } catch {
    // fall through to individual chunked translation
  }

  // Individual fallback with concurrency limit 5 for strict 1:1 accuracy
  const concurrency = 5;
  for (let i = 0; i < items.length; i += concurrency) {
    const slice = items.slice(i, i + concurrency);
    const resolved = await Promise.all(
      slice.map(async (orig) => [orig, await fetchSingleTranslation(orig, targetLang)] as const)
    );
    resolved.forEach(([orig, translated]) => result.set(orig, translated));
  }
  return result;
}

export default function GlobalTranslator({ targetLanguage }: GlobalTranslatorProps) {
  const activeLangRef = useRef<string>(targetLanguage);
  activeLangRef.current = targetLanguage;

  useEffect(() => {
    const rootEl = document.getElementById("root") || document.body;
    if (!rootEl) return;

    let isDisposed = false;
    let scanTimer: ReturnType<typeof setTimeout> | null = null;
    let isMutatingSelf = false;

    const restoreAllEnglish = () => {
      isMutatingSelf = true;
      try {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          const textNode = node as Text;
          const orig = origTextMap.get(textNode);
          if (orig !== undefined && textNode.nodeValue !== orig) {
            textNode.nodeValue = orig;
          }
          lastAppliedTextMap.delete(textNode);
          node = walker.nextNode();
        }

        const allEls = rootEl.querySelectorAll("[placeholder], [title]");
        allEls.forEach((el) => {
          const origAttrs = origAttrMap.get(el);
          if (origAttrs) {
            if (origAttrs.placeholder !== undefined && el.getAttribute("placeholder") !== origAttrs.placeholder) {
              el.setAttribute("placeholder", origAttrs.placeholder);
            }
            if (origAttrs.title !== undefined && el.getAttribute("title") !== origAttrs.title) {
              el.setAttribute("title", origAttrs.title);
            }
          }
          lastAppliedAttrMap.delete(el);
        });
      } finally {
        isMutatingSelf = false;
      }
    };

    if (!targetLanguage || targetLanguage === "en") {
      restoreAllEnglish();
      return;
    }

    const lang = targetLanguage;
    const cache = getLangCache(lang);

    const applyAndCollectMissing = () => {
      if (isDisposed || activeLangRef.current !== lang) return;
      isMutatingSelf = true;
      const missingSet = new Set<string>();
      let inflight = inflightStrings.get(lang);
      if (!inflight) {
        inflight = new Set<string>();
        inflightStrings.set(lang, inflight);
      }

      try {
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
        let node: Node | null = walker.nextNode();
        while (node) {
          const textNode = node as Text;
          if (!isNodeExcluded(textNode)) {
            const currentVal = textNode.nodeValue ?? "";
            const lastApplied = lastAppliedTextMap.get(textNode);

            // Detect if React updated this text node to a fresh English string
            let origVal = origTextMap.get(textNode);
            if (origVal === undefined || (lastApplied !== undefined && currentVal !== lastApplied)) {
              origVal = currentVal;
              origTextMap.set(textNode, origVal);
            }

            const leadingMatch = origVal.match(/^\s*/)?.[0] || "";
            const trailingMatch = origVal.match(/\s*$/)?.[0] || "";
            const trimmed = origVal.trim();

            if (trimmed && !isTechnicalNonTranslatable(trimmed)) {
              const translated = cache.get(trimmed);
              if (translated) {
                const nextFull = `${leadingMatch}${translated}${trailingMatch}`;
                if (textNode.nodeValue !== nextFull) {
                  textNode.nodeValue = nextFull;
                }
                lastAppliedTextMap.set(textNode, nextFull);
              } else if (!inflight.has(trimmed)) {
                missingSet.add(trimmed);
              }
            }
          }
          node = walker.nextNode();
        }

        const attrEls = rootEl.querySelectorAll("[placeholder], [title]");
        attrEls.forEach((el) => {
          if (isNodeExcluded(el)) return;
          const savedOrig = origAttrMap.get(el) || {};
          const lastAttr = lastAppliedAttrMap.get(el) || {};

          (["placeholder", "title"] as const).forEach((attrName) => {
            const curAttr = el.getAttribute(attrName);
            if (!curAttr) return;
            if (
              savedOrig[attrName] === undefined ||
              (lastAttr[attrName] !== undefined && curAttr !== lastAttr[attrName])
            ) {
              savedOrig[attrName] = curAttr;
              origAttrMap.set(el, savedOrig);
            }
            const trimmed = (savedOrig[attrName] || "").trim();
            if (trimmed && !isTechnicalNonTranslatable(trimmed)) {
              const translated = cache.get(trimmed);
              if (translated) {
                if (curAttr !== translated) {
                  el.setAttribute(attrName, translated);
                }
                lastAttr[attrName] = translated;
                lastAppliedAttrMap.set(el, lastAttr);
              } else if (!inflight.has(trimmed)) {
                missingSet.add(trimmed);
              }
            }
          });
        });
      } finally {
        isMutatingSelf = false;
      }

      if (missingSet.size > 0) {
        const missingList = Array.from(missingSet);
        missingList.forEach((s) => inflight!.add(s));

        // Chunk into batches of <= 18 strings and <= 1200 chars for fast parallel translation
        const batches: string[][] = [];
        let currentBatch: string[] = [];
        let charCount = 0;
        for (const s of missingList) {
          if (currentBatch.length >= 18 || charCount + s.length > 1200) {
            if (currentBatch.length > 0) batches.push(currentBatch);
            currentBatch = [s];
            charCount = s.length;
          } else {
            currentBatch.push(s);
            charCount += s.length + 1;
          }
        }
        if (currentBatch.length > 0) batches.push(currentBatch);

        Promise.all(
          batches.map(async (batch) => {
            const translatedMap = await fetchBatchTranslations(batch, lang);
            translatedMap.forEach((val, key) => {
              cache.set(key, val);
              inflight!.delete(key);
            });
            if (!isDisposed && activeLangRef.current === lang) {
              saveLangCache(lang, cache);
              applyAndCollectMissing();
            }
          })
        ).catch(() => {
          missingList.forEach((s) => inflight!.delete(s));
        });
      }
    };

    const scheduleScan = () => {
      if (isDisposed || isMutatingSelf) return;
      if (scanTimer) clearTimeout(scanTimer);
      scanTimer = setTimeout(() => {
        scanTimer = null;
        applyAndCollectMissing();
      }, 45);
    };

    // Initial immediate pass
    applyAndCollectMissing();

    const observer = new MutationObserver(() => {
      if (isMutatingSelf) return;
      scheduleScan();
    });

    observer.observe(rootEl, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title"],
    });

    return () => {
      isDisposed = true;
      if (scanTimer) clearTimeout(scanTimer);
      observer.disconnect();
    };
  }, [targetLanguage]);

  return null;
}
