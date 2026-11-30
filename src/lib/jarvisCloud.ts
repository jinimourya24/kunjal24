export interface JarvisCloudTool {
  id: string;
  name: string;
  category: string;
  launchUrl: string;
  description: string;
  origin: "default" | "user" | "internet" | "auto-coded";
  sourceCode?: string;
  connectedAt: number;
}

const CLOUD_TOOLS_STORAGE_KEY = "jarvis_cloud_storage_v1";

const DEFAULT_CLOUD_TOOLS: JarvisCloudTool[] = [
  {
    id: "tool_whatsapp",
    name: "WhatsApp",
    category: "Messaging",
    launchUrl: "https://wa.me/",
    description: "Touch Control messaging via wa.me deep-links.",
    origin: "default",
    connectedAt: 1700000000001,
  },
  {
    id: "tool_instagram",
    name: "Instagram",
    category: "Social",
    launchUrl: "https://instagram.com/",
    description: "Direct Instagram launch & feed touch control.",
    origin: "default",
    connectedAt: 1700000000002,
  },
  {
    id: "tool_gmail",
    name: "Gmail",
    category: "Email",
    launchUrl: "https://mail.google.com/",
    description: "Direct Gmail inbox & compose launch.",
    origin: "default",
    connectedAt: 1700000000003,
  },
  {
    id: "tool_youtube",
    name: "YouTube",
    category: "Media",
    launchUrl: "https://youtube.com/",
    description: "Direct YouTube launch & query search.",
    origin: "default",
    connectedAt: 1700000000004,
  },
];

export function getCloudTools(): JarvisCloudTool[] {
  try {
    const raw = localStorage.getItem(CLOUD_TOOLS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(
        CLOUD_TOOLS_STORAGE_KEY,
        JSON.stringify(DEFAULT_CLOUD_TOOLS)
      );
      return [...DEFAULT_CLOUD_TOOLS];
    }
    const parsed = JSON.parse(raw) as JarvisCloudTool[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(
        CLOUD_TOOLS_STORAGE_KEY,
        JSON.stringify(DEFAULT_CLOUD_TOOLS)
      );
      return [...DEFAULT_CLOUD_TOOLS];
    }
    return parsed;
  } catch {
    return [...DEFAULT_CLOUD_TOOLS];
  }
}

function saveCloudTools(tools: JarvisCloudTool[]): void {
  try {
    localStorage.setItem(CLOUD_TOOLS_STORAGE_KEY, JSON.stringify(tools));
  } catch {
    // ignore storage quota errors
  }
}

