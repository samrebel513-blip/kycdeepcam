import { useState, useRef, useEffect } from "react";
import {
  Languages,
  Mic,
  MicOff,
  Volume2,
  ArrowRightLeft,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  AlertCircle
} from "lucide-react";

export interface LanguageOption {
  code: string;
  speechCode: string;
  name: string;
  country: string;
  flag: string;
}

export const TRANSLATION_LANGUAGES: LanguageOption[] = [
  { code: "bn", speechCode: "bn-BD", name: "Bengali", country: "Bangladesh", flag: "🇧🇩" },
  { code: "en", speechCode: "en-US", name: "English", country: "United States / UK", flag: "🇺🇸" },
  { code: "zh-CN", speechCode: "zh-CN", name: "Chinese (Simplified)", country: "China", flag: "🇨🇳" },
  { code: "zh-TW", speechCode: "zh-TW", name: "Chinese (Traditional)", country: "Taiwan", flag: "🇹🇼" },
  { code: "ar", speechCode: "ar-SA", name: "Arabic", country: "Saudi Arabia", flag: "🇸🇦" },
  { code: "hi", speechCode: "hi-IN", name: "Hindi", country: "India", flag: "🇮🇳" },
  { code: "ur", speechCode: "ur-PK", name: "Urdu", country: "Pakistan", flag: "🇵🇰" },
  { code: "es", speechCode: "es-ES", name: "Spanish", country: "Spain", flag: "🇪🇸" },
  { code: "fr", speechCode: "fr-FR", name: "French", country: "France", flag: "🇫🇷" },
  { code: "de", speechCode: "de-DE", name: "German", country: "Germany", flag: "🇩🇪" },
  { code: "ja", speechCode: "ja-JP", name: "Japanese", country: "Japan", flag: "🇯🇵" },
  { code: "ko", speechCode: "ko-KR", name: "Korean", country: "South Korea", flag: "🇰🇷" },
  { code: "ru", speechCode: "ru-RU", name: "Russian", country: "Russia", flag: "🇷🇺" },
  { code: "pt", speechCode: "pt-BR", name: "Portuguese", country: "Brazil / Portugal", flag: "🇧🇷" },
  { code: "it", speechCode: "it-IT", name: "Italian", country: "Italy", flag: "🇮🇹" },
  { code: "tr", speechCode: "tr-TR", name: "Turkish", country: "Turkey", flag: "🇹🇷" },
  { code: "id", speechCode: "id-ID", name: "Indonesian", country: "Indonesia", flag: "🇮🇩" },
  { code: "ms", speechCode: "ms-MY", name: "Malay", country: "Malaysia", flag: "🇲🇾" },
  { code: "th", speechCode: "th-TH", name: "Thai", country: "Thailand", flag: "🇹🇭" },
  { code: "vi", speechCode: "vi-VN", name: "Vietnamese", country: "Vietnam", flag: "🇻🇳" },
  { code: "tl", speechCode: "fil-PH", name: "Filipino", country: "Philippines", flag: "🇵🇭" },
  { code: "fa", speechCode: "fa-IR", name: "Persian", country: "Iran", flag: "🇮🇷" },
  { code: "nl", speechCode: "nl-NL", name: "Dutch", country: "Netherlands", flag: "🇳🇱" },
  { code: "pl", speechCode: "pl-PL", name: "Polish", country: "Poland", flag: "🇵🇱" },
  { code: "uk", speechCode: "uk-UA", name: "Ukrainian", country: "Ukraine", flag: "🇺🇦" },
  { code: "sv", speechCode: "sv-SE", name: "Swedish", country: "Sweden", flag: "🇸🇪" },
  { code: "no", speechCode: "nb-NO", name: "Norwegian", country: "Norway", flag: "🇳🇴" },
  { code: "da", speechCode: "da-DK", name: "Danish", country: "Denmark", flag: "🇩🇰" },
  { code: "fi", speechCode: "fi-FI", name: "Finnish", country: "Finland", flag: "🇫🇮" },
  { code: "el", speechCode: "el-GR", name: "Greek", country: "Greece", flag: "🇬🇷" },
  { code: "cs", speechCode: "cs-CZ", name: "Czech", country: "Czechia", flag: "🇨🇿" },
  { code: "hu", speechCode: "hu-HU", name: "Hungarian", country: "Hungary", flag: "🇭🇺" },
  { code: "ro", speechCode: "ro-RO", name: "Romanian", country: "Romania", flag: "🇷🇴" },
  { code: "bg", speechCode: "bg-BG", name: "Bulgarian", country: "Bulgaria", flag: "🇧🇬" },
  { code: "hr", speechCode: "hr-HR", name: "Croatian", country: "Croatia", flag: "🇭🇷" },
  { code: "sr", speechCode: "sr-RS", name: "Serbian", country: "Serbia", flag: "🇷🇸" },
  { code: "sk", speechCode: "sk-SK", name: "Slovak", country: "Slovakia", flag: "🇸🇰" },
  { code: "iw", speechCode: "he-IL", name: "Hebrew", country: "Israel", flag: "🇮🇱" },
  { code: "ne", speechCode: "ne-NP", name: "Nepali", country: "Nepal", flag: "🇳🇵" },
  { code: "si", speechCode: "si-LK", name: "Sinhala", country: "Sri Lanka", flag: "🇱🇰" },
  { code: "ta", speechCode: "ta-IN", name: "Tamil", country: "Tamil Nadu / LK", flag: "🇮🇳" },
  { code: "te", speechCode: "te-IN", name: "Telugu", country: "Telangana / IN", flag: "🇮🇳" },
  { code: "mr", speechCode: "mr-IN", name: "Marathi", country: "Maharashtra / IN", flag: "🇮🇳" },
  { code: "pa", speechCode: "pa-IN", name: "Punjabi", country: "Punjab", flag: "🇮🇳" },
  { code: "gu", speechCode: "gu-IN", name: "Gujarati", country: "Gujarat / IN", flag: "🇮🇳" },
  { code: "my", speechCode: "my-MM", name: "Burmese", country: "Myanmar", flag: "🇲🇲" },
  { code: "km", speechCode: "km-KH", name: "Khmer", country: "Cambodia", flag: "🇰🇭" },
  { code: "sw", speechCode: "sw-KE", name: "Swahili", country: "Kenya", flag: "🇰🇪" },
  { code: "am", speechCode: "am-ET", name: "Amharic", country: "Ethiopia", flag: "🇪🇹" },
  { code: "af", speechCode: "af-ZA", name: "Afrikaans", country: "South Africa", flag: "🇿🇦" }
];

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface NotificationTranslatorProps {
  onApplyToTitle: (text: string) => void;
  onApplyToMessage: (text: string) => void;
}

