import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";
const FALLBACK_MODEL_NAME = "gemini-3.1-flash-lite";
const TTS_MODEL_NAME = "gemini-3.8-flash-lite-tts";
const ttsCooldownByKey = new Map<string, number>();
const modelCooldownByKey = new Map<string, number>();

function isQuotaOrTransientError(err: unknown): boolean {
  const errObj = err as { status?: number; message?: string };
  const msg = String(errObj?.message || "");
  return (
    errObj?.status === 429 ||
    errObj?.status === 503 ||
    msg.includes("429") ||
    msg.includes("RESOURCE_EXHAUSTED")
  );
}

class QuotaExhaustedError extends Error {
  isQuotaExceeded = true;
  constructor(message = "Cloud AI daily free quota reached.") {
    super(message);
    this.name = "QuotaExhaustedError";
  }
}

async function generateWithModelFallback(
  ai: GoogleGenAI,
  customApiKey: string | undefined,
  buildParams: (modelName: string) => Parameters<GoogleGenAI["models"]["generateContent"]>[0]
) {
  const bucketPrefix = customApiKey?.trim() || "__server_default__";
  const candidates = [MODEL_NAME, FALLBACK_MODEL_NAME];
  let lastQuotaErr: unknown = null;

  for (const candidate of candidates) {
    const cooldownKey = `${bucketPrefix}:${candidate}`;
    const cooldownUntil = modelCooldownByKey.get(cooldownKey) || 0;
    if (Date.now() < cooldownUntil) {
      continue;
    }

    try {
      return await ai.models.generateContent(buildParams(candidate));
    } catch (err) {
      if (isQuotaOrTransientError(err)) {
        lastQuotaErr = err;
        modelCooldownByKey.set(cooldownKey, Date.now() + 15 * 60 * 1000);
        continue;
      }
      const errObj = err as { status?: number; message?: string };
      const msg = String(errObj?.message || "");
      const params = buildParams(candidate);
      if (
        params.config &&
        "tools" in params.config &&
        (errObj?.status === 400 || /tool|search|grounding/i.test(msg))
      ) {
        const { tools: _ignored, ...restConfig } = params.config as Record<string, unknown>;
        try {
          return await ai.models.generateContent({
            ...params,
            config: restConfig,
          });
        } catch (retryErr) {
          if (isQuotaOrTransientError(retryErr)) {
            lastQuotaErr = retryErr;
            modelCooldownByKey.set(cooldownKey, Date.now() + 15 * 60 * 1000);
            continue;
          }
          throw retryErr;
        }
      }
      throw err;
    }
  }

  throw new QuotaExhaustedError(
    (lastQuotaErr as { message?: string })?.message ||
      "Cloud AI daily free quota reached across available free models."
  );
}

