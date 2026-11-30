import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Mic,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  CloudVoiceName,
  EngineMode,
  IraLanguage,
  IraSettings,
  ThemeMode,
} from "../types/ira";
import {
  getAvailableVoices,
  MicPermissionState,
  requestMicrophonePermission,
} from "../lib/speech";

interface SettingsViewProps {
  settings: IraSettings;
  hasServerKey: boolean;
  micPermission: MicPermissionState;
  isSpeaking: boolean;
  onUpdateSettings: (next: IraSettings) => void;
  onUpdateMicPermission: (state: MicPermissionState) => void;
  onTestVoice: () => void;
  onStopVoice: () => void;
  onExportJson: () => void;
  onRequestDeleteAll: () => void;
  onGoToAvatarStudio: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  hasServerKey,
  micPermission,
  isSpeaking,
  onUpdateSettings,
  onUpdateMicPermission,
  onTestVoice,
  onStopVoice,
  onExportJson,
  onRequestDeleteAll,
  onGoToAvatarStudio,
}) => {
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setApiKeyDraft(settings.apiKey);
  }, [settings.apiKey]);

  useEffect(() => {
    const refreshVoices = () => setVoices(getAvailableVoices());
    refreshVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      return () =>
        window.speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
    }
  }, []);

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({ ...settings, apiKey: apiKeyDraft.trim() });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <div className="border-b border-slate-200/80 pb-5 dark:border-white/10">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Settings &amp; Privacy
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Configure AI engine routing, custom API key, multilingual voice output, theme, and local data controls.
        </p>
      </div>

      {/* AI Engine & API Key */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            AI Engine Mode
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Server environment key: {hasServerKey ? "Connected" : "Not detected"} · Personal override key:{" "}
            {settings.apiKey ? "Saved in localStorage" : "None"}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(["auto", "cloud", "local"] as EngineMode[]).map((eng) => (
              <button
                key={eng}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, engineMode: eng })}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  settings.engineMode === eng
                    ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                }`}
              >
                {eng === "auto"
                  ? "Auto (Cloud -> Local)"
                  : eng === "cloud"
                  ? "Cloud (Gemini)"
                  : "Local (Offline)"}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSaveApiKey} className="border-t border-slate-200/80 pt-4 dark:border-white/10">
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Gemini API Key (Optional Personal Override — stored locally in browser localStorage)
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                type={showKey ? "text" : "password"}
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="Enter personal Gemini API key (optional if server key is active)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-10 pl-3 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label={showKey ? "Hide API key" : "Show API key"}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="submit"
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer whitespace-nowrap"
            >
              {savedNotice ? <Check className="h-4 w-4" /> : null}
              {savedNotice ? "Saved" : "Save Key"}
            </button>
            {settings.apiKey && (
              <button
                type="button"
                onClick={() => {
                  setApiKeyDraft("");
                  onUpdateSettings({ ...settings, apiKey: "" });
                }}
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Language & Theme */}
      <section className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
            Language Preference
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Default is Hinglish. Auto-detect matches your prompt language automatically.
          </p>
          <select
            value={settings.language}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                language: e.target.value as IraLanguage,
              })
            }
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white"
          >
            <option value="hinglish">Hinglish (Default)</option>
            <option value="auto">Auto-Detect User Language</option>
            <option value="hindi">Hindi (हिन्दी)</option>
            <option value="english">English</option>
            <option value="urdu">Urdu (اردو)</option>
            <option value="gujarati">Gujarati (ગુજરાતી)</option>
          </select>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-2">
            Interface Theme
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            Choose glassmorphism surface contrast.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "dark", label: "Dark Glass" },
                { id: "midnight", label: "Midnight" },
                { id: "light", label: "Light" },
              ] as Array<{ id: ThemeMode; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                className={`rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  settings.theme === t.id
                    ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                    : "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Voice Settings */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Voice &amp; Speech Settings
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Microphone permission:{" "}
              <strong className="capitalize text-slate-800 dark:text-slate-200">
                {micPermission}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={isSpeaking ? onStopVoice : onTestVoice}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isSpeaking
                  ? "bg-amber-500/20 text-amber-700 hover:bg-amber-500/30 dark:text-amber-300"
                  : "bg-cyan-600 text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950"
              }`}
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  Stop Voice
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Test Ira&apos;s Voice
                </>
              )}
            </button>

            <button
              type="button"
              onClick={async () => {
                const state = await requestMicrophonePermission();
                onUpdateMicPermission(state);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              Check Mic Permission
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 pt-4 dark:border-white/10">
          <span className="text-sm text-slate-700 dark:text-slate-200">
            Auto-speak Ira&apos;s replies
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ ...settings, autoSpeak: !settings.autoSpeak })
            }
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              settings.autoSpeak
                ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300"
            }`}
          >
            {settings.autoSpeak ? "Enabled" : "Off"}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
              <span>Speech Speed</span>
              <span>{settings.voiceSpeed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={settings.voiceSpeed}
              onChange={(e) =>
                onUpdateSettings({ ...settings, voiceSpeed: Number(e.target.value) })
              }
              className="w-full accent-cyan-500"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
              <span>Voice Pitch (Offline Fallback)</span>
              <span>{settings.voicePitch.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={settings.voicePitch}
              onChange={(e) =>
                onUpdateSettings({ ...settings, voicePitch: Number(e.target.value) })
              }
              className="w-full accent-cyan-500"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Ira AI Voice (Cloud TTS)
            </label>
            <select
              value={settings.cloudVoiceName || "Kore"}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  cloudVoiceName: e.target.value as CloudVoiceName,
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white"
            >
              <option value="Kore">Kore — Warm Companion (Recommended)</option>
              <option value="Zephyr">Zephyr — Bright &amp; Expressive</option>
              <option value="Puck">Puck — Playful &amp; Energetic</option>
              <option value="Charon">Charon — Calm &amp; Grounded</option>
              <option value="Fenrir">Fenrir — Deep Conversational</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Browser Voice Profile (Offline Fallback)
            </label>
            <select
              value={settings.selectedVoiceURI}
              onChange={(e) =>
                onUpdateSettings({ ...settings, selectedVoiceURI: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Auto-Select Best Matching Female Voice</option>
              {voices
                .filter(
                  (v, index, arr) =>
                    arr.findIndex((item) => item.voiceURI === v.voiceURI) === index
                )
                .map((v, idx) => (
                  <option
                    key={`${v.voiceURI || v.name}-${v.lang}-${idx}`}
                    value={v.voiceURI}
                  >
                    {v.name} ({v.lang})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </section>

      {/* Memory, Data & Privacy */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500 mt-0.5" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Privacy &amp; Data Controls
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              No hidden background recording. Microphone only activates when you press Speak or start Voice Chat.
              All chats, facts, dreams, objects, reminders, and custom VRM models stay stored locally in your browser&apos;s IndexedDB and localStorage.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200/80 pt-4 dark:border-white/10">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                memoryEnabled: !settings.memoryEnabled,
              })
            }
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              settings.memoryEnabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
            }`}
          >
            Persistent Memory: {settings.memoryEnabled ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export All Memory (JSON)
          </button>

          <button
            type="button"
            onClick={onRequestDeleteAll}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All Memory
          </button>

          <button
            type="button"
            onClick={onGoToAvatarStudio}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
          >
            Open Avatar Settings
          </button>
        </div>
      </section>
    </div>
  );
};
