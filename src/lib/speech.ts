import {
  AvatarEmotion,
  CloudVoiceName,
  EngineMode,
  IraLanguage,
} from "../types/ira";

export type MicPermissionState = "prompt" | "granted" | "denied" | "unsupported";

// 1-sample silent PCM WAV for unlocking HTMLAudioElement inside user gesture
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

let sharedAudioCtx: AudioContext | null = null;
let sharedHtmlAudio: HTMLAudioElement | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeBlobUrl: string | null = null;
let activeDurationTimer: number | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let keepAliveTimer: number | null = null;
let playbackSessionId = 0;

// Avoid wasting Chrome's 5s user-activation window on repeated Cloud TTS 429s
const TTS_COOLDOWN_STORAGE_KEY = "ira_cloud_tts_cooldown_v2";
let cloudTtsCooldownUntil = 0;
let cloudTtsCooldownKey = "";

function getStorageKeyForCooldown(keySig: string) {
  return `${TTS_COOLDOWN_STORAGE_KEY}_${keySig ? "custom" : "default"}`;
}

function loadCloudTtsCooldown(keySig: string): number {
  try {
    return Number(sessionStorage.getItem(getStorageKeyForCooldown(keySig)) || "0");
  } catch {
    return 0;
  }
}

function setCloudTtsCooldown(ms: number, keySig: string) {
  cloudTtsCooldownUntil = Date.now() + ms;
  cloudTtsCooldownKey = keySig;
  try {
    sessionStorage.setItem(
      getStorageKeyForCooldown(keySig),
      String(cloudTtsCooldownUntil)
    );
  } catch {
    // ignore
  }
}

export function getSpeechLangCode(language: IraLanguage): string {
  switch (language) {
    case "hindi":
      return "hi-IN";
    case "hinglish":
      return "en-IN";
    case "urdu":
      return "ur-PK";
    case "gujarati":
      return "gu-IN";
    case "english":
      return "en-US";
    case "auto":
    default:
      return navigator.language || "en-IN";
  }
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(
    (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
      .SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .webkitSpeechRecognition
  );
}

export async function requestMicrophonePermission(): Promise<MicPermissionState> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return "unsupported";
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return "granted";
  } catch (err) {
    const error = err as { name?: string };
    if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
      return "denied";
    }
    return "prompt";
  }
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!("speechSynthesis" in window)) return [];
  return window.speechSynthesis.getVoices();
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

function getOrCreateHtmlAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!sharedHtmlAudio) {
    sharedHtmlAudio = new Audio();
    sharedHtmlAudio.preload = "auto";
  }
  return sharedHtmlAudio;
}

/**
 * Must be called synchronously inside a user click/submit event so both Web Audio
 * and HTMLAudioElement remain unlocked across async /api/chat and /api/tts fetches.
 */
export function unlockSpeechSynthesis(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === "suspended") {
        void ctx.resume();
      }
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(ctx.destination);
      src.start(0);
    }
  } catch {
    // ignore Web Audio unlock failures
  }

  try {
    const el = getOrCreateHtmlAudio();
    if (el && el.paused && !el.currentTime) {
      el.muted = true;
      el.src = SILENT_WAV_DATA_URI;
      const p = el.play();
      if (p) {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
        }).catch(() => {
          el.muted = false;
        });
      } else {
        el.muted = false;
      }
    }
  } catch {
    // ignore HTMLAudio unlock failures
  }

  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.getVoices();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // ignore
    }
  }
}

function clearWatchdog() {
  if (keepAliveTimer !== null) {
    window.clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function clearDurationTimer() {
  if (activeDurationTimer !== null) {
    window.clearTimeout(activeDurationTimer);
    activeDurationTimer = null;
  }
}

function cleanupAudioPlaybackOnly() {
  clearDurationTimer();
  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore already stopped
    }
    activeBufferSource = null;
  }

  if (sharedHtmlAudio) {
    try {
      sharedHtmlAudio.onended = null;
      sharedHtmlAudio.onerror = null;
      // Pause cleanly WITHOUT calling removeAttribute("src") or load(), preserving mobile gesture unlock
      sharedHtmlAudio.pause();
    } catch {
      // ignore
    }
  }

  if (activeBlobUrl) {
    URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = null;
  }
}

