import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Cloud,
  Code2,
  ExternalLink,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  Monitor,
  Play,
  Plus,
  Radio,
  Send,
  Smartphone,
  Terminal,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { IraSettings } from "../types/ira";
import {
  addTool,
  buildAutoCodedTool,
  executeAutoCodedTool,
  getCloudTools,
  JarvisCloudTool,
  normalizeToolName,
  parseJarvisCommand,
  removeCloudTool,
} from "../lib/jarvisCloud";
import {
  TouchController,
  TouchCursorState,
  TouchStepLog,
} from "../lib/touchController";
import {
  isSpeechRecognitionSupported,
  requestMicrophonePermission,
  stopSpeaking,
  unlockSpeechSynthesis,
} from "../lib/speech";

interface JarvisMessage {
  id: string;
  role: "user" | "jarvis";
  text: string;
  timestamp: number;
  steps?: TouchStepLog[];
  actionUrl?: string;
  actionLabel?: string;
  codePreview?: string;
  toolUsed?: string;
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

interface JarvisViewProps {
  settings: IraSettings;
  isSpeaking: boolean;
  hasBlockedVoice: boolean;
  onSpeak: (text: string) => void;
  onReplayBlockedVoice: () => void;
  onToggleAutoSpeak: () => void;
  onNotify: (msg: string) => void;
}

export const JarvisView: React.FC<JarvisViewProps> = ({
  settings,
  isSpeaking,
  hasBlockedVoice,
  onSpeak,
  onReplayBlockedVoice,
  onToggleAutoSpeak,
  onNotify,
}) => {
  const [tools, setTools] = useState<JarvisCloudTool[]>(() => getCloudTools());
  const [messages, setMessages] = useState<JarvisMessage[]>([
    {
      id: "jarvis_init",
      role: "jarvis",
      text: "JARVIS Online, Sir. All 4 default Cloud tools (WhatsApp, Instagram, Gmail, YouTube) are connected. Say or press 'Hey Jarvis' to start voice + screen analysis together.",
      timestamp: Date.now(),
    },
  ]);

  const [input, setInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [statusLabel, setStatusLabel] = useState<
    "Standby" | "Listening" | "Observing Screen" | "Touch Control Active" | "Cloud Processing"
  >("Standby");

  const [isListening, setIsListening] = useState(false);
  const [wakeWordArmed, setWakeWordArmed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Screen Analysis state
  const [screenActive, setScreenActive] = useState(false);
  const [screenMode, setScreenMode] = useState<"live" | "simulated" | null>(null);
  const [screenSummary, setScreenSummary] = useState<string>("");
  const [attachedImageBase64, setAttachedImageBase64] = useState<string | null>(null);
  const [attachedImagePreview, setAttachedImagePreview] = useState<string | null>(null);

  // Add Tool UI state
  const [showAddToolBar, setShowAddToolBar] = useState(false);
  const [newToolInput, setNewToolInput] = useState("");
  const [inspectedToolCodeId, setInspectedToolCodeId] = useState<string | null>(null);

  // TouchController HUD state
  const [touchState, setTouchState] = useState<TouchCursorState>({
    x: 160,
    y: 260,
    visible: false,
    label: "Standby",
    pulsing: false,
    activeApp: null,
    typedBuffer: "",
    lastGesture: "Idle",
  });
  const [touchSteps, setTouchSteps] = useState<TouchStepLog[]>([]);
  const [lastTouchAction, setLastTouchAction] = useState<{
    url: string;
    label: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const wakeRecRef = useRef<SpeechRecognitionInstance | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const wakeArmedRef = useRef(wakeWordArmed);
  const wakeTriggeredRef = useRef(false);
  const screenActiveRef = useRef(screenActive);
  const toolsRef = useRef(tools);
  const screenSummaryRef = useRef(screenSummary);
  const phoneInputRef = useRef(phoneInput);
  const autoSpeakRef = useRef(settings.autoSpeak);

  useEffect(() => {
    wakeArmedRef.current = wakeWordArmed;
  }, [wakeWordArmed]);

  useEffect(() => {
    screenActiveRef.current = screenActive;
  }, [screenActive]);

  useEffect(() => {
    toolsRef.current = tools;
  }, [tools]);

  useEffect(() => {
    screenSummaryRef.current = screenSummary;
  }, [screenSummary]);

  useEffect(() => {
    phoneInputRef.current = phoneInput;
  }, [phoneInput]);

  useEffect(() => {
    autoSpeakRef.current = settings.autoSpeak;
  }, [settings.autoSpeak]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, touchSteps]);

  useEffect(() => {
    return () => {
      wakeArmedRef.current = false;
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      try {
        recognitionRef.current?.stop();
        wakeRecRef.current?.stop();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const touchController = useMemo(
    () =>
      new TouchController({
        onStateChange: (next) => setTouchState(next),
        onStepEmit: (step) => setTouchSteps((prev) => [...prev.slice(-7), step]),
      }),
    []
  );

  const appendJarvisMessage = useCallback(
    (msg: Omit<JarvisMessage, "id" | "timestamp">, forceSpeak = false) => {
      const full: JarvisMessage = {
        ...msg,
        id: `j_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, full]);
      if (msg.role === "jarvis" && (forceSpeak || autoSpeakRef.current)) {
        onSpeak(msg.text);
      }
    },
    [onSpeak]
  );

  // Exposed addTool(toolName) function per specification
  const handleAddTool = useCallback(
    async (rawToolName: string, announce = true): Promise<JarvisCloudTool | null> => {
      const cleanName = normalizeToolName(rawToolName);
      if (!cleanName) return null;

      setStatusLabel("Cloud Processing");
      const existing = toolsRef.current.find(
        (t) => t.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (existing) {
        const res = addTool(cleanName);
        setTools(res.tools);
        if (announce) {
          onNotify(res.statusMessage);
          appendJarvisMessage({
            role: "jarvis",
            text: `Yes Sir, ${res.statusMessage}. Ready for direct commands. Done Sir.`,
            actionUrl: res.tool.launchUrl || undefined,
            actionLabel: res.tool.launchUrl ? `Open ${res.tool.name}` : undefined,
            toolUsed: res.tool.name,
          });
        }
        setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
        return res.tool;
      }

      // Step 1: Search Internet via /api/jarvis, Step 2: Connect if found, Step 3: Auto-code if not found/deprecated
      let discovered: {
        foundOnline?: boolean;
        deprecated?: boolean;
        launchUrl?: string;
        category?: string;
        description?: string;
        generatedCode?: string;
        reply?: string;
        fallback?: string;
      } | null = null;

      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (settings.apiKey.trim()) {
          headers["x-custom-gemini-key"] = settings.apiKey.trim();
        }
        const resp = await fetch("/api/jarvis", {
          method: "POST",
          headers,
          body: JSON.stringify({
            action: "discover_tool",
            toolName: cleanName,
          }),
        });
        if (resp.ok) {
          discovered = await resp.json();
        }
      } catch {
        discovered = null;
      }

      let origin: JarvisCloudTool["origin"] = "internet";
      let sourceCode: string | undefined = discovered?.generatedCode || undefined;
      const launchUrl = discovered?.launchUrl || "";
      let category = discovered?.category || "Cloud Tool";
      let description = discovered?.description || "";

      const needsAutoCode =
        !discovered ||
        discovered.fallback === "local_jarvis" ||
        !discovered.foundOnline ||
        discovered.deprecated;

      if (needsAutoCode && !launchUrl) {
        const synthesized = buildAutoCodedTool(cleanName);
        if (!sourceCode) {
          sourceCode = synthesized.sourceCode;
        }
        category = discovered?.category || synthesized.category;
        description = discovered?.description || synthesized.description;
        origin = sourceCode ? "auto-coded" : "user";
      }

      const added = addTool(cleanName, {
        category,
        launchUrl,
        description,
        origin,
        sourceCode,
      });
      setTools(added.tools);
      onNotify(added.statusMessage);

      if (announce) {
        const autoNote =
          added.tool.origin === "auto-coded"
            ? ` Internet par exact active package na milne par maine khud iska Cloud code likh kar Cloud Space me save kar diya hai.`
            : "";
        appendJarvisMessage({
          role: "jarvis",
          text: `Yes Sir, ${added.statusMessage}.${autoNote} Done Sir.`,
          actionUrl: added.tool.launchUrl || undefined,
          actionLabel: added.tool.launchUrl ? `Open ${added.tool.name}` : undefined,
          codePreview: added.tool.sourceCode,
          toolUsed: added.tool.name,
        });
      }

      setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
      return added.tool;
    },
    [appendJarvisMessage, onNotify, settings.apiKey]
  );

  // Capture a snapshot frame from live video or simulated screen and silently observe
  const analyzeScreenSilently = useCallback(async () => {
    let frameBase64 = "";
    if (videoRef.current && videoRef.current.readyState >= 2) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 360;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.65);
          frameBase64 = dataUrl.split(",")[1] || "";
        }
      } catch {
        frameBase64 = "";
      }
    }

    if (!frameBase64) {
      setScreenSummary(
        "Screen observation active: Mobile/Desktop workspace visible with connected Cloud tools ready."
      );
      return;
    }

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (settings.apiKey.trim()) {
        headers["x-custom-gemini-key"] = settings.apiKey.trim();
      }
      const res = await fetch("/api/jarvis", {
        method: "POST",
        headers,
        body: JSON.stringify({
          action: "analyze_screen",
          screenImageBase64: frameBase64,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.summary) {
          setScreenSummary(data.summary);
        }
      }
    } catch {
      setScreenSummary("Screen stream active. Observing silently, Sir.");
    }
  }, [settings.apiKey]);

  const stopScreenAnalysis = useCallback(() => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    screenActiveRef.current = false;
    setScreenActive(false);
    setScreenMode(null);
    setStatusLabel(isListening ? "Listening" : "Standby");
  }, [isListening]);

  // Execute a JARVIS command directly without loops or repetitive clarification
  const executeCommand = useCallback(
    async (rawText: string, fromVoice = false) => {
      const text = rawText.trim();
      if (!text) return;

      unlockSpeechSynthesis();
      const userEntry: JarvisMessage = {
        id: `u_${Date.now()}`,
        role: "user",
        text,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, userEntry]);
      setIsProcessing(true);

      const parsed = parseJarvisCommand(text, toolsRef.current);

      try {
        // Case 1: "Ye dekh, ye tools achhe lag rahe hai, mujhe ye tools tere andar chahiye" or explicit "Add <Tool>"
        if (parsed.isBatchApplyPhrase || parsed.explicitAddNames.length > 0) {
          const candidates: string[] = [...parsed.explicitAddNames];

          const possibleKnown = [
            "WhatsApp",
            "Instagram",
            "Gmail",
            "YouTube",
            "Telegram",
            "Spotify",
            "Maps",
            "GitHub",
            "LinkedIn",
            "Calendar",
            "Drive",
            "Notion",
            "Canva",
            "Discord",
            "Slack",
            "Calculator",
          ];
          for (const k of possibleKnown) {
            if (new RegExp(`\\b${k}\\b`, "i").test(text) && !candidates.includes(k)) {
              candidates.push(k);
            }
          }

          // If screenshot attached + batch phrase, analyze image for tool names via /api/jarvis
          if (attachedImageBase64 && candidates.length === 0) {
            try {
              const headers: Record<string, string> = { "Content-Type": "application/json" };
              if (settings.apiKey.trim()) {
                headers["x-custom-gemini-key"] = settings.apiKey.trim();
              }
              const r = await fetch("/api/jarvis", {
                method: "POST",
                headers,
                body: JSON.stringify({
                  action: "analyze_screen",
                  screenImageBase64: attachedImageBase64,
                  command:
                    "List ONLY the app or tool names shown in this image, comma separated.",
                }),
              });
              if (r.ok) {
                const d = await r.json();
                const summaryStr = String(d.summary || "");
                for (const k of possibleKnown) {
                  if (new RegExp(`\\b${k}\\b`, "i").test(summaryStr) && !candidates.includes(k)) {
                    candidates.push(k);
                  }
                }
                if (candidates.length === 0 && summaryStr.includes(",")) {
                  summaryStr
                    .split(",")
                    .map((s) => normalizeToolName(s))
                    .filter((s) => s.length >= 2 && s.length <= 24)
                    .slice(0, 5)
                    .forEach((s) => {
                      if (!candidates.includes(s)) candidates.push(s);
                    });
                }
              }
            } catch {
              // ignore
            }
          }

          if (candidates.length === 0 && parsed.requestedUnknownTool) {
            candidates.push(parsed.requestedUnknownTool);
          }

          if (candidates.length === 0) {
            setShowAddToolBar(true);
            appendJarvisMessage(
              {
                role: "jarvis",
                text: "Yes Sir, Cloud Tool Injector open kar diya hai. Tool ka naam likhiye — main turant Cloud me connect kar dunga.",
              },
              fromVoice
            );
            return;
          }

          const connectedNames: string[] = [];
          for (const name of candidates) {
            const added = await handleAddTool(name, false);
            if (added) connectedNames.push(added.name);
          }
          setAttachedImageBase64(null);
          setAttachedImagePreview(null);
          onNotify(`Tool Added to Cloud - ${connectedNames.join(", ")} Connected`);
          appendJarvisMessage(
            {
              role: "jarvis",
              text: `Yes Sir, Tool Added to Cloud - ${connectedNames.join(", ")} Connected. Ab aap direct in tools me kaam bol sakte hain. Done Sir.`,
              toolUsed: connectedNames.join(", "),
            },
            fromVoice
          );
          return;
        }

        // Case 2: Matched an existing Cloud Tool -> Direct execution via TouchController or Auto-Code
        if (parsed.matchedTool) {
          const tool = parsed.matchedTool;
          if (tool.sourceCode && !tool.launchUrl) {
            const output = executeAutoCodedTool(tool.sourceCode, text);
            appendJarvisMessage(
              {
                role: "jarvis",
                text: output,
                codePreview: tool.sourceCode,
                toolUsed: tool.name,
              },
              fromVoice
            );
            return;
          }

          setStatusLabel("Touch Control Active");
          setTouchSteps([]);
          const phoneDigits =
            parsed.phone || phoneInputRef.current.replace(/[^\d]/g, "");

          if (
            parsed.isMessagingIntent ||
            tool.name.toLowerCase() === "whatsapp" ||
            tool.name.toLowerCase() === "gmail"
          ) {
            const seq = await touchController.executeMessagingSequence(tool.name, {
              recipient: parsed.recipient,
              phone: phoneDigits,
              text: parsed.extractedMsg || "Hello from JARVIS",
              customUrl: tool.launchUrl,
            });
            setLastTouchAction({
              url: seq.launchUrl,
              label: `Open ${tool.name}`,
            });
            appendJarvisMessage(
              {
                role: "jarvis",
                text: `Yes Sir, ${tool.name} Touch Control se execute ho gaya hai${
                  parsed.recipient ? ` (${parsed.recipient})` : ""
                }. Done Sir.`,
                steps: seq.steps,
                actionUrl: seq.launchUrl,
                actionLabel: `Open ${tool.name}`,
                toolUsed: tool.name,
              },
              fromVoice
            );
          } else {
            const searchQuery = parsed.isSearchIntent
              ? text
                  .replace(new RegExp(tool.name, "ig"), "")
                  .replace(/\b(open|kholo|search|find|play|chalao|me|par|pe|karo|dhundo)\b/gi, "")
                  .trim()
              : "";
            const seq = await touchController.executeSimpleOpenSequence(tool.name, {
              query: searchQuery,
              customUrl: tool.launchUrl,
            });
            setLastTouchAction({
              url: seq.launchUrl,
              label: `Open ${tool.name}`,
            });
            appendJarvisMessage(
              {
                role: "jarvis",
                text: `Yes Sir, ${tool.name} open kar diya gaya hai via Touch Control. Done Sir.`,
                steps: seq.steps,
                actionUrl: seq.launchUrl,
                actionLabel: `Open ${tool.name}`,
                toolUsed: tool.name,
              },
              fromVoice
            );
          }
          return;
        }

        // Case 3: User requested an UNKNOWN tool -> Search Internet -> Connect OR Auto-Code -> Execute immediately (NO LOOP)
        if (parsed.requestedUnknownTool) {
          const addedTool = await handleAddTool(parsed.requestedUnknownTool, false);
          if (addedTool) {
            if (addedTool.launchUrl) {
              setStatusLabel("Touch Control Active");
              setTouchSteps([]);
              const seq = await touchController.executeSimpleOpenSequence(addedTool.name, {
                customUrl: addedTool.launchUrl,
              });
              setLastTouchAction({
                url: seq.launchUrl,
                label: `Open ${addedTool.name}`,
              });
              appendJarvisMessage(
                {
                  role: "jarvis",
                  text: `Yes Sir, Tool Added to Cloud - ${addedTool.name} Connected aur Touch Control se launch kar diya hai. Done Sir.`,
                  steps: seq.steps,
                  actionUrl: seq.launchUrl,
                  actionLabel: `Open ${addedTool.name}`,
                  codePreview: addedTool.sourceCode,
                  toolUsed: addedTool.name,
                },
                fromVoice
              );
            } else if (addedTool.sourceCode) {
              const runOut = executeAutoCodedTool(addedTool.sourceCode, text);
              appendJarvisMessage(
                {
                  role: "jarvis",
                  text: `Yes Sir, ${addedTool.name} ke liye naya Cloud module code bana kar Cloud Storage me save kar diya hai. Result: ${runOut}`,
                  codePreview: addedTool.sourceCode,
                  toolUsed: addedTool.name,
                },
                fromVoice
              );
            }
            return;
          }
        }

        // Case 4: General Boss/Manager Command Delegation
        setStatusLabel("Cloud Processing");
        let delegatedReply = "";
        try {
          const headers: Record<string, string> = { "Content-Type": "application/json" };
          if (settings.apiKey.trim()) {
            headers["x-custom-gemini-key"] = settings.apiKey.trim();
          }
          const resp = await fetch("/api/jarvis", {
            method: "POST",
            headers,
            body: JSON.stringify({
              action: "delegate_command",
              command: text,
              connectedTools: toolsRef.current.map((t) => t.name),
              screenSummary: screenSummaryRef.current,
            }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.reply) {
              delegatedReply = data.reply;
            }
          }
        } catch {
          delegatedReply = "";
        }

        if (!delegatedReply) {
          delegatedReply = screenActiveRef.current
            ? `Yes Sir, screen observation active hai (${
                screenSummaryRef.current || "Workspace visible"
              }). Command noted: "${text}". Connected tools (${toolsRef.current
                .map((t) => t.name)
                .join(", ")}) ready hain. Done Sir.`
            : `Yes Sir, command received: "${text}". Aap kisi bhi Cloud tool (${toolsRef.current
                .map((t) => t.name)
                .join(", ")}) ka naam bol kar direct execute kar sakte hain. Done Sir.`;
        }

        appendJarvisMessage(
          {
            role: "jarvis",
            text: delegatedReply,
          },
          fromVoice
        );
      } finally {
        setIsProcessing(false);
        setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
      }
    },
    [
      appendJarvisMessage,
      attachedImageBase64,
      handleAddTool,
      onNotify,
      settings.apiKey,
      touchController,
    ]
  );

  // Single push-to-talk command listener (Hindi + English mix)
  const startVoiceCommandListening = useCallback(async () => {
    if (!isSpeechRecognitionSupported()) {
      onNotify("Voice recognition is not supported in this browser.");
      return;
    }

    const perm = await requestMicrophonePermission();
    if (perm === "denied") {
      onNotify("Microphone permission denied.");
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

    const rec = new SpeechRecognitionCtor();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.continuous = false;

    rec.onresult = (event) => {
      const idx = event.results.length - 1;
      const transcript = event.results[idx]?.[0]?.transcript?.trim();
      setIsListening(false);
      setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
      if (transcript) {
        void executeCommand(transcript, true);
      }
    };

    rec.onerror = (err) => {
      setIsListening(false);
      setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
      if (err?.error && err.error !== "aborted" && err.error !== "no-speech") {
        onNotify(`Mic error: ${err.error}`);
      }
    };

    rec.onend = () => {
      setIsListening(false);
      setStatusLabel((cur) =>
        cur === "Listening"
          ? screenActiveRef.current
            ? "Observing Screen"
            : "Standby"
          : cur
      );
    };

    recognitionRef.current = rec;
    try {
      setIsListening(true);
      setStatusLabel("Listening");
      rec.start();
    } catch {
      setIsListening(false);
      setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
    }
  }, [executeCommand, onNotify]);

  // WAKE WORD + SCREEN ANALYSIS — BOTH START AT THE SAME TIME!
  const activateHeyJarvis = useCallback(
    async (initialCommandAfterWake?: string) => {
      unlockSpeechSynthesis();
      setStatusLabel("Observing Screen");

      // 1) Start Screen Analysis automatically via getDisplayMedia (with simulated fallback if restricted)
      if (!screenActiveRef.current) {
        let liveStarted = false;
        if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
          try {
            const stream = await navigator.mediaDevices.getDisplayMedia({
              video: true,
              audio: false,
            });
            screenStreamRef.current = stream;
            screenActiveRef.current = true;
            setScreenActive(true);
            setScreenMode("live");
            liveStarted = true;
            const track = stream.getVideoTracks()[0];
            if (track) {
              track.onended = () => stopScreenAnalysis();
            }
            window.setTimeout(() => {
              if (videoRef.current) {
                videoRef.current.srcObject = stream;
                void videoRef.current.play().catch(() => {});
              }
              void analyzeScreenSilently();
            }, 350);
          } catch {
            liveStarted = false;
          }
        }

        if (!liveStarted) {
          screenActiveRef.current = true;
          setScreenActive(true);
          setScreenMode("simulated");
          setScreenSummary(
            "Screen Capture HUD active: Observing screen silently without interrupting, Sir."
          );
        }
      }

      // 2) Speak confirmation once, then stay silent & listen
      if (!initialCommandAfterWake) {
        appendJarvisMessage(
          {
            role: "jarvis",
            text: "Yes Sir, I can see your screen",
          },
          true
        );
        // Delay slightly so previous wake mic session cleanly releases hardware on mobile/Chrome
        window.setTimeout(() => {
          void startVoiceCommandListening();
        }, 220);
      } else {
        onSpeak("Yes Sir, I can see your screen");
        await executeCommand(initialCommandAfterWake, true);
      }
    },
    [
      analyzeScreenSilently,
      appendJarvisMessage,
      executeCommand,
      onSpeak,
      startVoiceCommandListening,
      stopScreenAnalysis,
    ]
  );

  // Continuous background "Hey Jarvis" wake-word monitor toggle
  const toggleWakeWordListener = useCallback(async () => {
    if (wakeWordArmed) {
      wakeArmedRef.current = false;
      setWakeWordArmed(false);
      try {
        wakeRecRef.current?.stop();
      } catch {
        // ignore
      }
      onNotify("Hey Jarvis wake-word standby disabled.");
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      onNotify("Browser SpeechRecognition unavailable — use the Hey Jarvis button.");
      return;
    }

    const perm = await requestMicrophonePermission();
    if (perm === "denied") {
      onNotify("Microphone permission denied.");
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
      wakeRecRef.current?.stop();
    } catch {
      // ignore
    }

    wakeTriggeredRef.current = false;
    const wakeRec = new SpeechRecognitionCtor();
    wakeRec.lang = "en-IN";
    wakeRec.interimResults = true;
    wakeRec.continuous = true;

    wakeRec.onresult = (event) => {
      if (wakeTriggeredRef.current) return;
      const idx = event.results.length - 1;
      const result = event.results[idx];
      const transcript = result?.[0]?.transcript?.trim() || "";
      if (/hey\s+jarvis/i.test(transcript)) {
        // Trigger immediately on final, or if exact wake phrase detected cleanly
        if (!result.isFinal && transcript.length > 18) return;
        wakeTriggeredRef.current = true;
        const trailing = transcript.replace(/.*hey\s+jarvis[,:\s]*/i, "").trim();
        wakeArmedRef.current = false;
        setWakeWordArmed(false);
        try {
          wakeRec.stop();
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          void activateHeyJarvis(trailing || undefined);
        }, 200);
      }
    };

    wakeRec.onerror = () => {
      wakeArmedRef.current = false;
      setWakeWordArmed(false);
    };

    wakeRec.onend = () => {
      if (wakeArmedRef.current && !wakeTriggeredRef.current) {
        try {
          wakeRec.start();
        } catch {
          wakeArmedRef.current = false;
          setWakeWordArmed(false);
        }
      }
    };

    wakeRecRef.current = wakeRec;
    try {
      wakeArmedRef.current = true;
      setWakeWordArmed(true);
      wakeRec.start();
      onNotify("Wake word armed: Say 'Hey Jarvis' anytime.");
    } catch {
      wakeArmedRef.current = false;
      setWakeWordArmed(false);
      onNotify("Could not start wake listener — tap Hey Jarvis button directly.");
    }
  }, [activateHeyJarvis, onNotify, wakeWordArmed]);

  const handleImageAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      setAttachedImagePreview(dataUrl);
      const comma = dataUrl.indexOf(",");
      if (comma !== -1) {
        setAttachedImageBase64(dataUrl.slice(comma + 1));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val || isProcessing) return;
    setInput("");
    const wakeMatch = val.match(/^hey\s+jarvis(?:[,:\s]+(.*))?$/i);
    if (wakeMatch) {
      void activateHeyJarvis(wakeMatch[1]?.trim() || undefined);
      return;
    }
    void executeCommand(val, false);
  };

  return (
    <div className="min-h-[calc(100vh-61px)] bg-[#020617] text-slate-100">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6">
        {/* Futuristic Orbit + Cloud Telemetry Section */}
        <section className="relative overflow-hidden rounded-2xl border border-sky-500/20 bg-slate-950/80 px-4 py-6 sm:px-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.12) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Top Action Header */}
            <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-mono text-sky-400">
                <span className="font-semibold tracking-widest uppercase">
                  J.A.R.V.I.S // AI BOSS MANAGER
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void activateHeyJarvis()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 px-3.5 py-1.5 font-semibold text-sky-200 transition-colors hover:bg-sky-500/30 cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5 text-sky-300" />
                  Hey Jarvis
                </button>
                <button
                  type="button"
                  onClick={() => void toggleWakeWordListener()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                    wakeWordArmed
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                      : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-sky-500/40"
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {wakeWordArmed ? "Wake Armed" : "Arm Wake Word"}
                </button>
                <button
                  type="button"
                  onClick={onToggleAutoSpeak}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                    settings.autoSpeak
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-900/90 text-slate-400"
                  }`}
                >
                  {settings.autoSpeak ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  Voice: {settings.autoSpeak ? "ON" : "OFF"}
                </button>
                {screenActive && (
                  <button
                    type="button"
                    onClick={stopScreenAnalysis}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Stop Screen
                  </button>
                )}
              </div>
            </div>

            {/* Center 3-Ring Rotating Floating Orbit with "J" */}
            <div className="my-2 flex items-center justify-center">
              <div className="animate-jarvis-float relative flex h-44 w-44 items-center justify-center sm:h-48 sm:w-48">
                <div
                  className={`absolute inset-4 rounded-full bg-sky-500/20 blur-2xl transition-opacity duration-300 ${
                    isSpeaking || isListening || statusLabel === "Touch Control Active"
                      ? "opacity-100"
                      : "opacity-65"
                  }`}
                />
                <div
                  className="animate-jarvis-ring-1 absolute inset-0 rounded-full border-2 border-dashed border-sky-400/55 shadow-[0_0_24px_rgba(56,189,248,0.28)]"
                  aria-hidden="true"
                />
                <div
                  className="animate-jarvis-ring-2 absolute inset-4 rounded-full border-2 border-cyan-400/75 border-t-transparent border-l-transparent shadow-[0_0_18px_rgba(34,211,238,0.35)]"
                  aria-hidden="true"
                />
                <div
                  className="animate-jarvis-ring-3 absolute inset-8 rounded-full border-2 border-blue-400/85 border-b-transparent shadow-[0_0_15px_rgba(59,130,246,0.45)]"
                  aria-hidden="true"
                />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-sky-300/60 bg-slate-950/90 shadow-[0_0_30px_rgba(56,189,248,0.5)]">
                  <span className="font-display text-4xl font-extrabold tracking-tight text-sky-300 drop-shadow-[0_0_12px_rgba(56,189,248,0.85)]">
                    J
                  </span>
                </div>
              </div>
            </div>

            {/* Status Bar directly below Orbit */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
              <span className="text-sky-300">
                ● STATUS: <strong className="text-white">{statusLabel.toUpperCase()}</strong>
              </span>
              {screenActive && (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Eye className="h-3.5 w-3.5" />
                  SCREEN ANALYSIS ACTIVE ({screenMode === "live" ? "LIVE STREAM" : "HUD OBSERVING"})
                </span>
              )}
              {hasBlockedVoice && (
                <button
                  type="button"
                  onClick={onReplayBlockedVoice}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-slate-950 font-semibold cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Play Voice
                </button>
              )}
              {isSpeaking && (
                <button
                  type="button"
                  onClick={() => stopSpeaking()}
                  className="text-amber-300 underline cursor-pointer"
                >
                  Stop Voice
                </button>
              )}
            </div>

            {/* Cloud Status Bar */}
            <div className="mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/25 bg-slate-900/90 px-4 py-2 text-xs font-mono">
              <span className="inline-flex items-center gap-2 text-emerald-300">
                <Cloud className="h-3.5 w-3.5 text-sky-400" />
                Cloud Storage: Connected | Phone Storage Used: 0 MB
              </span>
              <span className="text-slate-400 tabular-nums">
                Tools Connected: <strong className="text-sky-300">{tools.length}</strong>
              </span>
            </div>
          </div>
        </section>

        {/* Main Asymmetric Console */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left 7 Cols: Cloud Tools Bar + Command Chat + Input */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">
                    Cloud Tool Registry (0 MB Phone Storage)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Connected tools execute immediately without re-asking. Unknown tools auto-search or auto-code.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddToolBar((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Tool
                </button>
              </div>

              {showAddToolBar && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newToolInput.trim()) return;
                    const names = newToolInput
                      .split(/,|\band\b|\baur\b/i)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    setNewToolInput("");
                    setShowAddToolBar(false);
                    void (async () => {
                      for (const name of names) {
                        await handleAddTool(name, true);
                      }
                    })();
                  }}
                  className="mt-3 flex gap-2 border-t border-slate-800 pt-3"
                >
                  <input
                    type="text"
                    value={newToolInput}
                    onChange={(e) => setNewToolInput(e.target.value)}
                    placeholder="Enter tool name(s) (e.g. Telegram, Spotify, GSTCalculator)..."
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    Connect to Cloud
                  </button>
                </form>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {tools.map((tool) => (
                  <div
                    key={tool.id}
                    className="group flex items-center gap-1.5 rounded-xl border border-sky-500/25 bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => void executeCommand(`Open ${tool.name}`)}
                      className="font-medium text-sky-200 hover:text-white cursor-pointer"
                      title={tool.description}
                    >
                      {tool.name}
                    </button>
                    <span className="text-[10px] font-mono text-slate-500">
                      {tool.origin === "auto-coded" ? "CODE" : "CLOUD"}
                    </span>
                    {tool.sourceCode && (
                      <button
                        type="button"
                        onClick={() =>
                          setInspectedToolCodeId((cur) =>
                            cur === tool.id ? null : tool.id
                          )
                        }
                        className="text-amber-300 hover:text-amber-200 cursor-pointer"
                        aria-label={`Inspect code for ${tool.name}`}
                        title="View Cloud Code"
                      >
                        <Code2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {tool.origin !== "default" && (
                      <button
                        type="button"
                        onClick={() => setTools(removeCloudTool(tool.id))}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                        aria-label={`Remove ${tool.name}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {inspectedToolCodeId && (
                <div className="mt-3 rounded-xl border border-amber-500/30 bg-slate-900 p-3">
                  {(() => {
                    const t = tools.find((item) => item.id === inspectedToolCodeId);
                    if (!t) return null;
                    return (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-amber-300">
                            Cloud Code · {t.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const out = executeAutoCodedTool(
                                t.sourceCode || "",
                                input.trim() || "test run"
                              );
                              appendJarvisMessage({
                                role: "jarvis",
                                text: out,
                                toolUsed: t.name,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 font-semibold text-slate-950 hover:bg-amber-300 cursor-pointer"
                          >
                            <Play className="h-3 w-3" />
                            Run Cloud Module
                          </button>
                        </div>
                        <pre className="mt-2 overflow-x-auto text-[11px] font-mono text-slate-300">
                          {t.sourceCode}
                        </pre>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Command Chat Area */}
            <div className="flex h-[380px] flex-col rounded-2xl border border-slate-800 bg-slate-950/90">
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      m.role === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        m.role === "user"
                          ? "bg-sky-600 text-white"
                          : "border border-sky-500/20 bg-slate-900 text-slate-100"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                        <span>{m.role === "user" ? "SIR" : "JARVIS"}</span>
                        {m.toolUsed && (
                          <span className="text-sky-400">{m.toolUsed}</span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap">{m.text}</p>

                      {m.steps && m.steps.length > 0 && (
                        <div className="mt-2.5 space-y-1 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[11px] text-sky-300">
                          {m.steps.map((s) => (
                            <div key={s.id}>{s.message}</div>
                          ))}
                        </div>
                      )}

                      {m.codePreview && (
                        <pre className="mt-2.5 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
                          {m.codePreview}
                        </pre>
                      )}

                      {m.actionUrl && (
                        <div className="mt-2.5">
                          <a
                            href={m.actionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                          >
                            {m.actionLabel || "Open Tool"}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              <div className="border-t border-slate-800 p-3 space-y-2.5">
                {attachedImagePreview && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-500/30 bg-slate-900 px-3 py-1.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={attachedImagePreview}
                        alt="Attached tools preview"
                        className="h-8 w-8 rounded object-cover border border-slate-700"
                      />
                      <span className="truncate text-sky-300">
                        Tool screenshot attached for JARVIS inspection
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAttachedImagePreview(null);
                        setAttachedImageBase64(null);
                      }}
                      className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Optional recipient phone (e.g. +9198...) for wa.me"
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-sky-500/50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5 text-sky-400" />
                    Show Tools Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageAttach}
                      className="hidden"
                    />
                  </label>
                </div>

                <form onSubmit={handleSubmit} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isListening) {
                        try {
                          recognitionRef.current?.stop();
                        } catch {
                          // ignore
                        }
                        setIsListening(false);
                        setStatusLabel(screenActiveRef.current ? "Observing Screen" : "Standby");
                      } else {
                        unlockSpeechSynthesis();
                        void startVoiceCommandListening();
                      }
                    }}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                      isListening
                        ? "border-rose-500 bg-rose-500/20 text-rose-300"
                        : "border-slate-700 bg-slate-900 text-sky-300 hover:border-sky-400"
                    }`}
                    aria-label={isListening ? "Stop voice input" : "Start voice command"}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>

                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder='Give command (e.g. "WhatsApp me Mummy ko message karo")...'
                    className="h-10 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />

                  <button
                    type="submit"
                    disabled={!input.trim() || isProcessing}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-sky-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Execute
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                  {[
                    "WhatsApp me Mummy ko message karo",
                    "YouTube open karo",
                    "Instagram open karo",
                    "Create GSTCalculator",
                  ].map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => void executeCommand(cmd, false)}
                      className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-slate-300 hover:border-sky-500/40 hover:text-sky-200 cursor-pointer"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 Cols: TouchController HUD + Screen Analysis Feed */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-sky-400" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    TouchController HUD
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-sky-300 tabular-nums">
                  {touchState.lastGesture}
                </span>
              </div>

              <div className="relative mt-3 h-56 overflow-hidden rounded-xl border border-sky-500/25 bg-[#030B1A] p-3">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 text-[11px] font-mono text-slate-400">
                  <span>
                    APP: <strong className="text-sky-300">{touchState.activeApp || "READY"}</strong>
                  </span>
                  <span className="tabular-nums">
                    XY: ({touchState.x}, {touchState.y})
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2 text-slate-300">
                    Chat / Target Area
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-2">
                    <span className="truncate text-slate-200">
                      {touchState.typedBuffer || "Touch input buffer idle..."}
                    </span>
                    <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                      SEND
                    </span>
                  </div>
                </div>

                {touchState.visible && (
                  <div
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
                    style={{
                      left: `${Math.min(90, Math.max(10, (touchState.x / 330) * 100))}%`,
                      top: `${Math.min(88, Math.max(18, (touchState.y / 520) * 100))}%`,
                    }}
                  >
                    <div
                      className={`h-7 w-7 rounded-full border-2 border-sky-300 bg-sky-400/30 shadow-[0_0_16px_rgba(56,189,248,0.9)] ${
                        touchState.pulsing ? "scale-125" : "scale-100"
                      } transition-transform`}
                    />
                  </div>
                )}

                <div className="absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-mono">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => void touchController.tap(170, 210, "Manual tap(170, 210)")}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:border-sky-400 cursor-pointer"
                    >
                      tap()
                    </button>
                    <button
                      type="button"
                      onClick={() => void touchController.swipe("up")}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:border-sky-400 cursor-pointer"
                    >
                      swipe()
                    </button>
                    <button
                      type="button"
                      onClick={() => void touchController.typeText("Yes Sir, Done Sir")}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:border-sky-400 cursor-pointer"
                    >
                      typeText()
                    </button>
                    <button
                      type="button"
                      onClick={() => void touchController.pressSend(lastTouchAction?.url)}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:border-sky-400 cursor-pointer"
                    >
                      pressSend()
                    </button>
                  </div>
                  {lastTouchAction && (
                    <a
                      href={lastTouchAction.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded bg-sky-500 px-2 py-1 font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      {lastTouchAction.label}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>

              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3 font-mono text-[11px]">
                <div className="mb-1.5 flex items-center gap-1.5 text-slate-400">
                  <Terminal className="h-3.5 w-3.5 text-sky-400" />
                  <span>TOUCH CONTROL EXECUTION LOG</span>
                </div>
                {touchSteps.length === 0 ? (
                  <p className="text-slate-500">Awaiting command delegation, Sir.</p>
                ) : (
                  <div className="space-y-1 text-sky-200">
                    {touchSteps.slice(-4).map((st) => (
                      <div key={st.id}>{st.message}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-sky-400" />
                  <h2 className="font-display text-sm font-semibold text-white">
                    Screen Analysis Observer
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {screenActive ? "OBSERVING" : "STANDBY"}
                </span>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
                {screenActive && screenMode === "live" ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-36 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-36 flex-col items-center justify-center px-4 text-center">
                    <Monitor
                      className={`h-7 w-7 ${
                        screenActive ? "text-emerald-400" : "text-slate-600"
                      }`}
                    />
                    <p className="mt-2 text-xs text-slate-300">
                      {screenActive
                        ? screenSummary ||
                          "Observing screen silently. Waiting for your command, Sir."
                        : "Press 'Hey Jarvis' to wake voice + start automatic screen analysis together."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
