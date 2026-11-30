import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ExternalLink,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  AvatarAction,
  AvatarConfig,
  AvatarEmotion,
  ChatMessage,
  ChatMode,
  IraSettings,
} from "../types/ira";
import { AvatarCanvas } from "./AvatarCanvas";
import { MicPermissionState } from "../lib/speech";

interface ChatViewProps {
  messages: ChatMessage[];
  settings: IraSettings;
  avatarConfig: AvatarConfig;
  emotion: AvatarEmotion;
  action: AvatarAction;
  isLoading: boolean;
  isSpeaking: boolean;
  isPreparingVoice: boolean;
  hasBlockedVoice: boolean;
  isListening: boolean;
  voiceConversationActive: boolean;
  micPermission: MicPermissionState;
  engineStatusText: string;
  onSendMessage: (text: string) => void;
  onChangeMode: (mode: ChatMode) => void;
  onToggleAutoSpeak: () => void;
  onToggleListening: () => void;
  onToggleVoiceConversation: () => void;
  onSpeakMessage: (text: string, emotion?: AvatarEmotion) => void;
  onReplayBlockedVoice: () => void;
  onStopSpeaking: () => void;
  onTriggerAction: (action: AvatarAction) => void;
  onUploadVRMFile: (file: File) => void;
}