export default function NotificationTranslator({
  onApplyToTitle,
  onApplyToMessage,
}: NotificationTranslatorProps) {
  const [sourceLang, setSourceLang] = useState<string>("bn");
  const [targetLang, setTargetLang] = useState<string>("en");
  const [sourceText, setSourceText] = useState<string>("");
  const [translatedText, setTranslatedText] = useState<string>("");
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const latestSourceTextRef = useRef<string>("");

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const translateWithGoogle = async (
    textToTranslate: string,
    fromCode: string,
    toCode: string
  ) => {
    const clean = textToTranslate.trim();
    if (!clean) {
      setTranslatedText("");
      return;
    }

    setIsTranslating(true);
    setStatusError(null);

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
        fromCode
      )}&tl=${encodeURIComponent(toCode)}&dt=t&q=${encodeURIComponent(clean)}`;

      const res = await fetch(url);
      if (!res.ok) throw new Error("Google Translate unavailable");
      const data = await res.json();

      if (Array.isArray(data) && Array.isArray(data[0])) {
        const joined = data[0]
          .map((seg: unknown[]) => (typeof seg?.[0] === "string" ? seg[0] : ""))
          .join("");
        if (isMountedRef.current) {
          setTranslatedText(joined);
        }
        return;
      }
      throw new Error("Unexpected response");
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      // Secondary fallback via MyMemory API
      try {
        const pair = `${fromCode === "iw" ? "he" : fromCode}|${toCode}`;
        const fallbackRes = await fetch(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(
            pair
          )}`
        );
        if (fallbackRes.ok) {
          const fallbackJson = await fallbackRes.json();
          const fallbackOut = fallbackJson?.responseData?.translatedText;
          if (typeof fallbackOut === "string" && fallbackOut.trim() && isMountedRef.current) {
            setTranslatedText(fallbackOut);
            return;
          }
        }
      } catch {
        // ignore fallback failure
      }
      if (isMountedRef.current) {
        setStatusError("Translation could not complete right now. Please try again.");
      }
    } finally {
      if (isMountedRef.current) {
        setIsTranslating(false);
      }
    }
  };

  const handleToggleVoice = async () => {
    setStatusError(null);

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      setStatusError(
        "Voice recognition is not supported in this browser. Please type your text to translate."
      );
      return;
    }

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const errName = (err as { name?: string })?.name;
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setStatusError(
            "Microphone access is blocked in browser site settings. Allow Microphone permission and reload, or type text below."
          );
        } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
          setStatusError("No microphone device detected. Please connect a mic or type text below.");
        } else {
          setStatusError("Unable to access microphone. Please check browser permissions.");
        }
        return;
      }
    }

    if (!isMountedRef.current) return;

    try {
      const recognition = new SpeechRecognitionCtor();
      const srcObj = TRANSLATION_LANGUAGES.find((l) => l.code === sourceLang);
      recognition.lang = srcObj?.speechCode || "bn-BD";
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let combined = "";
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0]?.transcript || "";
        }
        latestSourceTextRef.current = combined;
        if (isMountedRef.current) {
          setSourceText(combined);
        }
      };

      recognition.onerror = (event) => {
        if (!isMountedRef.current) return;
        setIsListening(false);
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setStatusError(
            "Microphone access is blocked in browser site settings. Allow Microphone permission and reload, or type text below."
          );
        } else if (event.error !== "aborted" && event.error !== "no-speech") {
          setStatusError(`Voice input notice: ${event.error || "please try again"}`);
        }
      };

      recognition.onend = () => {
        if (!isMountedRef.current) return;
        setIsListening(false);
        const spoken = latestSourceTextRef.current.trim();
        if (spoken) {
          translateWithGoogle(spoken, sourceLang, targetLang);
        }
      };

      latestSourceTextRef.current = "";
      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setStatusError("Unable to start microphone voice input.");
    }
  };

  const handleSpeakOutput = () => {
    if (!translatedText.trim() || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(translatedText);
    const targetObj = TRANSLATION_LANGUAGES.find((l) => l.code === targetLang);
    utterance.lang = targetObj?.speechCode || targetLang;
    window.speechSynthesis.speak(utterance);
  };

  const handleSwapLanguages = () => {
    const prevSource = sourceLang;
    const prevTarget = targetLang;
    setSourceLang(prevTarget);
    setTargetLang(prevSource);
    if (translatedText.trim()) {
      const nextSrc = translatedText;
      setSourceText(nextSrc);
      setTranslatedText("");
      translateWithGoogle(nextSrc, prevTarget, prevSource);
    }
  };

  const handleCopy = () => {
    if (!translatedText.trim()) return;
    navigator.clipboard?.writeText(translatedText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const googleTranslateWebUrl = `https://translate.google.com/?sl=${encodeURIComponent(
    sourceLang
  )}&tl=${encodeURIComponent(targetLang)}&text=${encodeURIComponent(sourceText)}&op=translate`;

  const quickTargetCodes = ["en", "zh-CN", "zh-TW", "ar", "hi", "ja", "es", "fr"];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <Languages className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
              <span>Google Translate Voice Studio</span>
              <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-100 text-[9px] font-bold">
                50 LANGUAGES
              </span>
            </div>
            <p className="text-[10.5px] text-slate-500 font-medium">
              Speak in Bengali or type text to translate into English, Chinese &amp; 50 country languages.
            </p>
          </div>
        </div>

        <a
          href={googleTranslateWebUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10.5px] font-bold text-slate-700 transition-colors"
        >
          <span>Google Translate</span>
          <ExternalLink className="w-3 h-3 text-slate-400" />
        </a>
      </div>

      {/* Language Selector Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
        <div className="sm:col-span-5">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            From (Voice / Text)
          </label>
          <select
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {TRANSLATION_LANGUAGES.map((lang) => (
              <option key={`src-${lang.code}`} value={lang.code}>
                {lang.flag} {lang.name} — {lang.country}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 flex justify-center pt-4">
          <button
            type="button"
            onClick={handleSwapLanguages}
            title="Swap languages"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-600 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="sm:col-span-5">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
            To (50 Country Languages)
          </label>
          <select
            value={targetLang}
            onChange={(e) => {
              const nextTarget = e.target.value;
              setTargetLang(nextTarget);
              if (sourceText.trim()) {
                translateWithGoogle(sourceText, sourceLang, nextTarget);
              }
            }}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            {TRANSLATION_LANGUAGES.map((lang) => (
              <option key={`tgt-${lang.code}`} value={lang.code}>
                {lang.flag} {lang.name} — {lang.country}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Target Language Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Quick:</span>
        {quickTargetCodes.map((code) => {
          const lang = TRANSLATION_LANGUAGES.find((l) => l.code === code);
          if (!lang) return null;
          const active = targetLang === code;
          return (
            <button
              key={code}
              type="button"
              onClick={() => {
                setTargetLang(code);
                if (sourceText.trim()) {
                  translateWithGoogle(sourceText, sourceLang, code);
                }
              }}
              className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                active
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {lang.flag} {lang.name}
            </button>
          );
        })}
      </div>

      {/* Input & Output Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Source Text + Voice Button */}
        <div className="space-y-2">
          <div className="relative">
            <textarea
              rows={3}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder="Type or speak to translate..."
              className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none resize-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isListening
                  ? "bg-red-600 text-white animate-pulse shadow-sm"
                  : "bg-slate-900 hover:bg-slate-800 text-white"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-3.5 h-3.5" />
                  <span>Listening... Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Voice Speak ({TRANSLATION_LANGUAGES.find((l) => l.code === sourceLang)?.name})</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => translateWithGoogle(sourceText, sourceLang, targetLang)}
              disabled={isTranslating || !sourceText.trim()}
              className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-45 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isTranslating ? "Translating..." : "Translate"}</span>
            </button>
          </div>
        </div>

        {/* Translated Output + Insert into Notification */}
        <div className="space-y-2">
          <div className="relative">
            <textarea
              rows={3}
              value={translatedText}
              onChange={(e) => setTranslatedText(e.target.value)}
              placeholder="Translated output will appear here..."
              className="w-full bg-sky-50/40 border border-sky-200/80 focus:border-blue-500 focus:bg-white rounded-xl px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSpeakOutput}
                disabled={!translatedText.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Listen</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!translatedText.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => translatedText.trim() && onApplyToTitle(translatedText.trim())}
                disabled={!translatedText.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold cursor-pointer"
              >
                Use as Title
              </button>
              <button
                type="button"
                onClick={() => translatedText.trim() && onApplyToMessage(translatedText.trim())}
                disabled={!translatedText.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 disabled:opacity-40 border border-blue-200 text-blue-700 text-[10.5px] font-bold cursor-pointer"
              >
                Use as Message
              </button>
            </div>
          </div>
        </div>
      </div>

      {statusError && (
        <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{statusError}</span>
        </div>
      )}
    </div>
  );
}