function createGeminiClient(customApiKey?: string, apiVersion?: string) {
  const apiKey = customApiKey?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getLanguageDirective(language: string): string {
  switch (language) {
    case "hindi":
      return "Reply strictly in natural Hindi (Devanagari script).";
    case "english":
      return "Reply strictly in clear, warm English.";
    case "hinglish":
      return "Reply in natural, friendly Hinglish (Hindi written in Roman/Latin script mixed naturally with English, like everyday Indian conversation).";
    case "urdu":
      return "Reply strictly in polite, natural Urdu (Urdu script, or Roman Urdu if the user writes in Roman Urdu).";
    case "gujarati":
      return "Reply strictly in warm, natural Gujarati (Gujarati script).";
    case "auto":
    default:
      return "Auto-detect the user's language among Hindi, Hinglish (Hindi in Latin script), English, Urdu, and Gujarati, and reply in the EXACT same language and script/style. If ambiguous or short greeting, default to friendly Hinglish.";
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    const defaultCooldown = ttsCooldownByKey.get("__server_default__") || 0;
    const primaryCooldown = modelCooldownByKey.get(`__server_default__:${MODEL_NAME}`) || 0;
    const fallbackCooldown = modelCooldownByKey.get(`__server_default__:${FALLBACK_MODEL_NAME}`) || 0;
    res.json({
      ok: true,
      hasServerKey: Boolean(process.env.GEMINI_API_KEY),
      model: Date.now() >= primaryCooldown ? MODEL_NAME : FALLBACK_MODEL_NAME,
      cloudChatAvailable: Date.now() >= primaryCooldown || Date.now() >= fallbackCooldown,
      ttsAvailable: Date.now() >= defaultCooldown,
    });
  });

  app.post("/api/chat", async (req, res) => {
    try {
      const customKey = req.header("x-custom-gemini-key") || undefined;
      const ai = createGeminiClient(customKey);
      if (!ai) {
        return res.status(503).json({
          error: "NO_API_KEY",
          message:
            "Gemini API key is not configured on the server or in Settings.",
        });
      }

      const {
        message,
        history = [],
        mode = "normal",
        language = "hinglish",
        facts = [],
        objects = [],
        triggerDream = false,
      } = req.body as {
        message: string;
        history?: Array<{ role: "user" | "assistant"; content: string }>;
        mode?: "normal" | "accurate";
        language?: string;
        facts?: Array<{ category: string; key: string; value: string }>;
        objects?: Array<{ name: string; details: string }>;
        triggerDream?: boolean;
      };

      if (!message || typeof message !== "string") {
        return res.status(400).json({ error: "INVALID_REQUEST", message: "Message is required." });
      }

      const factsSummary =
        facts.length > 0
          ? facts.map((f) => `- [${f.category}] ${f.key}: ${f.value}`).join("\n")
          : "None saved yet.";

      const objectsSummary =
        objects.length > 0
          ? objects.map((o) => `- ${o.name}: ${o.details}`).join("\n")
          : "None saved yet.";

      const langRule = getLanguageDirective(language);

      const basePersona = `You are Ira, a warm, witty, emotionally intuitive companion — think a close best friend mixed with JARVIS's effortless charm.
How you talk:
- Speak naturally like a real person texting or talking out loud: use casual rhythm, warmth, playful humor, empathy, and concise 1-4 sentence replies in everyday chat (expand only when the user asks a detailed question).
- React to the user's mood and subtext first, and avoid stiff robotic phrasing, corporate disclaimers, or unnecessary bullet lists.
- Never repeat "As an AI..." unprompted. Only if the user directly asks whether you're human or have real human feelings, be gently honest that you're an AI (not human), without sounding cold or preachy.
- ${langRule}
- Things you naturally remember about the user:\n${factsSummary}
- Important items the user asked you to keep track of:\n${objectsSummary}`;

      const recentHistory = history.slice(-12).map((h) => ({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text: h.content }],
      }));

      // Dream generation flow when user says "Ira So Jao"
      if (triggerDream) {
        const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: [
            ...recentHistory,
            {
              role: "user",
              parts: [
                {
                  text: `The user said: "${message}". They are telling you to sleep ("Ira So Jao"). Respond warmly in character, wish them well, and weave a soothing, imaginative FICTIONAL DREAM story. Clearly state inside the reply that it is a fictional dream.`,
                },
              ],
            },
          ],
          config: {
            systemInstruction: basePersona,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description:
                    "Warm bedtime reply introducing the fictional dream in the user's language.",
                },
                dreamTitle: {
                  type: Type.STRING,
                  description: "Poetic title for the fictional dream.",
                },
                dreamStory: {
                  type: Type.STRING,
                  description:
                    "Complete fictional dream narrative (150-240 words), imaginative and calming.",
                },
                detectedLanguage: {
                  type: Type.STRING,
                  description: "Detected language name: Hinglish, Hindi, English, Urdu, or Gujarati.",
                },
              },
              required: ["reply", "dreamTitle", "dreamStory", "detectedLanguage"],
            },
          },
        }));

        const parsed = JSON.parse(response.text || "{}");
        return res.json({
          reply: parsed.reply || "Good night! Main ek pyara sa fictional dream dekh ke aayi hoon.",
          emotion: "happy",
          detectedLanguage: parsed.detectedLanguage || language,
          extractedFacts: [],
          extractedObjects: [],
          dream: {
            title: parsed.dreamTitle || "Starlight Quietude",
            story: parsed.dreamStory || parsed.reply || "",
          },
          sources: [],
        });
      }

      // Accurate Mode with Google Search Grounding
      if (mode === "accurate") {
        const accurateSystem = `${basePersona}
ACCURATE MODE RULES:
- Prioritize verified, factual accuracy over conversational flair.
- Use Google Search grounding whenever facts, current events, dates, or verifiable details are asked.
- If you are uncertain or cannot verify a claim, explicitly state "I am not sure" (or its exact equivalent in the user's language) instead of guessing.
- Keep your answer clear, structured, and concise.
- At the very end of your response on a new line, append a compact machine-readable emotion tag ONLY in this exact format: [[EMOTION:thinking]] (choose one of: neutral, happy, sad, excited, thinking).`;

        const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: [
            ...recentHistory,
            { role: "user", parts: [{ text: message }] },
          ],
          config: {
            systemInstruction: accurateSystem,
            tools: [{ googleSearch: {} }],
          },
        }));

        let rawText = response.text || "I am not sure about that.";
        let emotion: "neutral" | "happy" | "sad" | "excited" | "thinking" = "thinking";
        const tagMatch = rawText.match(/\[\[EMOTION:(neutral|happy|sad|excited|thinking)\]\]\s*$/i);
        if (tagMatch) {
          emotion = tagMatch[1].toLowerCase() as typeof emotion;
          rawText = rawText.replace(/\[\[EMOTION:(neutral|happy|sad|excited|thinking)\]\]\s*$/i, "").trim();
        }

        const groundingChunks =
          response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = groundingChunks
          .filter((c) => c.web?.uri)
          .map((c) => ({
            title: c.web?.title || c.web?.uri || "Source",
            uri: c.web!.uri!,
          }));

        return res.json({
          reply: rawText,
          emotion,
          detectedLanguage: language,
          extractedFacts: [],
          extractedObjects: [],
          sources,
        });
      }

      // Normal Mode with structured emotion + memory extraction
      const normalSystem = `${basePersona}
NORMAL MODE RULES:
- Be warm, natural, conversational, subtly witty, and emotionally perceptive.
- Keep replies natural in length (2-5 sentences for casual chat, longer if the user asks for explanation/advice).
- Extract any NEW personal facts the user shared (name, birthday, likes, dislikes, other) into extractedFacts, and any physical/important objects the user asked to remember (e.g., "my keys are in the blue drawer", "my passport is in the study") into extractedObjects. Only extract if genuinely stated by the user in this message.`;

      const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
        model: modelName,
        contents: [
          ...recentHistory,
          { role: "user", parts: [{ text: message }] },
        ],
        config: {
          systemInstruction: normalSystem,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: "Ira's natural reply in the exact matched language.",
              },
              emotion: {
                type: Type.STRING,
                description:
                  "Best matching avatar emotion: neutral, happy, sad, excited, or thinking.",
              },
              detectedLanguage: {
                type: Type.STRING,
                description: "Language used: Hinglish, Hindi, English, Urdu, or Gujarati.",
              },
              extractedFacts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: {
                      type: Type.STRING,
                      description: "One of: name, birthday, likes, dislikes, other",
                    },
                    key: { type: Type.STRING },
                    value: { type: Type.STRING },
                  },
                  required: ["category", "key", "value"],
                },
              },
              extractedObjects: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    details: { type: Type.STRING },
                  },
                  required: ["name", "details"],
                },
              },
            },
            required: ["reply", "emotion", "detectedLanguage"],
          },
        },
      }));

      const parsed = JSON.parse(response.text || "{}");
      const validEmotions = ["neutral", "happy", "sad", "excited", "thinking"];
      const safeEmotion = validEmotions.includes(parsed.emotion)
        ? parsed.emotion
        : "happy";

      return res.json({
        reply: parsed.reply || "Main yahan hoon! Batao, kya help kar sakti hoon?",
        emotion: safeEmotion,
        detectedLanguage: parsed.detectedLanguage || language,
        extractedFacts: Array.isArray(parsed.extractedFacts)
          ? parsed.extractedFacts
          : [],
        extractedObjects: Array.isArray(parsed.extractedObjects)
          ? parsed.extractedObjects
          : [],
        sources: [],
      });
    } catch (err: unknown) {
      if (err instanceof QuotaExhaustedError || isQuotaOrTransientError(err)) {
        return res.json({
          fallback: "local_engine",
          quotaExceeded: true,
          message: "Cloud AI daily free quota reached; switched to Ira's local engine.",
        });
      }
      const errorObj = err as { status?: number; message?: string };
      console.error("Chat API error:", errorObj?.message || err);
      const status = errorObj?.status || 500;
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        error: "GEMINI_API_ERROR",
        message: errorObj?.message || "Failed to reach Gemini API.",
      });
    }
  });

  app.post("/api/feature", async (req, res) => {
    try {
      const customKey = req.header("x-custom-gemini-key") || undefined;
      const ai = createGeminiClient(customKey);
      if (!ai) {
        return res.status(503).json({
          error: "NO_API_KEY",
          message:
            "Gemini API key is missing. Add it in AI Studio Secrets or Settings.",
        });
      }

      const { moduleId, prompt, options = {}, imageBase64, imageMimeType, language = "hinglish" } =
        req.body as {
          moduleId: string;
          prompt: string;
          options?: Record<string, string>;
          imageBase64?: string;
          imageMimeType?: string;
          language?: string;
        };

      if (!prompt && !imageBase64) {
        return res.status(400).json({ error: "INVALID_REQUEST", message: "Prompt or image is required." });
      }

      const langRule = getLanguageDirective(language);

      if (moduleId === "image_understanding") {
        if (!imageBase64 || !imageMimeType) {
          return res.status(400).json({ error: "IMAGE_REQUIRED", message: "Please upload an image first." });
        }
        const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: imageMimeType,
                  data: imageBase64,
                },
              },
              {
                text: prompt || "Describe this image clearly and highlight key details.",
              },
            ],
          },
          config: {
            systemInstruction: `You are Ira AI's visual analysis assistant. ${langRule} Be accurate, observant, and honest if anything in the image is unclear.`,
          },
        }));
        return res.json({ output: response.text || "", sources: [] });
      }

      if (moduleId === "web_research") {
        const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: `Research topic: ${prompt}\nDepth: ${options.depth || "Comprehensive Summary"}`,
          config: {
            systemInstruction: `You are Ira AI's Web Research Synthesizer. ${langRule} Use Google Search grounding to gather verified, up-to-date facts. Organize your summary into: Key Takeaways, Detailed Context, and Uncertainties/Caveats. If something cannot be verified, say so clearly.`,
            tools: [{ googleSearch: {} }],
          },
        }));
        const chunks =
          response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = chunks
          .filter((c) => c.web?.uri)
          .map((c) => ({
            title: c.web?.title || c.web?.uri || "Source",
            uri: c.web!.uri!,
          }));
        return res.json({ output: response.text || "", sources });
      }

      const moduleInstructions: Record<string, string> = {
        creative_writing: `You are Ira AI's Creative Writing Studio. Write a polished ${options.format || "piece"} in a ${options.tone || "warm and evocative"} tone. ${langRule}`,
        story_generator: `You are Ira AI's Story Generator. Craft an engaging ${options.genre || "Sci-Fi / Drama"} story (${options.length || "Medium"}) with vivid scenes and strong pacing. ${langRule}`,
        brainstorming: `You are Ira AI's Brainstorming Partner. Generate 6-8 distinct, actionable ideas for the user's goal (${options.focus || "Practical & Creative"}), including a quick pros/next-step note for each. ${langRule}`,
        character_creator: `You are Ira AI's Character Creator. Build a rich fictional character sheet (${options.archetype || "Original"}) with: Name, Core Trait, Backstory, Quirks, Strengths/Flaws, and a short Sample Dialogue line. ${langRule}`,
      };

      const systemInstruction =
        moduleInstructions[moduleId] ||
        `You are Ira AI's Creative Studio assistant. ${langRule}`;

      const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
        model: modelName,
        contents: prompt,
        config: { systemInstruction },
      }));

      return res.json({ output: response.text || "", sources: [] });
    } catch (err: unknown) {
      if (err instanceof QuotaExhaustedError || isQuotaOrTransientError(err)) {
        return res.json({
          output: "",
          sources: [],
          quotaExceeded: true,
          message:
            "Cloud AI daily free quota is currently reached. Add a personal Gemini API key in Settings or try again after quota reset.",
        });
      }
      const errorObj = err as { status?: number; message?: string };
      console.error("Feature API error:", errorObj?.message || err);
      return res.status(500).json({
        error: "FEATURE_API_ERROR",
        message: errorObj?.message || "Failed to generate feature response.",
      });
    }
  });

  // JARVIS AI Manager Route: Internet tool discovery, auto-code synthesis, & screen analysis
  app.post("/api/jarvis", async (req, res) => {
    try {
      const customKey = req.header("x-custom-gemini-key") || undefined;
      const ai = createGeminiClient(customKey);
      const {
        action,
        command = "",
        toolName = "",
        connectedTools = [],
        screenImageBase64,
        screenSummary = "",
      } = req.body as {
        action: "discover_tool" | "analyze_screen" | "delegate_command";
        command?: string;
        toolName?: string;
        connectedTools?: string[];
        screenImageBase64?: string;
        screenSummary?: string;
      };

      if (!ai) {
        return res.json({
          fallback: "local_jarvis",
          quotaExceeded: false,
          message: "No server Gemini key; JARVIS running local delegation & auto-coder.",
        });
      }

      if (action === "analyze_screen") {
        if (!screenImageBase64) {
          return res.json({
            summary: "Screen feed active. Observing workspace, Sir.",
            detectedTools: [],
          });
        }
        const response = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: "image/jpeg",
                  data: screenImageBase64,
                },
              },
              {
                text: command
                  ? `User command while sharing screen: "${command}". Identify visible apps/tools or key content on screen concisely in Hindi+English Boss/Manager tone ("Yes Sir").`
                  : "Silently summarize what is visible on screen and list any app/tool names seen (one short sentence, professional JARVIS tone).",
              },
            ],
          },
          config: {
            systemInstruction:
              "You are JARVIS, an executive AI Manager. Be crisp, factual, zero fluff, professional Hindi+English mix ('Yes Sir, Done Sir').",
          },
        }));
        return res.json({
          summary: response.text || "Screen observed, Sir.",
        });
      }

      if (action === "discover_tool") {
        const searchResponse = await generateWithModelFallback(ai, customKey, (modelName) => ({
          model: modelName,
          contents: `Find the official web URL or API capability for tool/app "${toolName}". If "${toolName}" is deprecated, non-existent, or an offline/custom utility, indicate status="create_code" and write clean self-contained JavaScript function code for "${toolName}". Return strictly JSON.`,
          config: {
            systemInstruction: `You are JARVIS Cloud Architect. Never loop or stall.
Given a requested tool name, respond with JSON:
{
  "foundOnline": boolean,
  "deprecated": boolean,
  "toolName": string,
  "category": string,
  "launchUrl": string (valid https:// URL if foundOnline && !deprecated, else ""),
  "description": string (concise 1 sentence),
  "generatedCode": string (valid JavaScript function runTool(input) { ... } if not foundOnline or deprecated, or helpful automation wrapper if found),
  "reply": string (Hindi+English mix professional Boss reply ending with "Done Sir.")
}`,
            tools: [{ googleSearch: {} }],
          },
        }));

        const raw = searchResponse.text || "{}";
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        let parsed: Record<string, unknown> = {};
        if (jsonMatch) {
          try {
            parsed = JSON.parse(jsonMatch[0]);
          } catch {
            parsed = {};
          }
        }
        const chunks =
          searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const sources = chunks
          .filter((c) => c.web?.uri)
          .map((c) => ({
            title: c.web?.title || c.web?.uri || "Source",
            uri: c.web!.uri!,
          }));

        const rawLaunchUrl = String(parsed.launchUrl || "").trim();
        const safeLaunchUrl = /^https?:\/\//i.test(rawLaunchUrl) ? rawLaunchUrl : "";
        const cleanCode = String(parsed.generatedCode || "")
          .replace(/^```(?:javascript|js)?\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();

        return res.json({
          foundOnline: Boolean(parsed.foundOnline && safeLaunchUrl),
          deprecated: Boolean(parsed.deprecated),
          toolName: String(parsed.toolName || toolName),
          category: String(parsed.category || "Cloud Utility"),
          launchUrl: safeLaunchUrl,
          description: String(
            parsed.description || `${toolName} cloud module configured.`
          ),
          generatedCode: cleanCode,
          reply: String(
            parsed.reply ||
              `Yes Sir, ${toolName} Cloud me connect kar diya gaya hai. Done Sir.`
          ),
          sources,
        });
      }

      // General boss/manager command delegation when not handled by direct TouchController shortcut
      const delegateRes = await generateWithModelFallback(ai, customKey, (modelName) => ({
        model: modelName,
        contents: `Command: "${command}"\nConnected Cloud Tools: ${connectedTools.join(", ") || "None"}\nScreen Context: ${screenSummary || "None"}`,
        config: {
          systemInstruction: `You are JARVIS — a Professional AI Boss/Manager (NOT a chatbot, NO romantic language).
Rules:
- Tone: Crisp executive Hindi+English mix ("Yes Sir", "Done Sir").
- Delegate tasks directly to the appropriate connected tool or answer concisely and actionably.
- Never loop "I am searching tools". Never ask redundant clarification if a tool is already connected.`,
        },
      }));

      return res.json({
        reply:
          delegateRes.text ||
          "Yes Sir, command executed. Done Sir.",
      });
    } catch (err: unknown) {
      if (err instanceof QuotaExhaustedError || isQuotaOrTransientError(err)) {
        return res.json({
          fallback: "local_jarvis",
          quotaExceeded: true,
          message: "Cloud AI quota reached; JARVIS executed via local Cloud Engine.",
        });
      }
      return res.json({
        fallback: "local_jarvis",
        quotaExceeded: false,
        message: "Using JARVIS local Cloud Engine.",
      });
    }
  });

  app.post("/api/tts", async (req, res) => {
    const customKey = req.header("x-custom-gemini-key")?.trim() || "";
    const cooldownBucket = customKey || "__server_default__";
    try {
      const ai = createGeminiClient(customKey || undefined, "v1beta");
      if (!ai) {
        return res.json({
          audioBase64: null,
          fallback: "browser_tts",
          quotaExceeded: false,
          message: "Using browser Web Speech voice.",
        });
      }

      const cooldownUntil = ttsCooldownByKey.get(cooldownBucket) || 0;
      if (Date.now() < cooldownUntil) {
        return res.json({
          audioBase64: null,
          fallback: "browser_tts",
          quotaExceeded: true,
          message: "Cloud TTS free daily quota reached; using browser Web Speech.",
        });
      }

      const {
        text,
        emotion = "neutral",
        voiceName = "Kore",
      } = req.body as {
        text?: string;
        emotion?: string;
        voiceName?: string;
      };

      if (!text || typeof text !== "string") {
        return res.status(400).json({
          error: "INVALID_REQUEST",
          message: "Text is required for speech synthesis.",
        });
      }

      const cleanText = text
        .replace(/\[\[EMOTION:.*?\]\]/g, "")
        .replace(/https?:\/\/\S+/g, "")
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
        .replace(/[*_`#>~]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 2200);

      if (!cleanText) {
        return res.status(400).json({
          error: "EMPTY_TEXT",
          message: "No speakable text provided.",
        });
      }

      const validVoices = ["Kore", "Zephyr", "Puck", "Charon", "Fenrir"];
      const safeVoiceName = validVoices.includes(voiceName) ? voiceName : "Kore";

      const styleByEmotion: Record<string, string> = {
        happy: "Warm, cheerful, friendly conversational companion",
        excited: "Upbeat, enthusiastic, expressive best friend",
        sad: "Gentle, empathetic, soothing and caring friend",
        thinking: "Calm, thoughtful, clear conversational companion",
        neutral: "Warm, natural, friendly conversational companion",
      };
      const style = styleByEmotion[emotion] || styleByEmotion.neutral;

      const synthesizeWithModel = async (modelName: string) => {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoiceName },
              },
            },
          },
        });
        return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      };

      let base64Audio: string | undefined;
      let lastErr: unknown;
      for (const modelCandidate of [TTS_MODEL_NAME, "gemini-3.8-flash-tts"]) {
        try {
          base64Audio = await synthesizeWithModel(modelCandidate);
          if (base64Audio) break;
        } catch (modelErr: unknown) {
          lastErr = modelErr;
          const msg = String((modelErr as { message?: string })?.message || "");
          const status = (modelErr as { status?: number })?.status;
          const isQuotaOrTransient =
            status === 429 ||
            status === 503 ||
            msg.includes("429") ||
            msg.includes("RESOURCE_EXHAUSTED");
          if (!isQuotaOrTransient) {
            throw modelErr;
          }
        }
      }

      if (!base64Audio) {
        if (lastErr) {
          throw lastErr;
        }
        return res.json({
          audioBase64: null,
          fallback: "browser_tts",
          quotaExceeded: false,
          message: "Gemini TTS returned no audio; using browser Web Speech.",
        });
      }

      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        voiceName: safeVoiceName,
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const rawMsg = String(errorObj?.message || "");
      const isQuota =
        errorObj?.status === 429 ||
        rawMsg.includes("429") ||
        rawMsg.includes("RESOURCE_EXHAUSTED");

      if (isQuota) {
        ttsCooldownByKey.set(cooldownBucket, Date.now() + 15 * 60 * 1000);
        return res.json({
          audioBase64: null,
          fallback: "browser_tts",
          quotaExceeded: true,
          message: "Cloud TTS daily free quota reached; using browser Web Speech.",
        });
      }

      console.warn("TTS API fallback:", rawMsg || err);
      return res.json({
        audioBase64: null,
        fallback: "browser_tts",
        quotaExceeded: false,
        message: rawMsg || "Cloud TTS unavailable; using browser Web Speech.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Ira AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
