export type SwipeDirection = "up" | "down" | "left" | "right";

export interface TouchCursorState {
  x: number;
  y: number;
  visible: boolean;
  label: string;
  pulsing: boolean;
  activeApp: string | null;
  typedBuffer: string;
  lastGesture: string;
}

export interface TouchStepLog {
  id: string;
  stepNumber: number;
  message: string;
  x?: number;
  y?: number;
  timestamp: number;
}

export interface OpenAppPayload {
  recipient?: string;
  text?: string;
  phone?: string;
  query?: string;
  customUrl?: string;
}

export interface TouchSequenceResult {
  appName: string;
  launchUrl: string;
  steps: TouchStepLog[];
  openedWindow: boolean;
}

const delay = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

export function buildAppLaunchUrl(appName: string, payload: OpenAppPayload = {}): string {
  const key = appName.trim().toLowerCase();
  const text = payload.text?.trim() || "";
  const phoneDigits = (payload.phone || "").replace(/[^\d]/g, "");

  if (key.includes("whatsapp")) {
    if (phoneDigits) {
      return `https://wa.me/${phoneDigits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
    }
    return `https://wa.me/${text ? `?text=${encodeURIComponent(text)}` : ""}`;
  }

  if (key.includes("instagram")) {
    return "https://instagram.com/";
  }

  if (key.includes("youtube")) {
    if (payload.query?.trim()) {
      return `https://www.youtube.com/results?search_query=${encodeURIComponent(payload.query.trim())}`;
    }
    return "https://youtube.com/";
  }

  if (key.includes("gmail") || key.includes("mail")) {
    if (text || payload.recipient) {
      const params = new URLSearchParams({ view: "cm", fs: "1" });
      if (payload.recipient && payload.recipient.includes("@")) {
        params.set("to", payload.recipient);
      }
      if (text) {
        params.set("body", text);
      }
      return `https://mail.google.com/mail/?${params.toString()}`;
    }
    return "https://mail.google.com/";
  }

  if (payload.customUrl && /^https?:\/\//i.test(payload.customUrl)) {
    return payload.customUrl;
  }

  const knownWebUrls: Record<string, string> = {
    telegram: "https://web.telegram.org/",
    spotify: "https://open.spotify.com/",
    twitter: "https://x.com/",
    x: "https://x.com/",
    linkedin: "https://www.linkedin.com/",
    maps: "https://maps.google.com/",
    "google maps": "https://maps.google.com/",
    calendar: "https://calendar.google.com/",
    drive: "https://drive.google.com/",
    github: "https://github.com/",
    netflix: "https://www.netflix.com/",
  };

  if (knownWebUrls[key]) {
    return knownWebUrls[key];
  }

  return `https://www.google.com/search?q=${encodeURIComponent(appName)}`;
}

export class TouchController {
  private state: TouchCursorState = {
    x: 160,
    y: 260,
    visible: false,
    label: "Standby",
    pulsing: false,
    activeApp: null,
    typedBuffer: "",
    lastGesture: "Idle",
  };

  private onStateChange?: (next: TouchCursorState) => void;
  private onStepEmit?: (step: TouchStepLog) => void;
  private stepCounter = 0;

  constructor(callbacks?: {
    onStateChange?: (next: TouchCursorState) => void;
    onStepEmit?: (step: TouchStepLog) => void;
  }) {
    this.onStateChange = callbacks?.onStateChange;
    this.onStepEmit = callbacks?.onStepEmit;
  }

  private emitState(patch: Partial<TouchCursorState>) {
    this.state = { ...this.state, ...patch };
    this.onStateChange?.(this.state);
  }

  private emitStep(message: string, x?: number, y?: number): TouchStepLog {
    this.stepCounter += 1;
    const step: TouchStepLog = {
      id: `touch_${Date.now()}_${this.stepCounter}`,
      stepNumber: this.stepCounter,
      message,
      x,
      y,
      timestamp: Date.now(),
    };
    this.onStepEmit?.(step);
    return step;
  }

  resetSteps() {
    this.stepCounter = 0;
  }

  async tap(x: number, y: number, label = "Tap"): Promise<TouchStepLog> {
    this.emitState({
      x,
      y,
      visible: true,
      pulsing: true,
      label,
      lastGesture: `tap(${x}, ${y})`,
    });
    const step = this.emitStep(label, x, y);
    await delay(420);
    this.emitState({ pulsing: false });
    return step;
  }

  async swipe(direction: SwipeDirection = "up"): Promise<TouchStepLog> {
    const startY = direction === "up" ? 420 : direction === "down" ? 140 : 280;
    const endY = direction === "up" ? 150 : direction === "down" ? 420 : 280;
    const startX = direction === "left" ? 260 : direction === "right" ? 70 : 165;
    const endX = direction === "left" ? 70 : direction === "right" ? 260 : 165;

    this.emitState({
      x: startX,
      y: startY,
      visible: true,
      pulsing: true,
      label: `Swiping ${direction}`,
      lastGesture: `swipe(${direction})`,
    });
    await delay(180);
    this.emitState({
      x: endX,
      y: endY,
      pulsing: false,
    });
    const step = this.emitStep(`Swiped ${direction} via Touch Control`, endX, endY);
    await delay(260);
    return step;
  }

  async openApp(
    appName: string,
    payload: OpenAppPayload = {}
  ): Promise<{ step: TouchStepLog; launchUrl: string; openedWindow: boolean }> {
    const launchUrl = buildAppLaunchUrl(appName, payload);
    this.emitState({
      x: 165,
      y: 220,
      visible: true,
      pulsing: true,
      activeApp: appName,
      typedBuffer: "",
      label: `Opening ${appName}`,
      lastGesture: `openApp("${appName}")`,
    });
    const step = this.emitStep(
      `Step ${this.stepCounter + 1}: Opening ${appName} via Touch Control...`,
      165,
      220
    );
    await delay(420);
    this.emitState({ pulsing: false });
    return { step, launchUrl, openedWindow: false };
  }

  async typeText(text: string): Promise<TouchStepLog> {
    this.emitState({
      x: 155,
      y: 470,
      visible: true,
      pulsing: true,
      typedBuffer: text,
      label: "Typing message",
      lastGesture: `typeText("${text.slice(0, 28)}")`,
    });
    const step = this.emitStep(
      `Step ${this.stepCounter + 1}: Typing message...`,
      155,
      470
    );
    await delay(460);
    this.emitState({ pulsing: false });
    return step;
  }

  async pressSend(launchUrl?: string): Promise<{ step: TouchStepLog; openedWindow: boolean }> {
    this.emitState({
      x: 295,
      y: 470,
      visible: true,
      pulsing: true,
      label: "Pressing Send",
      lastGesture: "pressSend()",
    });
    const step = this.emitStep(
      `Step ${this.stepCounter + 1}: Pressing Send...`,
      295,
      470
    );

    let openedWindow = false;
    if (launchUrl) {
      try {
        const win = window.open(launchUrl, "_blank", "noopener,noreferrer");
        openedWindow = Boolean(win);
      } catch {
        openedWindow = false;
      }
    }

    await delay(420);
    this.emitState({ pulsing: false, label: "Done Sir" });
    return { step, openedWindow };
  }

  async executeMessagingSequence(
    appName: string,
    payload: OpenAppPayload
  ): Promise<TouchSequenceResult> {
    this.resetSteps();
    const collected: TouchStepLog[] = [];

    const openRes = await this.openApp(appName, payload);
    collected.push(openRes.step);

    const recipientLabel = payload.recipient ? ` (${payload.recipient})` : "";
    const chatTap = await this.tap(
      175,
      165,
      `Step 2: Tapping on ${appName.toLowerCase().includes("gmail") ? "Compose" : "Chat"}${recipientLabel}...`
    );
    collected.push(chatTap);

    const messageText = payload.text || "Hello";
    const typed = await this.typeText(messageText);
    collected.push(typed);

    const sent = await this.pressSend(openRes.launchUrl);
    collected.push(sent.step);

    return {
      appName,
      launchUrl: openRes.launchUrl,
      steps: collected,
      openedWindow: sent.openedWindow,
    };
  }

  async executeSimpleOpenSequence(
    appName: string,
    payload: OpenAppPayload = {}
  ): Promise<TouchSequenceResult> {
    this.resetSteps();
    const collected: TouchStepLog[] = [];

    const openRes = await this.openApp(appName, payload);
    collected.push(openRes.step);

    if (payload.query) {
      const searchTap = await this.tap(165, 110, "Step 2: Tapping Search bar...");
      collected.push(searchTap);
      const typed = await this.typeText(payload.query);
      collected.push(typed);
    } else {
      const focusTap = await this.tap(165, 220, `Step 2: Activating ${appName} interface...`);
      collected.push(focusTap);
    }

    let openedWindow = false;
    try {
      const win = window.open(openRes.launchUrl, "_blank", "noopener,noreferrer");
      openedWindow = Boolean(win);
    } catch {
      openedWindow = false;
    }

    this.emitState({ label: "Done Sir" });
    return {
      appName,
      launchUrl: openRes.launchUrl,
      steps: collected,
      openedWindow,
    };
  }
}
