export type AppView =
  | "chat"
  | "jarvis"
  | "memory"
  | "dreams"
  | "reminders"
  | "avatar"
  | "features"
  | "settings";

export type IraLanguage =
  | "auto"
  | "hinglish"
  | "hindi"
  | "english"
  | "urdu"
  | "gujarati";

export type EngineMode = "auto" | "cloud" | "local";
export type ChatMode = "normal" | "accurate";

export type AvatarEmotion =
  | "neutral"
  | "happy"
  | "sad"
  | "excited"
  | "thinking";

export type AvatarAction = "idle" | "wave" | "dance";

export type RoomEnvironmentType = "bedroom" | "space" | "beach" | "cyber";

export type ThemeMode = "dark" | "midnight" | "light";

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
  dateKey: string;
  mode: ChatMode;
  emotion?: AvatarEmotion;
  engineUsed?: "cloud" | "local";
  sources?: GroundingSource[];
  language?: string;
}

export interface IraFact {
  id: string;
  category: "name" | "birthday" | "likes" | "dislikes" | "other";
  key: string;
  value: string;
  updatedAt: number;
}

export interface IraDream {
  id: string;
  title: string;
  story: string;
  dateKey: string;
  createdAt: number;
  language: string;
  isFictional: true;
}

export interface IraObject {
  id: string;
  name: string;
  details: string;
  updatedAt: number;
}

export interface IraReminder {
  id: string;
  title: string;
  datetime: string; // ISO local datetime string
  type: "general" | "birthday";
  completed: boolean;
  notified: boolean;
  createdAt: number;
}

export interface DailyTask {
  id: string;
  dateKey: string;
  timeSlot: string;
  title: string;
  done: boolean;
}

export interface IraNote {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface AvatarConfig {
  outfitColor: string;
  hairColor: string;
  scale: number;
  positionX: number;
  positionY: number;
  visible: boolean;
  room: RoomEnvironmentType;
  vrmFileName: string | null;
}

export type FeatureModuleId =
  | "creative_writing"
  | "story_generator"
  | "brainstorming"
  | "character_creator"
  | "image_understanding"
  | "web_research";

export type CloudVoiceName = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export interface IraSettings {
  apiKey: string;
  language: IraLanguage;
  engineMode: EngineMode;
  chatMode: ChatMode;
  memoryEnabled: boolean;
  autoSpeak: boolean;
  voiceSpeed: number;
  voicePitch: number;
  selectedVoiceURI: string;
  cloudVoiceName: CloudVoiceName;
  theme: ThemeMode;
  enabledFeatures: Record<FeatureModuleId, boolean>;
}
