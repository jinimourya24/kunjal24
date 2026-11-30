import {
  AvatarConfig,
  ChatMessage,
  DailyTask,
  IraDream,
  IraFact,
  IraNote,
  IraObject,
  IraReminder,
  IraSettings,
} from "../types/ira";

const DB_NAME = "ira_ai_database";
const DB_VERSION = 1;

export const STORES = {
  MEMORY: "ira_memory",
  FACTS: "ira_facts",
  DREAMS: "ira_dreams",
  OBJECTS: "ira_object",
  REMINDERS: "ira_reminders",
  PLANNER: "ira_planner",
  NOTES: "ira_notes",
  VRM: "ira_vrm",
} as const;

const SETTINGS_KEY = "ira_settings_v3";
const PREV_SETTINGS_KEY = "ira_settings_v2";
const LEGACY_SETTINGS_KEY = "ira_settings_v1";
const AVATAR_CONFIG_KEY = "ira_avatar_config_v1";

export const DEFAULT_SETTINGS: IraSettings = {
  apiKey: "",
  language: "hinglish",
  engineMode: "auto",
  chatMode: "normal",
  memoryEnabled: true,
  autoSpeak: true,
  voiceSpeed: 1.0,
  voicePitch: 1.05,
  selectedVoiceURI: "",
  cloudVoiceName: "Kore",
  theme: "dark",
  enabledFeatures: {
    creative_writing: true,
    story_generator: true,
    brainstorming: true,
    character_creator: true,
    image_understanding: true,
    web_research: true,
  },
};

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  outfitColor: "#0EA5E9",
  hairColor: "#1E293B",
  scale: 1.0,
  positionX: 0,
  positionY: 0,
  visible: true,
  room: "cyber",
  vrmFileName: null,
};

export function loadSettings(): IraSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        enabledFeatures: {
          ...DEFAULT_SETTINGS.enabledFeatures,
          ...(parsed.enabledFeatures || {}),
        },
      };
    }
    const prevRaw =
      localStorage.getItem(PREV_SETTINGS_KEY) ||
      localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (prevRaw) {
      const prev = JSON.parse(prevRaw);
      const migrated: IraSettings = {
        ...DEFAULT_SETTINGS,
        ...prev,
        autoSpeak: true,
        enabledFeatures: {
          ...DEFAULT_SETTINGS.enabledFeatures,
          ...(prev.enabledFeatures || {}),
        },
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: IraSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadAvatarConfig(): AvatarConfig {
  try {
    const raw = localStorage.getItem(AVATAR_CONFIG_KEY);
    if (!raw) return DEFAULT_AVATAR_CONFIG;
    return { ...DEFAULT_AVATAR_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AVATAR_CONFIG;
  }
}

export function saveAvatarConfig(config: AvatarConfig): void {
  localStorage.setItem(AVATAR_CONFIG_KEY, JSON.stringify(config));
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      Object.values(STORES).forEach((storeName) => {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: "id" });
        }
      });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function putItem<T extends { id: string }>(
  storeName: string,
  item: T
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteItem(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// Chat Memory (ira_memory)
export async function getAllChatMemory(): Promise<ChatMessage[]> {
  const list = await getAll<ChatMessage>(STORES.MEMORY);
  return list.sort((a, b) => a.timestamp - b.timestamp);
}

export async function saveChatMessage(msg: ChatMessage): Promise<void> {
  await putItem(STORES.MEMORY, msg);
}

export async function deleteChatMessage(id: string): Promise<void> {
  await deleteItem(STORES.MEMORY, id);
}

export async function clearChatMemory(): Promise<void> {
  await clearStore(STORES.MEMORY);
}

// Facts (ira_facts)
export async function getAllFacts(): Promise<IraFact[]> {
  const list = await getAll<IraFact>(STORES.FACTS);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveFact(fact: IraFact): Promise<void> {
  await putItem(STORES.FACTS, fact);
}

export async function deleteFact(id: string): Promise<void> {
  await deleteItem(STORES.FACTS, id);
}

// Dreams (ira_dreams)
export async function getAllDreams(): Promise<IraDream[]> {
  const list = await getAll<IraDream>(STORES.DREAMS);
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveDream(dream: IraDream): Promise<void> {
  await putItem(STORES.DREAMS, dream);
}

export async function deleteDream(id: string): Promise<void> {
  await deleteItem(STORES.DREAMS, id);
}

// Objects (ira_object)
export async function getAllObjects(): Promise<IraObject[]> {
  const list = await getAll<IraObject>(STORES.OBJECTS);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveObject(obj: IraObject): Promise<void> {
  await putItem(STORES.OBJECTS, obj);
}

export async function deleteObject(id: string): Promise<void> {
  await deleteItem(STORES.OBJECTS, id);
}

// Reminders
export async function getAllReminders(): Promise<IraReminder[]> {
  const list = await getAll<IraReminder>(STORES.REMINDERS);
  return list.sort((a, b) => a.datetime.localeCompare(b.datetime));
}

export async function saveReminder(reminder: IraReminder): Promise<void> {
  await putItem(STORES.REMINDERS, reminder);
}

export async function deleteReminder(id: string): Promise<void> {
  await deleteItem(STORES.REMINDERS, id);
}

// Daily Planner
export async function getAllPlannerTasks(): Promise<DailyTask[]> {
  const list = await getAll<DailyTask>(STORES.PLANNER);
  return list.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
}

export async function savePlannerTask(task: DailyTask): Promise<void> {
  await putItem(STORES.PLANNER, task);
}

export async function deletePlannerTask(id: string): Promise<void> {
  await deleteItem(STORES.PLANNER, id);
}

// Notes
export async function getAllNotes(): Promise<IraNote[]> {
  const list = await getAll<IraNote>(STORES.NOTES);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveNote(note: IraNote): Promise<void> {
  await putItem(STORES.NOTES, note);
}

export async function deleteNote(id: string): Promise<void> {
  await deleteItem(STORES.NOTES, id);
}

// VRM Binary Persistence
interface StoredVRM {
  id: string;
  fileName: string;
  buffer: ArrayBuffer;
  updatedAt: number;
}

export async function saveVRMFile(fileName: string, buffer: ArrayBuffer): Promise<void> {
  await putItem<StoredVRM>(STORES.VRM, {
    id: "active_vrm",
    fileName,
    buffer,
    updatedAt: Date.now(),
  });
}

export async function loadVRMFile(): Promise<StoredVRM | null> {
  const items = await getAll<StoredVRM>(STORES.VRM);
  return items.find((i) => i.id === "active_vrm") || null;
}

export async function clearVRMFile(): Promise<void> {
  await clearStore(STORES.VRM);
}

export async function exportAllMemoryAsJson(): Promise<string> {
  const [
    ira_memory,
    ira_facts,
    ira_dreams,
    ira_object,
    ira_reminders,
    ira_planner,
    ira_notes,
  ] = await Promise.all([
    getAllChatMemory(),
    getAllFacts(),
    getAllDreams(),
    getAllObjects(),
    getAllReminders(),
    getAllPlannerTasks(),
    getAllNotes(),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Ira AI",
    ira_memory,
    ira_facts,
    ira_dreams,
    ira_object,
    ira_reminders,
    ira_planner,
    ira_notes,
  };
  return JSON.stringify(payload, null, 2);
}

export async function deleteAllMemoryStores(): Promise<void> {
  await Promise.all([
    clearStore(STORES.MEMORY),
    clearStore(STORES.FACTS),
    clearStore(STORES.DREAMS),
    clearStore(STORES.OBJECTS),
  ]);
}