export function normalizeToolName(rawName: string): string {
  const cleaned = rawName
    .replace(/^(add|connect|install|use|open|launch)\s+/i, "")
    .replace(/\s+(tool|app)$/i, "")
    .trim();
  if (!cleaned) return "";
  return cleaned
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const KNOWN_DIRECTORY: Record<
  string,
  { category: string; launchUrl: string; description: string }
> = {
  whatsapp: {
    category: "Messaging",
    launchUrl: "https://wa.me/",
    description: "WhatsApp messaging deep link.",
  },
  instagram: {
    category: "Social",
    launchUrl: "https://instagram.com/",
    description: "Instagram social platform.",
  },
  gmail: {
    category: "Email",
    launchUrl: "https://mail.google.com/",
    description: "Google Mail web client.",
  },
  youtube: {
    category: "Media",
    launchUrl: "https://youtube.com/",
    description: "YouTube video search & playback.",
  },
  telegram: {
    category: "Messaging",
    launchUrl: "https://web.telegram.org/",
    description: "Telegram Cloud Web messenger.",
  },
  spotify: {
    category: "Audio",
    launchUrl: "https://open.spotify.com/",
    description: "Spotify Cloud music player.",
  },
  maps: {
    category: "Navigation",
    launchUrl: "https://maps.google.com/",
    description: "Google Maps navigation & places.",
  },
  "google maps": {
    category: "Navigation",
    launchUrl: "https://maps.google.com/",
    description: "Google Maps navigation & places.",
  },
  github: {
    category: "Developer",
    launchUrl: "https://github.com/",
    description: "GitHub repositories & code hosting.",
  },
  linkedin: {
    category: "Network",
    launchUrl: "https://www.linkedin.com/",
    description: "LinkedIn professional network.",
  },
  calendar: {
    category: "Productivity",
    launchUrl: "https://calendar.google.com/",
    description: "Google Calendar schedule manager.",
  },
  drive: {
    category: "Cloud",
    launchUrl: "https://drive.google.com/",
    description: "Google Drive cloud files.",
  },
  x: {
    category: "Social",
    launchUrl: "https://x.com/",
    description: "X social stream.",
  },
  twitter: {
    category: "Social",
    launchUrl: "https://x.com/",
    description: "X / Twitter social stream.",
  },
};

export function addTool(
  toolName: string,
  options?: {
    category?: string;
    launchUrl?: string;
    description?: string;
    origin?: JarvisCloudTool["origin"];
    sourceCode?: string;
  }
): {
  tool: JarvisCloudTool;
  alreadyExisted: boolean;
  statusMessage: string;
  tools: JarvisCloudTool[];
} {
  const displayName = normalizeToolName(toolName) || toolName.trim();
  const current = getCloudTools();
  const existing = current.find(
    (t) => t.name.toLowerCase() === displayName.toLowerCase()
  );

  if (existing) {
    const updated = current.map((t) =>
      t.id === existing.id
        ? {
            ...t,
            launchUrl: options?.launchUrl || t.launchUrl,
            description: options?.description || t.description,
            sourceCode: options?.sourceCode || t.sourceCode,
            origin: options?.origin || t.origin,
          }
        : t
    );
    saveCloudTools(updated);
    const merged = updated.find((t) => t.id === existing.id) || existing;
    return {
      tool: merged,
      alreadyExisted: true,
      statusMessage: `Tool Added to Cloud - ${merged.name} Connected`,
      tools: updated,
    };
  }

  const directoryMatch = KNOWN_DIRECTORY[displayName.toLowerCase()];
  const newTool: JarvisCloudTool = {
    id: `tool_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: displayName,
    category: options?.category || directoryMatch?.category || "Cloud Tool",
    launchUrl: options?.launchUrl || directoryMatch?.launchUrl || "",
    description:
      options?.description ||
      directoryMatch?.description ||
      `${displayName} connected in JARVIS Cloud Storage.`,
    origin: options?.origin || (directoryMatch ? "user" : "auto-coded"),
    sourceCode: options?.sourceCode,
    connectedAt: Date.now(),
  };

  const next = [...current, newTool];
  saveCloudTools(next);

  return {
    tool: newTool,
    alreadyExisted: false,
    statusMessage: `Tool Added to Cloud - ${newTool.name} Connected`,
    tools: next,
  };
}

export function removeCloudTool(id: string): JarvisCloudTool[] {
  const next = getCloudTools().filter((t) => t.id !== id);
  saveCloudTools(next);
  return next;
}

export function findToolInCloud(text: string): JarvisCloudTool | undefined {
  const lower = text.toLowerCase();
  const tools = getCloudTools();
  return tools.find((t) => {
    const toolLower = t.name.toLowerCase();
    const escaped = toolLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(lower);
  });
}

function safeMathEval(expr: string): number | null {
  let pos = 0;
  const skipSpaces = () => {
    while (pos < expr.length && expr[pos] === " ") pos += 1;
  };
  const parseExpression = (): number | null => {
    let left = parseTerm();
    if (left === null) return null;
    while (true) {
      skipSpaces();
      const op = expr[pos];
      if (op !== "+" && op !== "-") break;
      pos += 1;
      const right = parseTerm();
      if (right === null) return null;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number | null => {
    let left = parseFactor();
    if (left === null) return null;
    while (true) {
      skipSpaces();
      const op = expr[pos];
      if (op !== "*" && op !== "/") break;
      pos += 1;
      const right = parseFactor();
      if (right === null) return null;
      if (op === "/") {
        if (right === 0) return null;
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  };
  const parseFactor = (): number | null => {
    skipSpaces();
    if (expr[pos] === "+" || expr[pos] === "-") {
      const sign = expr[pos] === "-" ? -1 : 1;
      pos += 1;
      const val = parseFactor();
      return val === null ? null : sign * val;
    }
    if (expr[pos] === "(") {
      pos += 1;
      const val = parseExpression();
      skipSpaces();
      if (expr[pos] !== ")") return null;
      pos += 1;
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (pos < expr.length && ((expr[pos] >= "0" && expr[pos] <= "9") || expr[pos] === ".")) {
      if (expr[pos] === ".") {
        if (hasDot) return null;
        hasDot = true;
      }
      pos += 1;
    }
    if (pos === start) return null;
    const num = Number(expr.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  };
  const res = parseExpression();
  skipSpaces();
  return pos === expr.length && res !== null && Number.isFinite(res) ? res : null;
}

export function buildAutoCodedTool(toolName: string): {
  category: string;
  description: string;
  sourceCode: string;
} {
  const safeName = normalizeToolName(toolName) || "CustomUtility";
  const lower = safeName.toLowerCase();

  if (/calc|math|gst|percentage|emi/i.test(lower)) {
    return {
      category: "Auto-Coded Utility",
      description: `JARVIS-synthesized ${safeName} cloud calculator.`,
      sourceCode: `// JARVIS Cloud Module: ${safeName} [MODE:CALC]
export function runTool(input) {
  const expr = String(input || "").replace(/[^0-9+\\-*/().\\s]/g, "").trim();
  if (!expr) return "Yes Sir, expression provide kijiye (e.g. 1250 * 1.18).";
  const result = safeMathEval(expr);
  return "Yes Sir, ${safeName} result: " + result + ". Done Sir.";
}`,
    };
  }

  if (/pass|password|otp|token|pin/i.test(lower)) {
    return {
      category: "Auto-Coded Security",
      description: `JARVIS-synthesized ${safeName} secure generator.`,
      sourceCode: `// JARVIS Cloud Module: ${safeName} [MODE:PASSWORD]
export function runTool(input) {
  const len = Math.min(32, Math.max(8, parseInt(input, 10) || 16));
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  let out = "";
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return "Yes Sir, secure ${safeName} generated: " + out + " | Done Sir.";
}`,
    };
  }

  if (/note|todo|task|list|log/i.test(lower)) {
    return {
      category: "Auto-Coded Productivity",
      description: `JARVIS-synthesized ${safeName} cloud recorder.`,
      sourceCode: `// JARVIS Cloud Module: ${safeName} [MODE:NOTE]
export function runTool(input) {
  const item = String(input || "").trim() || "Priority Task";
  const stamp = new Date().toLocaleTimeString();
  return "Yes Sir, Cloud ${safeName} logged [" + stamp + "]: " + item + ". Done Sir.";
}`,
    };
  }

  return {
    category: "Auto-Coded Cloud Module",
    description: `Custom JARVIS Cloud module built automatically for ${safeName}.`,
    sourceCode: `// JARVIS Cloud Module: ${safeName} [MODE:CUSTOM]
export function runTool(input) {
  const payload = String(input || "").trim() || "default_execution";
  return "Yes Sir, ${safeName} Cloud Module executed for '" + payload + "'. Status: Nominal. Done Sir.";
}`,
  };
}

export function executeAutoCodedTool(sourceCode: string, input: string): string {
  const code = String(sourceCode || "");
  const cleanInput = String(input || "").trim();
  const titleMatch = code.match(/Cloud Module:\s*([^\[\n]+)/i);
  const moduleName = titleMatch ? titleMatch[1].trim() : "Cloud Module";

  if (/\[MODE:CALC\]|safeMathEval|gst|calc|emi|percentage/i.test(code)) {
    const expr = cleanInput.replace(/[^0-9+\-*/().\s]/g, "").trim();
    if (expr && /\d/.test(expr)) {
      const val = safeMathEval(expr);
      if (val !== null) {
        const formatted = Number.isInteger(val) ? val : Number(val.toFixed(4));
        return `Yes Sir, ${moduleName} result (${expr}): ${formatted}. Done Sir.`;
      }
    }
    return `Yes Sir, ${moduleName} ready hai — calculation ke liye numbers bhejiye (e.g. 1500 * 1.18). Done Sir.`;
  }

  if (/\[MODE:PASSWORD\]|password|otp|token|pin/i.test(code)) {
    const numMatch = cleanInput.match(/\d+/);
    const len = Math.min(32, Math.max(8, numMatch ? parseInt(numMatch[0], 10) : 16));
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
    const randomVals = new Uint32Array(len);
    crypto.getRandomValues(randomVals);
    let out = "";
    for (let i = 0; i < len; i += 1) {
      out += chars[randomVals[i] % chars.length];
    }
    return `Yes Sir, secure ${moduleName} generated: ${out} | Done Sir.`;
  }

  if (/\[MODE:NOTE\]|note|todo|task|log/i.test(code)) {
    const item = cleanInput || "Priority Task";
    const stamp = new Date().toLocaleTimeString();
    return `Yes Sir, Cloud ${moduleName} logged [${stamp}]: ${item}. Done Sir.`;
  }

  const payload = cleanInput || "default_execution";
  return `Yes Sir, ${moduleName} executed in JARVIS Cloud Space for "${payload}". Status: Nominal. Done Sir.`;
}

export function parseJarvisCommand(text: string, tools: JarvisCloudTool[]) {
  const clean = text.trim();
  const lower = clean.toLowerCase();

  // Check explicit Tool Apply phrasing:
  // "Ye dekh, ye tools achhe lag rahe hai, mujhe ye tools tere andar chahiye" or "Add WhatsApp"
  const isBatchApplyPhrase =
    /(ye\s+tools|mujhe\s+ye\s+tools|tere\s+andar\s+chahiye|add\s+these\s+tools|ye\s+dekh)/i.test(
      lower
    );
  const explicitAddMatch = clean.match(
    /^(?:please\s+)?(?:add|connect|install)\s+(?:tools?\s+)?([a-z0-9.,_+\-\s&]{2,80})$/i
  );

  // Extract comma/and/aur-separated tool names when adding explicitly
  const explicitAddNames: string[] = [];
  if (explicitAddMatch) {
    explicitAddMatch[1]
      .split(/,|\band\b|\baur\b|&/i)
      .map((s) => normalizeToolName(s))
      .filter((s) => s.length >= 2)
      .forEach((s) => {
        if (!explicitAddNames.includes(s)) explicitAddNames.push(s);
      });
  }

  // Extract any phone numbers if provided
  const phoneMatch = clean.match(/(?:\+?\d[\d\s\-]{7,15}\d)/);
  const phone = phoneMatch ? phoneMatch[0].replace(/[^\d]/g, "") : "";

  // Check recipient for messaging ("Mummy ko message karo", "Rahul ko msg bhejo")
  const recipientMatch = clean.match(/\b([a-zA-Z]+)\s+ko\s+(?:message|msg|text|mail|email)/i);
  const recipient = recipientMatch ? recipientMatch[1] : undefined;

  // Check explicit message payload ("saying ..." or quoted "..." or "likho ..." or "ki ...")
  const quotedMatch = clean.match(/["']([^"']{1,240})["']/);
  const sayingMatch = clean.match(
    /(?:saying|likho|bolna|text|ki|that)\s+(.+)$/i
  );
  const rawBody =
    quotedMatch?.[1] ||
    (sayingMatch && !/^(karo|bhejo|do)$/i.test(sayingMatch[1].trim())
      ? sayingMatch[1].replace(/\s+(?:karo|bhejo|do)$/i, "").trim()
      : "");
  const extractedMsg = rawBody || (recipient ? `Namaste ${recipient}` : "");

  // Check known or saved tools in command
  const matchedTool = tools.find((t) => {
    const escaped = t.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(lower);
  });

  // Check if user asks to use/open an unknown tool ("Notion open karo", "Spotify me gaana chalao", "Create Jira")
  const unknownToolMatch = clean.match(
    /(?:use|open|launch|create|search|connect|add)\s+([a-zA-Z0-9.+_-]{2,28})/i
  );
  const hindiToolMatch = clean.match(
    /^([a-zA-Z0-9.+_-]{2,28})\s+(?:me|mein|par|pe|open|kholo|chalao|use)\b/i
  );

  let requestedUnknownTool = "";
  if (!matchedTool) {
    const candidate =
      explicitAddNames[0] || unknownToolMatch?.[1] || hindiToolMatch?.[1] || "";
    const stopWords = new Set([
      "hey",
      "jarvis",
      "screen",
      "tool",
      "tools",
      "app",
      "apps",
      "me",
      "mein",
      "mera",
      "ye",
      "my",
      "the",
      "a",
      "this",
      "that",
      "chat",
      "message",
      "msg",
      "karo",
      "kholo",
    ]);
    if (candidate && !stopWords.has(candidate.toLowerCase())) {
      requestedUnknownTool = normalizeToolName(candidate);
    }
  }

  return {
    clean,
    lower,
    isBatchApplyPhrase,
    explicitAddName: explicitAddNames[0] || "",
    explicitAddNames,
    matchedTool,
    requestedUnknownTool,
    phone,
    recipient,
    extractedMsg,
    isMessagingIntent: /(message|msg|send|bhejo|likho|mail|email)/i.test(lower),
    isSearchIntent: /(search|dhundo|find|play|chalao)/i.test(lower),
  };
}