export function stopSpeaking(): void {
  playbackSessionId += 1;
  clearWatchdog();
  cleanupAudioPlaybackOnly();
  activeUtterance = null;
  if ("speechSynthesis" in window) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function cleanSpeechText(text: string): string {
  return text
    .replace(/\[\[EMOTION:.*?\]\]/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/[*_`#>~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSpeechChunks(text: string, maxLen = 155): string[] {
  const sentences = text.split(/(?<=[.!?।?!\n])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const s of sentences) {
    if (s.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      const words = s.split(/\s+/);
      let part = "";
      for (const w of words) {
        if ((part + " " + w).trim().length > maxLen && part) {
          chunks.push(part.trim());
          part = w;
        } else {
          part = (part + " " + w).trim();
        }
      }
      if (part) chunks.push(part.trim());
    } else if ((current + " " + s).trim().length > maxLen && current) {
      chunks.push(current.trim());
      current = s;
    } else {
      current = (current + " " + s).trim();
    }
  }
  if (current) chunks.push(current.trim());
  return chunks.length > 0 ? chunks : [text];
}

async function waitForVoices(timeoutMs = 600): Promise<SpeechSynthesisVoice[]> {
  if (!("speechSynthesis" in window)) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.speechSynthesis.removeEventListener?.("voiceschanged", onChange);
      resolve(window.speechSynthesis.getVoices());
    };
    const onChange = () => finish();
    window.speechSynthesis.addEventListener?.("voiceschanged", onChange);
    window.setTimeout(finish, timeoutMs);
  });
}

function detectScriptLangCode(text: string, preferred: IraLanguage): string {
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u0A80-\u0AFF]/.test(text)) return "gu-IN";
  if (/[\u0600-\u06FF]/.test(text)) return "ur-PK";
  if (preferred === "hindi") return "hi-IN";
  if (preferred === "gujarati") return "gu-IN";
  if (preferred === "urdu") return "ur-PK";
  if (preferred === "english") return "en-US";
  return "en-IN";
}

function selectBestBrowserVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: string,
  voiceURI?: string
): SpeechSynthesisVoice | undefined {
  if (voices.length === 0) return undefined;
  if (voiceURI) {
    const exact = voices.find((v) => v.voiceURI === voiceURI);
    if (exact) return exact;
  }

  const lowerLang = targetLang.toLowerCase();
  const langPrefix = lowerLang.split("-")[0];
  const femaleRegex =
    /female|zira|heera|kalpana|swara|lekha|samantha|victoria|karen|veena|raveena|aria|neerja|google.*hindi|google.*uk.*female/i;

  // Prefer localService voices on Android/mobile so network TTS voices don't stall
  const localPool = voices.filter((v) => v.localService);
  const pools = localPool.length > 0 ? [localPool, voices] : [voices];

  for (const pool of pools) {
    const exactFemale = pool.find(
      (v) => v.lang.toLowerCase() === lowerLang && femaleRegex.test(v.name)
    );
    if (exactFemale) return exactFemale;

    const exactAny = pool.find((v) => v.lang.toLowerCase() === lowerLang);
    if (exactAny) return exactAny;

    const prefixFemale = pool.find(
      (v) =>
        v.lang.toLowerCase().startsWith(langPrefix) && femaleRegex.test(v.name)
    );
    if (prefixFemale) return prefixFemale;

    const prefixAny = pool.find((v) =>
      v.lang.toLowerCase().startsWith(langPrefix)
    );
    if (prefixAny) return prefixAny;

    const enFemale = pool.find(
      (v) => v.lang.toLowerCase().startsWith("en") && femaleRegex.test(v.name)
    );
    if (enFemale) return enFemale;

    const enAny = pool.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (enAny) return enAny;
  }

  return voices.find((v) => v.default) || voices[0];
}

export interface SpeakTextOptions {
  language: IraLanguage;
  rate: number;
  pitch: number;
  voiceURI?: string;
  cloudVoiceName?: CloudVoiceName;
  engineMode?: EngineMode;
  customApiKey?: string;
  skipCloudTts?: boolean;
  emotion?: AvatarEmotion;
  onLoadingChange?: (loading: boolean) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
  onBlocked?: (replayFn: () => void) => void;
}

async function tryResumeAudioContext(ctx: AudioContext): Promise<boolean> {
  if (ctx.state === "running") return true;
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
    ]);
  } catch {
    return false;
  }
  return (ctx.state as AudioContextState) === "running";
}

async function playWavBytes(
  bytes: Uint8Array,
  rate: number,
  sessionId: number,
  options: SpeakTextOptions
): Promise<"played" | "blocked" | "failed"> {
  if (sessionId !== playbackSessionId) return "played";

  const clampedRate = Math.min(1.6, Math.max(0.6, rate));

  // Primary: Shared AudioContext (only if actually running — never hang on suspended resume!)
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      const running = await tryResumeAudioContext(ctx);
      if (sessionId !== playbackSessionId) return "played";

      if (running) {
        const copyBuffer = new Uint8Array(bytes).buffer;
        const audioBuffer = await ctx.decodeAudioData(copyBuffer);
        if (sessionId !== playbackSessionId) return "played";

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = clampedRate;
        source.connect(ctx.destination);
        activeBufferSource = source;

        return await new Promise<"played" | "blocked" | "failed">((resolve) => {
          let settled = false;
          const finish = (res: "played" | "blocked" | "failed") => {
            if (settled) return;
            settled = true;
            clearDurationTimer();
            if (activeBufferSource === source) {
              activeBufferSource = null;
            }
            if (res === "played") {
              options.onEnd?.();
            }
            resolve(res);
          };

          source.onended = () => finish("played");
          const expectedMs =
            Math.max(400, (audioBuffer.duration / clampedRate) * 1000) + 1200;
          activeDurationTimer = window.setTimeout(() => finish("played"), expectedMs);

          try {
            options.onLoadingChange?.(false);
            options.onStart?.();
            source.start(0);
          } catch {
            finish("failed");
          }
        });
      }
    } catch {
      // Fall through to HTMLAudioElement playback
    }
  }

  if (sessionId !== playbackSessionId) return "played";

  // Secondary: Persistent singleton HTMLAudioElement with Blob URL
  try {
    const audio = getOrCreateHtmlAudio() || new Audio();
    const blob = new Blob([new Uint8Array(bytes)], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = url;

    audio.muted = false;
    audio.volume = 1;
    audio.src = url;
    audio.playbackRate = clampedRate;

    return await new Promise<"played" | "blocked" | "failed">((resolve) => {
      let settled = false;
      const finish = (res: "played" | "blocked" | "failed") => {
        if (settled) return;
        settled = true;
        clearDurationTimer();
        if (res !== "blocked") {
          cleanupAudioPlaybackOnly();
        }
        if (res === "played") {
          options.onEnd?.();
        }
        resolve(res);
      };

      audio.onended = () => finish("played");
      audio.onerror = () => finish("failed");

      audio
        .play()
        .then(() => {
          if (sessionId !== playbackSessionId) {
            finish("played");
            return;
          }
          options.onLoadingChange?.(false);
          options.onStart?.();
        })
        .catch((err: unknown) => {
          const name = (err as { name?: string })?.name;
          if (name === "NotAllowedError") {
            finish("blocked");
          } else {
            finish("failed");
          }
        });
    });
  } catch {
    return "failed";
  }
}

async function speakWithBrowserSynthesis(
  cleanText: string,
  sessionId: number,
  options: SpeakTextOptions
): Promise<"played" | "blocked" | "failed"> {
  if (sessionId !== playbackSessionId) return "played";
  if (!("speechSynthesis" in window)) {
    options.onLoadingChange?.(false);
    options.onEnd?.();
    return "failed";
  }

  let voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) {
    voices = await waitForVoices(600);
    if (sessionId !== playbackSessionId) return "played";
  }

  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    window.speechSynthesis.cancel();
    await new Promise((r) => window.setTimeout(r, 70));
    if (sessionId !== playbackSessionId) return "played";
  }

  const chunks = splitSpeechChunks(cleanText, 155);
  const targetLang = detectScriptLangCode(cleanText, options.language);
  const isAndroid =
    typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);

  // On Android, manually assigning pseudo-voice objects from getVoices() frequently stalls;
  // let the OS engine choose its native voice for targetLang unless user picked one explicitly.
  const chosenVoice =
    isAndroid && !options.voiceURI
      ? undefined
      : selectBestBrowserVoice(voices, targetLang, options.voiceURI);

  let startedAny = false;
  let wasBlocked = false;

  const speakChunk = (
    chunkText: string,
    useExplicitVoice: boolean,
    langOverride?: string
  ) =>
    new Promise<"ok" | "blocked" | "failed">((resolve) => {
      const utterance = new SpeechSynthesisUtterance(chunkText);
      activeUtterance = utterance;
      utterance.rate = Math.min(2, Math.max(0.5, options.rate));
      utterance.pitch = Math.min(2, Math.max(0.5, options.pitch));

      const effectiveLang = langOverride || targetLang;
      if (useExplicitVoice && chosenVoice) {
        utterance.voice = chosenVoice;
        utterance.lang = chosenVoice.lang || effectiveLang;
      } else {
        utterance.lang = effectiveLang;
      }

      let settled = false;
      let chunkStarted = false;
      const done = (res: "ok" | "blocked" | "failed") => {
        if (settled) return;
        settled = true;
        clearWatchdog();
        if (activeUtterance === utterance) {
          activeUtterance = null;
        }
        resolve(res);
      };

      utterance.onstart = () => {
        chunkStarted = true;
        if (!startedAny) {
          startedAny = true;
          options.onLoadingChange?.(false);
          options.onStart?.();
        }
      };
      utterance.onend = () => done("ok");
      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        const errCode = event?.error;
        if (errCode === "not-allowed") {
          done("blocked");
          return;
        }
        done(chunkStarted ? "ok" : "failed");
      };

      try {
        window.speechSynthesis.speak(utterance);
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        done("failed");
        return;
      }

      const startedAt = Date.now();
      clearWatchdog();
      keepAliveTimer = window.setInterval(() => {
        if (sessionId !== playbackSessionId) {
          done("ok");
          return;
        }
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        const elapsed = Date.now() - startedAt;
        // Allow up to 3500ms for Android TextToSpeech service cold start
        if (
          !chunkStarted &&
          elapsed > 3500 &&
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          done("failed");
          return;
        }
        // Only treat queue empty as finished AFTER chunk has actually started speaking
        if (
          chunkStarted &&
          elapsed > 700 &&
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          done("ok");
        }
      }, 220);
    });

  for (let i = 0; i < chunks.length; i += 1) {
    if (sessionId !== playbackSessionId) return "played";
    const chunkText = chunks[i];

    let result = await speakChunk(chunkText, Boolean(chosenVoice));

    // Retry without explicit voice or with en-US fallback if en-IN isn't installed
    if (result === "failed" && i === 0 && !startedAny && chosenVoice) {
      result = await speakChunk(chunkText, false);
    }
    if (result === "failed" && i === 0 && !startedAny && targetLang === "en-IN") {
      result = await speakChunk(chunkText, false, "en-US");
    }

    if (result === "blocked") {
      wasBlocked = true;
      break;
    }

    if (result === "failed" && i === 0 && !startedAny) {
      options.onLoadingChange?.(false);
      options.onEnd?.();
      return "failed";
    }
  }

  options.onLoadingChange?.(false);
  options.onEnd?.();
  if (wasBlocked) return "blocked";
  return startedAny ? "played" : "failed";
}

export async function speakText(
  text: string,
  options: SpeakTextOptions
): Promise<void> {
  stopSpeaking();
  const sessionId = playbackSessionId;

  const cleanText = cleanSpeechText(text);
  if (!cleanText) {
    options.onLoadingChange?.(false);
    options.onEnd?.();
    return;
  }

  const keySignature = options.customApiKey?.trim() || "";
  if (keySignature !== cloudTtsCooldownKey || cloudTtsCooldownUntil === 0) {
    cloudTtsCooldownKey = keySignature;
    cloudTtsCooldownUntil = loadCloudTtsCooldown(keySignature);
  }

  const inCooldown = Date.now() < cloudTtsCooldownUntil;
  const shouldTryCloudTts =
    options.engineMode !== "local" &&
    navigator.onLine &&
    !inCooldown &&
    !options.skipCloudTts;

  let cloudErrorReason: string | null =
    inCooldown || options.skipCloudTts
      ? "Cloud TTS daily free quota reached."
      : null;

  if (shouldTryCloudTts) {
    options.onLoadingChange?.(true);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (keySignature) {
        headers["x-custom-gemini-key"] = keySignature;
      }

      const controller = new AbortController();
      const fetchTimeout = window.setTimeout(() => controller.abort(), 5500);
      const res = await fetch("/api/tts", {
        method: "POST",
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          text: cleanText,
          emotion: options.emotion || "neutral",
          voiceName: options.cloudVoiceName || "Kore",
        }),
      });
      window.clearTimeout(fetchTimeout);

      if (sessionId !== playbackSessionId) {
        options.onLoadingChange?.(false);
        return;
      }

      if (res.ok) {
        const data = (await res.json()) as {
          audioBase64?: string | null;
          quotaExceeded?: boolean;
          message?: string;
        };
        if (data.audioBase64) {
          const bytes = base64ToUint8Array(data.audioBase64);
          const playResult = await playWavBytes(
            bytes,
            options.rate,
            sessionId,
            options
          );
          if (playResult === "played") {
            return;
          }
          if (playResult === "blocked") {
            options.onLoadingChange?.(false);
            options.onBlocked?.(() => {
              unlockSpeechSynthesis();
              playbackSessionId += 1;
              const replaySession = playbackSessionId;
              void playWavBytes(bytes, options.rate, replaySession, options);
            });
            options.onEnd?.();
            return;
          }
        } else {
          if (data.quotaExceeded) {
            setCloudTtsCooldown(15 * 60 * 1000, keySignature);
            cloudErrorReason = "Cloud TTS daily free quota reached.";
          } else if (data.message) {
            cloudErrorReason = data.message;
          }
        }
      } else {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        };
        if (errBody.error === "TTS_QUOTA_EXCEEDED" || res.status === 429) {
          setCloudTtsCooldown(15 * 60 * 1000, keySignature);
          cloudErrorReason = "Cloud TTS daily free quota reached.";
        } else {
          cloudErrorReason = errBody.message || null;
        }
      }
    } catch {
      cloudErrorReason = "Could not reach Cloud TTS.";
    }
  }

  if (sessionId !== playbackSessionId) {
    options.onLoadingChange?.(false);
    return;
  }

  // Fallback to real browser Web Speech API
  options.onLoadingChange?.(true);
  const localResult = await speakWithBrowserSynthesis(
    cleanText,
    sessionId,
    options
  );
  if (sessionId !== playbackSessionId) return;

  if (localResult === "blocked") {
    options.onBlocked?.(() => {
      unlockSpeechSynthesis();
      playbackSessionId += 1;
      const replaySession = playbackSessionId;
      void speakWithBrowserSynthesis(cleanText, replaySession, options);
    });
  } else if (localResult === "failed") {
    options.onBlocked?.(() => {
      unlockSpeechSynthesis();
      playbackSessionId += 1;
      const replaySession = playbackSessionId;
      void speakWithBrowserSynthesis(cleanText, replaySession, options);
    });
    if (!options.onBlocked) {
      options.onError?.(
        cloudErrorReason
          ? `${cloudErrorReason} Tap 'Play Voice' or check device media volume.`
          : "Tap 'Play Voice' to hear reply."
      );
    }
  }
}