const STARTER_PROMPTS = [
  "Hey Ira, aaj ka mood kaisa hai?",
  "Mera naam yaad rakhna, aur ek fun fact batao",
  "Ira So Jao",
  "Verify current world population stats",
];

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  settings,
  avatarConfig,
  emotion,
  action,
  isLoading,
  isSpeaking,
  isPreparingVoice,
  hasBlockedVoice,
  isListening,
  voiceConversationActive,
  micPermission,
  engineStatusText,
  onSendMessage,
  onChangeMode,
  onToggleAutoSpeak,
  onToggleListening,
  onToggleVoiceConversation,
  onSpeakMessage,
  onReplayBlockedVoice,
  onStopSpeaking,
  onTriggerAction,
  onUploadVRMFile,
}) => {
  const [input, setInput] = useState("");
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    onSendMessage(trimmed);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 px-3 py-3 sm:px-6 sm:py-4">
      {/* Center 3D Avatar Stage */}
      <AvatarCanvas
        config={avatarConfig}
        emotion={emotion}
        action={action}
        isSpeaking={isSpeaking}
        onTriggerAction={onTriggerAction}
        onUploadVRMFile={onUploadVRMFile}
      />

      {/* Chat Glassmorphism Container Below Avatar */}
      <section
        className="flex min-h-[340px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/80 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/65"
        aria-label="Conversation with Ira"
      >
        {/* Chat Toolbar: Modes, Engine Status, Mic Status, Voice Conversation */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-2.5 dark:border-white/10">
          <div className="flex items-center gap-2">
            {/* Normal vs Accurate Mode Segmented Control */}
            <div className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-white/5">
              <button
                type="button"
                onClick={() => onChangeMode("normal")}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.chatMode === "normal"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                Normal Mode
              </button>
              <button
                type="button"
                onClick={() => onChangeMode("accurate")}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.chatMode === "accurate"
                    ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                }`}
              >
                Accurate Mode
              </button>
            </div>

            <span className="hidden text-xs text-slate-500 sm:inline dark:text-slate-400">
              {engineStatusText}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Explicit Mic Status */}
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Mic:{" "}
              <strong className="font-medium text-slate-800 dark:text-slate-200">
                {isListening
                  ? "Listening"
                  : micPermission === "denied"
                  ? "Blocked"
                  : micPermission === "unsupported"
                  ? "Unavailable"
                  : "Standby"}
              </strong>
            </span>

            <button
              type="button"
              onClick={onToggleAutoSpeak}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.autoSpeak
                  ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                  : "border border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
              }`}
              title="Toggle Ira speaking replies aloud"
            >
              {settings.autoSpeak ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              Voice: {settings.autoSpeak ? "ON" : "OFF"}
            </button>

            {hasBlockedVoice && (
              <button
                type="button"
                onClick={onReplayBlockedVoice}
                className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Play Voice
              </button>
            )}

            {isPreparingVoice && !isSpeaking && (
              <span className="text-xs font-medium text-cyan-600 dark:text-cyan-300 whitespace-nowrap">
                Loading voice...
              </span>
            )}

            {isSpeaking && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="h-3.5 w-3.5" />
                Stop Speaking
              </button>
            )}

            <button
              type="button"
              onClick={onToggleVoiceConversation}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                voiceConversationActive
                  ? "bg-rose-600 text-white hover:bg-rose-500"
                  : "border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              }`}
            >
              {voiceConversationActive ? (
                <>
                  <PhoneOff className="h-3.5 w-3.5" />
                  Stop Voice Chat
                </>
              ) : (
                <>
                  <PhoneCall className="h-3.5 w-3.5" />
                  Voice Chat
                </>
              )}
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Namaste, I am Ira
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-300">
                Your AI companion for Hinglish, Hindi, English, Urdu, and Gujarati conversations.
                I remember what matters and stay honest that I am an AI.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-cyan-500/40 hover:bg-cyan-500/10 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-cyan-400/40 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                      isUser
                        ? "bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950"
                        : "border border-slate-200/80 bg-slate-50 text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 border-t border-slate-200 pt-2 dark:border-white/10">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Verified Sources
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {msg.sources.map((src, i) => (
                            <a
                              key={`${src.uri}-${i}`}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 px-2.5 py-1 text-xs text-cyan-700 hover:underline dark:bg-white/10 dark:text-cyan-300"
                            >
                              <span className="max-w-[180px] truncate">{src.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Clean unboxed metadata row */}
                  <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span>
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {!isUser && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">
                          {msg.engineUsed === "local" ? "Local Engine" : "Cloud Gemini"}
                        </span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onSpeakMessage(msg.content, msg.emotion)}
                          className="inline-flex items-center gap-1 text-cyan-600 hover:underline dark:text-cyan-400 cursor-pointer"
                        >
                          <Volume2 className="h-3 w-3" />
                          Speak
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex items-start">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-300">
                Ira is thinking...
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Live Listening Waveform Banner */}
        {isListening && (
          <div className="flex items-center justify-between border-t border-cyan-500/20 bg-cyan-500/10 px-4 py-2 text-xs text-cyan-800 dark:text-cyan-200">
            <div className="flex items-center gap-2.5">
              <AudioLines className="h-4 w-4 text-cyan-500" />
              <span>Listening to your voice... Speak naturally</span>
              <div className="flex h-4 items-center gap-0.5" aria-hidden="true">
                <span className="h-3 w-1 rounded-full bg-cyan-400 animate-voice-bar" />
                <span className="h-4 w-1 rounded-full bg-cyan-400 animate-voice-bar [animation-delay:150ms]" />
                <span className="h-2.5 w-1 rounded-full bg-cyan-400 animate-voice-bar [animation-delay:300ms]" />
                <span className="h-3.5 w-1 rounded-full bg-cyan-400 animate-voice-bar [animation-delay:450ms]" />
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleListening}
              className="font-medium underline cursor-pointer"
            >
              Stop
            </button>
          </div>
        )}

        {/* Blocked Audio Tap-to-Play Banner (Mobile-friendly near composer) */}
        {hasBlockedVoice && (
          <div className="flex items-center justify-between gap-3 border-t border-cyan-500/25 bg-cyan-500/15 px-4 py-2 text-xs text-cyan-900 dark:text-cyan-100">
            <span>Tap to hear Ira&apos;s spoken reply</span>
            <button
              type="button"
              onClick={onReplayBlockedVoice}
              className="flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1 font-semibold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer shrink-0"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Play Voice
            </button>
          </div>
        )}

        {/* Composer Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t border-slate-200/80 bg-white/60 p-3 dark:border-white/10 dark:bg-slate-950/50"
        >
          <button
            type="button"
            onClick={onToggleListening}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              isListening
                ? "bg-rose-600 text-white hover:bg-rose-500"
                : "border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
            }`}
            title={isListening ? "Stop voice input" : "Speak with microphone"}
            aria-label={isListening ? "Stop voice input" : "Speak with microphone"}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              settings.chatMode === "accurate"
                ? "Ask a factual question for verified search..."
                : "Message Ira in Hinglish, Hindi, English, Urdu, or Gujarati..."
            }
            className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-slate-400"
          />

          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="flex h-11 items-center gap-2 rounded-xl bg-cyan-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};
