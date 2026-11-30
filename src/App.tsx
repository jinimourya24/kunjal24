import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Menu, X } from "lucide-react";
import {
  AppView,
  AvatarAction,
  AvatarConfig,
  AvatarEmotion,
  ChatMessage,
  ChatMode,
  DailyTask,
  FeatureModuleId,
  IraDream,
  IraFact,
  IraNote,
  IraObject,
  IraReminder,
  IraSettings,
} from "./types/ira";
import {
  clearVRMFile,
  deleteAllMemoryStores,
  deleteChatMessage,
  deleteDream,
  deleteFact,
  deleteNote,
  deleteObject,
  deletePlannerTask,
  deleteReminder,
  exportAllMemoryAsJson,
  getAllChatMemory,
  getAllDreams,
  getAllFacts,
  getAllNotes,
  getAllObjects,
  getAllPlannerTasks,
  getAllReminders,
  loadAvatarConfig,
  loadSettings,
  saveAvatarConfig,
  saveChatMessage,
  saveDream,
  saveFact,
  saveNote,
  saveObject,
  savePlannerTask,
  saveReminder,
  saveSettings,
  saveVRMFile,
} from "./lib/idb";
import { runLocalOfflineEngine } from "./lib/localEngine";
import {
  getSpeechLangCode,
  isSpeechRecognitionSupported,
  MicPermissionState,
  requestMicrophonePermission,
  speakText,
  stopSpeaking,
  unlockSpeechSynthesis,
} from "./lib/speech";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { MemoryView } from "./components/MemoryView";
import { DreamsView } from "./components/DreamsView";
import { RemindersView } from "./components/RemindersView";
import { AvatarStudioView } from "./components/AvatarStudioView";
import { FeatureCenterView } from "./components/FeatureCenterView";
import { SettingsView } from "./components/SettingsView";
import { JarvisView } from "./components/JarvisView";
import { ConfirmDialog } from "./components/ConfirmDialog";

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState<AppView>("chat");

  const [settings, setSettings] = useState<IraSettings>(() => loadSettings());
  const [avatarConfig, setAvatarConfig] = useState<AvatarConfig>(() =>
    loadAvatarConfig()
  );

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [facts, setFacts] = useState<IraFact[]>([]);
  const [dreams, setDreams] = useState<IraDream[]>([]);
  const [objects, setObjects] = useState<IraObject[]>([]);
  const [reminders, setReminders] = useState<IraReminder[]>([]);
  const [plannerTasks, setPlannerTasks] = useState<DailyTask[]>([]);
  const [notes, setNotes] = useState<IraNote[]>([]);

  const [emotion, setEmotion] = useState<AvatarEmotion>("neutral");
  const [action, setAction] = useState<AvatarAction>("idle");
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPreparingVoice, setIsPreparingVoice] = useState(false);
  const [blockedReplay, setBlockedReplay] = useState<(() => void) | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceConversationActive, setVoiceConversationActive] = useState(false);
  const [micPermission, setMicPermission] = useState<MicPermissionState>(() =>
    isSpeechRecognitionSupported() ? "prompt" : "unsupported"
  );
  const [hasServerKey, setHasServerKey] = useState(false);
  const [serverTtsAvailable, setServerTtsAvailable] = useState(true);
  const [lastEngineUsed, setLastEngineUsed] = useState<"cloud" | "local" | null>(
    null
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >(() => ("Notification" in window ? Notification.permission : "unsupported"));

  const [dueBanner, setDueBanner] = useState<IraReminder | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<PendingConfirm | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const voiceConvRef = useRef(voiceConversationActive);
  const settingsRef = useRef(settings);
  const messagesRef = useRef(messages);
  const factsRef = useRef(facts);
  const objectsRef = useRef(objects);
  const emotionResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    voiceConvRef.current = voiceConversationActive;
  }, [voiceConversationActive]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    factsRef.current = facts;
  }, [facts]);

  useEffect(() => {
    objectsRef.current = objects;
  }, [objects]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Load IndexedDB stores and check server health on startup
  useEffect(() => {
    (async () => {
      const [m, f, d, o, r, p, n] = await Promise.all([
        getAllChatMemory(),
        getAllFacts(),
        getAllDreams(),
        getAllObjects(),
        getAllReminders(),
        getAllPlannerTasks(),
        getAllNotes(),
      ]);
      setMessages(m);
      setFacts(f);
      setDreams(d);
      setObjects(o);
      setReminders(r);
      setPlannerTasks(p);
      setNotes(n);
    })();

    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (data && typeof data.hasServerKey === "boolean") {
          setHasServerKey(data.hasServerKey);
        }
        if (data && typeof data.ttsAvailable === "boolean") {
          setServerTtsAvailable(data.ttsAvailable);
        }
      })
      .catch(() => setHasServerKey(false));
  }, []);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "light") {
      root.classList.remove("dark");
    } else {
      root.classList.add("dark");
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveAvatarConfig(avatarConfig);
  }, [avatarConfig]);

  // Reminder scheduler checking every 10 seconds
  useEffect(() => {
    const checkDueReminders = async () => {
      const now = Date.now();
      const due = reminders.find(
        (r) =>
          !r.completed &&
          !r.notified &&
          r.datetime &&
          new Date(r.datetime).getTime() <= now
      );
      if (due) {
        const updated = { ...due, notified: true };
        await saveReminder(updated);
        setReminders((prev) =>
          prev.map((item) => (item.id === due.id ? updated : item))
        );
        setDueBanner(updated);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(
            due.type === "birthday"
              ? "Ira AI · Birthday Reminder"
              : "Ira AI · Reminder",
            { body: due.title }
          );
        }
      }
    };

    const timer = window.setInterval(checkDueReminders, 10000);
    checkDueReminders();
    return () => window.clearInterval(timer);
  }, [reminders]);

  const handleUpdateSettings = (next: IraSettings) => {
    setSettings(next);
  };

  const handleUpdateAvatarConfig = (next: AvatarConfig) => {
    setAvatarConfig(next);
  };

  const handleSpeak = useCallback(
    (
      text: string,
      onFinished?: () => void,
      emotionOverride?: AvatarEmotion
    ) => {
      setBlockedReplay(null);
      void speakText(text, {
        language: settingsRef.current.language,
        rate: settingsRef.current.voiceSpeed,
        pitch: settingsRef.current.voicePitch,
        voiceURI: settingsRef.current.selectedVoiceURI || undefined,
        cloudVoiceName: settingsRef.current.cloudVoiceName || "Kore",
        engineMode: settingsRef.current.engineMode,
        customApiKey: settingsRef.current.apiKey,
        skipCloudTts: !serverTtsAvailable && !settingsRef.current.apiKey.trim(),
        emotion: emotionOverride || "neutral",
        onLoadingChange: (loading) => setIsPreparingVoice(loading),
        onStart: () => {
          setIsPreparingVoice(false);
          setBlockedReplay(null);
          setIsSpeaking(true);
        },
        onEnd: () => {
          setIsPreparingVoice(false);
          setIsSpeaking(false);
          onFinished?.();
        },
        onError: (msg) => {
          setIsPreparingVoice(false);
          showToast(msg);
        },
        onBlocked: (replayFn) => {
          setIsPreparingVoice(false);
          setBlockedReplay(() => replayFn);
          showToast("Browser paused autoplay — tap 'Play Voice' to hear Ira.");
        },
      });
    },
    [serverTtsAvailable, showToast]
  );

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsPreparingVoice(false);
    setBlockedReplay(null);
    setIsSpeaking(false);
  }, []);

  const handleTriggerAction = useCallback((nextAction: AvatarAction) => {
    setAction(nextAction);
    if (nextAction === "wave") {
      setTimeout(() => {
        setAction((cur) => (cur === "wave" ? "idle" : cur));
      }, 3200);
    }
  }, []);

  const handleUploadVRMFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".vrm")) {
      showToast("Please select a valid .vrm avatar file.");
      return;
    }
    const buffer = await file.arrayBuffer();
    await saveVRMFile(file.name, buffer);
    setAvatarConfig((prev) => ({ ...prev, vrmFileName: file.name }));
    showToast(`Loaded 3D VRM model: ${file.name}`);
  };

  const handleRemoveVRMFile = async () => {
    await clearVRMFile();
    setAvatarConfig((prev) => ({ ...prev, vrmFileName: null }));
    showToast("Switched back to default 3D companion avatar.");
  };

  // Send message to Cloud / Local / Auto engine
  const handleSendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text) return;

      const curSettings = settingsRef.current;
      if (curSettings.autoSpeak || voiceConvRef.current) {
        unlockSpeechSynthesis();
      }
      if (emotionResetTimerRef.current !== null) {
        window.clearTimeout(emotionResetTimerRef.current);
        emotionResetTimerRef.current = null;
      }

      const now = Date.now();
      const nowDate = new Date(now);
      const dateKey = `${nowDate.getFullYear()}-${String(
        nowDate.getMonth() + 1
      ).padStart(2, "0")}-${String(nowDate.getDate()).padStart(2, "0")}`;
      const triggerDream =
        /\bira\s*so\s*jao\b|\bso\s*jao\s*ira\b|\bira\s*sleep\b/i.test(text);

      const userMsg: ChatMessage = {
        id: `msg_${now}_u`,
        role: "user",
        content: text,
        timestamp: now,
        dateKey,
        mode: curSettings.chatMode,
      };

      setMessages((prev) => [...prev, userMsg]);
      if (curSettings.memoryEnabled) {
        await saveChatMessage(userMsg);
      }

      setIsLoading(true);
      setEmotion("thinking");

      let replyText = "";
      let replyEmotion: AvatarEmotion = "happy";
      let detectedLanguage = curSettings.language;
      let engineUsed: "cloud" | "local" = "local";
      let sources: ChatMessage["sources"] = [];
      let extractedFacts: Array<{
        category: IraFact["category"];
        key: string;
        value: string;
      }> = [];
      let extractedObjects: Array<{ name: string; details: string }> = [];
      let dreamResult: { title: string; story: string } | undefined;

      const tryCloud = async () => {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (curSettings.apiKey.trim()) {
          headers["x-custom-gemini-key"] = curSettings.apiKey.trim();
        }
        const res = await fetch("/api/chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            message: text,
            history: messagesRef.current.slice(-10).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            mode: curSettings.chatMode,
            language: curSettings.language,
            facts: factsRef.current.map((f) => ({
              category: f.category,
              key: f.key,
              value: f.value,
            })),
            objects: objectsRef.current.map((o) => ({
              name: o.name,
              details: o.details,
            })),
            triggerDream,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Cloud Gemini request failed.");
        }
        return data;
      };

      const applyLocalFallback = (quotaNotice?: string) => {
        const localRes = runLocalOfflineEngine({
          message: text,
          mode: curSettings.chatMode,
          language: curSettings.language,
          facts: factsRef.current,
          objects: objectsRef.current,
          triggerDream,
        });
        replyText = localRes.reply;
        replyEmotion = localRes.emotion;
        detectedLanguage = localRes.detectedLanguage as IraSettings["language"];
        extractedFacts = localRes.extractedFacts;
        extractedObjects = localRes.extractedObjects;
        dreamResult = localRes.dream;
        engineUsed = "local";
        if (quotaNotice) {
          showToast(quotaNotice);
        }
      };

      try {
        if (curSettings.engineMode === "local" || !navigator.onLine) {
          if (curSettings.engineMode === "cloud" && !navigator.onLine) {
            throw new Error(
              "You appear to be offline and Engine is locked to Cloud mode. Switch to Auto or Local mode in Settings."
            );
          }
          applyLocalFallback();
        } else if (curSettings.engineMode === "cloud") {
          const cloudRes = await tryCloud();
          if (cloudRes.fallback === "local_engine") {
            applyLocalFallback(
              "Cloud AI daily free quota reached — using Ira's Local Engine."
            );
          } else {
            replyText = cloudRes.reply;
            replyEmotion = cloudRes.emotion || "happy";
            detectedLanguage = cloudRes.detectedLanguage || curSettings.language;
            extractedFacts = cloudRes.extractedFacts || [];
            extractedObjects = cloudRes.extractedObjects || [];
            dreamResult = cloudRes.dream;
            sources = cloudRes.sources || [];
            engineUsed = "cloud";
          }
        } else {
          // Auto mode: Try Cloud, fallback cleanly to Local on error or quota exhaustion
          try {
            const cloudRes = await tryCloud();
            if (cloudRes.fallback === "local_engine") {
              applyLocalFallback(
                "Cloud AI free quota reached — switched to Local Engine."
              );
            } else {
              replyText = cloudRes.reply;
              replyEmotion = cloudRes.emotion || "happy";
              detectedLanguage = cloudRes.detectedLanguage || curSettings.language;
              extractedFacts = cloudRes.extractedFacts || [];
              extractedObjects = cloudRes.extractedObjects || [];
              dreamResult = cloudRes.dream;
              sources = cloudRes.sources || [];
              engineUsed = "cloud";
            }
          } catch {
            applyLocalFallback();
          }
        }
      } catch (err) {
        replyText =
          err instanceof Error
            ? `Error: ${err.message}`
            : "Could not reach Cloud Gemini API. Try Auto or Local mode.";
        replyEmotion = "sad";
        engineUsed = "cloud";
      }

      setLastEngineUsed(engineUsed);
      setEmotion(replyEmotion);

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: "assistant",
        content: replyText,
        timestamp: Date.now(),
        dateKey: new Date().toISOString().slice(0, 10),
        mode: curSettings.chatMode,
        emotion: replyEmotion,
        engineUsed,
        sources,
        language: detectedLanguage,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (curSettings.memoryEnabled) {
        await saveChatMessage(assistantMsg);

        // Save auto-extracted facts
        if (extractedFacts.length > 0) {
          const validCategories = ["name", "birthday", "likes", "dislikes", "other"];
          for (const ef of extractedFacts) {
            const safeCat = validCategories.includes(ef.category)
              ? ef.category
              : "other";
            const existing = facts.find(
              (f) =>
                f.category === safeCat &&
                f.key.toLowerCase() === ef.key.toLowerCase()
            );
            const factItem: IraFact = {
              id: existing ? existing.id : `fact_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              category: safeCat,
              key: ef.key,
              value: ef.value,
              updatedAt: Date.now(),
            };
            await saveFact(factItem);
            setFacts((prev) => [
              factItem,
              ...prev.filter((p) => p.id !== factItem.id),
            ]);
          }
        }

        // Save auto-extracted objects
        if (extractedObjects.length > 0) {
          for (const eo of extractedObjects) {
            const existing = objects.find(
              (o) => o.name.toLowerCase() === eo.name.toLowerCase()
            );
            const objItem: IraObject = {
              id: existing ? existing.id : `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: eo.name,
              details: eo.details,
              updatedAt: Date.now(),
            };
            await saveObject(objItem);
            setObjects((prev) => [
              objItem,
              ...prev.filter((p) => p.id !== objItem.id),
            ]);
          }
        }

        // Save Fictional Dream
        if (dreamResult && dreamResult.story) {
          const dreamItem: IraDream = {
            id: `dream_${Date.now()}`,
            title: dreamResult.title || "Fictional Dream",
            story: dreamResult.story,
            dateKey: new Date().toISOString().slice(0, 10),
            createdAt: Date.now(),
            language: String(detectedLanguage || curSettings.language),
            isFictional: true,
          };
          await saveDream(dreamItem);
          setDreams((prev) => [dreamItem, ...prev]);
          showToast("Saved a new Fictional Dream in Dreams.");
        }
      }

      setIsLoading(false);

      if (curSettings.autoSpeak || voiceConvRef.current) {
        handleSpeak(
          replyText,
          () => {
            setEmotion("neutral");
            if (voiceConvRef.current) {
              startListening();
            }
          },
          replyEmotion
        );
      } else {
        emotionResetTimerRef.current = window.setTimeout(() => {
          setEmotion("neutral");
        }, 3500);
      }
    },
    [facts, handleSpeak, messages, objects, showToast]
  );

  // Real Web Speech API Recognition
  const startListening = useCallback(async () => {
    if (!isSpeechRecognitionSupported()) {
      setMicPermission("unsupported");
      showToast("Speech recognition is not supported in this browser.");
      return;
    }

    const perm = await requestMicrophonePermission();
    setMicPermission(perm);
    if (perm === "denied") {
      showToast("Microphone permission was denied. Enable mic access in browser settings.");
      setVoiceConversationActive(false);
      return;
    }

    const SpeechRecognitionCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
        }
      ).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) return;

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = getSpeechLangCode(settingsRef.current.language);
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const transcript = event.results[lastIdx]?.[0]?.transcript?.trim();
      setIsListening(false);
      if (transcript) {
        handleSendMessage(transcript);
      }
    };

    recognition.onerror = (err) => {
      setIsListening(false);
      if (err?.error === "no-speech" && voiceConvRef.current) {
        showToast("Didn't hear anything — tap Mic or Voice Chat to speak again.");
      } else if (err?.error && err.error !== "aborted") {
        showToast(`Microphone error: ${err.error}`);
      }
      setVoiceConversationActive(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceConversationActive(false);
    }
  }, [handleSendMessage, showToast]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      handleStopSpeaking();
      startListening();
    }
  };

  const handleToggleVoiceConversation = () => {
    if (voiceConversationActive) {
      setVoiceConversationActive(false);
      stopListening();
      handleStopSpeaking();
    } else {
      unlockSpeechSynthesis();
      setVoiceConversationActive(true);
      handleStopSpeaking();
      startListening();
    }
  };

  const handleExportJson = async () => {
    const json = await exportAllMemoryAsJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ira-ai-memory-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported Ira AI memory as JSON.");
  };

  const handleRequestDeleteAllMemory = () => {
    setConfirmState({
      title: "Delete All Memory?",
      description:
        "This will permanently erase all saved chat history (ira_memory), personal facts (ira_facts), fictional dreams (ira_dreams), and saved objects (ira_object). Reminders and Notes will remain intact.",
      confirmLabel: "Delete Everything",
      onConfirm: async () => {
        await deleteAllMemoryStores();
        setMessages([]);
        setFacts([]);
        setDreams([]);
        setObjects([]);
        setConfirmState(null);
        showToast("All memory stores cleared.");
      },
    });
  };

  const engineStatusText =
    settings.engineMode === "local"
      ? "Engine: Local Offline"
      : settings.engineMode === "cloud"
      ? `Engine: Cloud Gemini${lastEngineUsed === "cloud" ? " (Active)" : ""}`
      : lastEngineUsed === "local"
      ? "Engine: Auto (Local Fallback)"
      : "Engine: Auto (Cloud Ready)";

  const viewTitleMap: Record<AppView, string> = {
    chat: "Chat",
    jarvis: "JARVIS Manager",
    memory: "Memory",
    dreams: "Dreams",
    reminders: "Reminders",
    avatar: "Avatar Studio",
    features: "Feature Center",
    settings: "Settings",
  };

  const bgClass =
    settings.theme === "light"
      ? "bg-slate-100 text-slate-900"
      : settings.theme === "midnight"
      ? "bg-[#05070D] text-slate-100"
      : "bg-[#090C14] text-slate-100";

  return (
    <div className={`min-h-screen flex flex-col ${bgClass} transition-colors duration-200`}>
      {/* Left Hamburger Side Menu */}
      <Sidebar
        open={sidebarOpen}
        activeView={activeView}
        onSelectView={setActiveView}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white/80 px-4 py-3 backdrop-blur-xl dark:border-white/10 dark:bg-[#090C14]/80">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap">
            Ira AI
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200">
            {viewTitleMap[activeView]}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{engineStatusText}</span>
        </div>
      </header>

      {/* Due Reminder Alert Banner */}
      {dueBanner && (
        <div className="mx-auto mt-3 flex w-full max-w-4xl items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              <strong>
                {dueBanner.type === "birthday" ? "Birthday Reminder: " : "Reminder: "}
              </strong>
              {dueBanner.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDueBanner(null)}
            className="rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Dismiss reminder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {activeView === "chat" && (
          <ChatView
            messages={messages}
            settings={settings}
            avatarConfig={avatarConfig}
            emotion={emotion}
            action={action}
            isLoading={isLoading}
            isSpeaking={isSpeaking}
            isPreparingVoice={isPreparingVoice}
            hasBlockedVoice={Boolean(blockedReplay)}
            isListening={isListening}
            voiceConversationActive={voiceConversationActive}
            micPermission={micPermission}
            engineStatusText={engineStatusText}
            onSendMessage={handleSendMessage}
            onChangeMode={(mode: ChatMode) =>
              handleUpdateSettings({ ...settings, chatMode: mode })
            }
            onToggleAutoSpeak={() => {
              const nextAutoSpeak = !settings.autoSpeak;
              if (!nextAutoSpeak) {
                handleStopSpeaking();
                showToast("Voice output muted.");
              } else {
                unlockSpeechSynthesis();
                showToast("Voice output enabled.");
              }
              handleUpdateSettings({ ...settings, autoSpeak: nextAutoSpeak });
            }}
            onToggleListening={handleToggleListening}
            onToggleVoiceConversation={handleToggleVoiceConversation}
            onSpeakMessage={(text, msgEmotion) => {
              unlockSpeechSynthesis();
              if (msgEmotion) setEmotion(msgEmotion);
              handleSpeak(
                text,
                () => setEmotion("neutral"),
                msgEmotion || "happy"
              );
            }}
            onReplayBlockedVoice={() => {
              if (blockedReplay) {
                const fn = blockedReplay;
                setBlockedReplay(null);
                fn();
              }
            }}
            onStopSpeaking={handleStopSpeaking}
            onTriggerAction={handleTriggerAction}
            onUploadVRMFile={handleUploadVRMFile}
          />
        )}

        {activeView === "jarvis" && (
          <JarvisView
            settings={settings}
            isSpeaking={isSpeaking}
            hasBlockedVoice={Boolean(blockedReplay)}
            onSpeak={(txt) => {
              unlockSpeechSynthesis();
              handleSpeak(txt, undefined, "neutral");
            }}
            onReplayBlockedVoice={() => {
              if (blockedReplay) {
                const fn = blockedReplay;
                setBlockedReplay(null);
                fn();
              }
            }}
            onToggleAutoSpeak={() => {
              const nextAutoSpeak = !settings.autoSpeak;
              if (!nextAutoSpeak) {
                handleStopSpeaking();
                showToast("Voice output muted.");
              } else {
                unlockSpeechSynthesis();
                showToast("Voice output enabled.");
              }
              handleUpdateSettings({ ...settings, autoSpeak: nextAutoSpeak });
            }}
            onNotify={showToast}
          />
        )}

        {activeView === "memory" && (
          <MemoryView
            messages={messages}
            facts={facts}
            objects={objects}
            memoryEnabled={settings.memoryEnabled}
            onToggleMemory={(enabled) =>
              handleUpdateSettings({ ...settings, memoryEnabled: enabled })
            }
            onSaveFact={async (fact) => {
              await saveFact(fact);
              setFacts((prev) => [fact, ...prev.filter((f) => f.id !== fact.id)]);
              showToast("Fact saved.");
            }}
            onDeleteFact={(id) =>
              setConfirmState({
                title: "Delete Saved Fact?",
                description: "Remove this personal fact from Ira's memory?",
                confirmLabel: "Delete Fact",
                onConfirm: async () => {
                  await deleteFact(id);
                  setFacts((prev) => prev.filter((f) => f.id !== id));
                  setConfirmState(null);
                },
              })
            }
            onSaveObject={async (obj) => {
              await saveObject(obj);
              setObjects((prev) => [obj, ...prev.filter((o) => o.id !== obj.id)]);
              showToast("Important object saved.");
            }}
            onDeleteObject={(id) =>
              setConfirmState({
                title: "Delete Saved Object?",
                description: "Remove this item from Ira's object memory?",
                confirmLabel: "Delete Object",
                onConfirm: async () => {
                  await deleteObject(id);
                  setObjects((prev) => prev.filter((o) => o.id !== id));
                  setConfirmState(null);
                },
              })
            }
            onDeleteMessage={(id) =>
              setConfirmState({
                title: "Delete Chat Message?",
                description: "Remove this message from Ira's conversation history?",
                confirmLabel: "Delete Message",
                onConfirm: async () => {
                  await deleteChatMessage(id);
                  setMessages((prev) => prev.filter((m) => m.id !== id));
                  setConfirmState(null);
                },
              })
            }
            onExportJson={handleExportJson}
            onRequestDeleteAll={handleRequestDeleteAllMemory}
          />
        )}

        {activeView === "dreams" && (
          <DreamsView
            dreams={dreams}
            isGenerating={isLoading}
            onTriggerDreamNow={() => handleSendMessage("Ira So Jao")}
            onDeleteDream={(id) =>
              setConfirmState({
                title: "Delete Fictional Dream?",
                description: "Permanently remove this fictional dream from your archive?",
                confirmLabel: "Delete Dream",
                onConfirm: async () => {
                  await deleteDream(id);
                  setDreams((prev) => prev.filter((d) => d.id !== id));
                  setConfirmState(null);
                },
              })
            }
          />
        )}

        {activeView === "reminders" && (
          <RemindersView
            reminders={reminders}
            plannerTasks={plannerTasks}
            notes={notes}
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={async () => {
              if (!("Notification" in window)) return;
              const perm = await Notification.requestPermission();
              setNotificationPermission(perm);
            }}
            onSaveReminder={async (rem) => {
              await saveReminder(rem);
              setReminders((prev) =>
                [rem, ...prev.filter((r) => r.id !== rem.id)].sort((a, b) =>
                  a.datetime.localeCompare(b.datetime)
                )
              );
              showToast("Reminder saved.");
            }}
            onDeleteReminder={(id) =>
              setConfirmState({
                title: "Delete Reminder?",
                description: "Remove this scheduled reminder?",
                confirmLabel: "Delete",
                onConfirm: async () => {
                  await deleteReminder(id);
                  setReminders((prev) => prev.filter((r) => r.id !== id));
                  setConfirmState(null);
                },
              })
            }
            onSavePlannerTask={async (task) => {
              await savePlannerTask(task);
              setPlannerTasks((prev) =>
                [task, ...prev.filter((t) => t.id !== task.id)].sort((a, b) =>
                  a.timeSlot.localeCompare(b.timeSlot)
                )
              );
            }}
            onDeletePlannerTask={(id) =>
              setConfirmState({
                title: "Delete Planner Task?",
                description: "Remove this time block from your daily planner?",
                confirmLabel: "Delete",
                onConfirm: async () => {
                  await deletePlannerTask(id);
                  setPlannerTasks((prev) => prev.filter((t) => t.id !== id));
                  setConfirmState(null);
                },
              })
            }
            onSaveNote={async (note) => {
              await saveNote(note);
              setNotes((prev) => [note, ...prev.filter((n) => n.id !== note.id)]);
              showToast("Note saved.");
            }}
            onDeleteNote={(id) =>
              setConfirmState({
                title: "Delete Note?",
                description: "Are you sure you want to delete this note?",
                confirmLabel: "Delete Note",
                onConfirm: async () => {
                  await deleteNote(id);
                  setNotes((prev) => prev.filter((n) => n.id !== id));
                  setConfirmState(null);
                },
              })
            }
          />
        )}

        {activeView === "avatar" && (
          <AvatarStudioView
            config={avatarConfig}
            emotion={emotion}
            action={action}
            isSpeaking={isSpeaking}
            onUpdateConfig={handleUpdateAvatarConfig}
            onSetEmotion={setEmotion}
            onTriggerAction={handleTriggerAction}
            onUploadVRMFile={handleUploadVRMFile}
            onRemoveVRMFile={handleRemoveVRMFile}
          />
        )}

        {activeView === "features" && (
          <FeatureCenterView
            settings={settings}
            onToggleFeature={(id: FeatureModuleId, enabled: boolean) =>
              handleUpdateSettings({
                ...settings,
                enabledFeatures: {
                  ...settings.enabledFeatures,
                  [id]: enabled,
                },
              })
            }
          />
        )}

        {activeView === "settings" && (
          <SettingsView
            settings={settings}
            hasServerKey={hasServerKey}
            micPermission={micPermission}
            isSpeaking={isSpeaking}
            onUpdateSettings={handleUpdateSettings}
            onUpdateMicPermission={setMicPermission}
            onTestVoice={() => {
              unlockSpeechSynthesis();
              handleSpeak(
                "Hey! Main Ira hoon. Meri aawaz ab bilkul clear aa rahi hai na?",
                undefined,
                "happy"
              );
            }}
            onStopVoice={handleStopSpeaking}
            onExportJson={handleExportJson}
            onRequestDeleteAll={handleRequestDeleteAllMemory}
            onGoToAvatarStudio={() => setActiveView("avatar")}
          />
        )}
      </main>

      {/* Subtle Toast Notice */}
      {toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 rounded-xl border border-white/15 bg-slate-900/95 px-4 py-2.5 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Global Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
