import React, { useMemo, useState } from "react";
import {
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
  UserCheck,
  MessageSquare,
} from "lucide-react";
import { ChatMessage, IraFact, IraObject } from "../types/ira";

interface MemoryViewProps {
  messages: ChatMessage[];
  facts: IraFact[];
  objects: IraObject[];
  memoryEnabled: boolean;
  onToggleMemory: (enabled: boolean) => void;
  onSaveFact: (fact: IraFact) => void;
  onDeleteFact: (id: string) => void;
  onSaveObject: (obj: IraObject) => void;
  onDeleteObject: (id: string) => void;
  onDeleteMessage: (id: string) => void;
  onExportJson: () => void;
  onRequestDeleteAll: () => void;
}

type MemoryTab = "chats" | "facts" | "objects";

export const MemoryView: React.FC<MemoryViewProps> = ({
  messages,
  facts,
  objects,
  memoryEnabled,
  onToggleMemory,
  onSaveFact,
  onDeleteFact,
  onSaveObject,
  onDeleteObject,
  onDeleteMessage,
  onExportJson,
  onRequestDeleteAll,
}) => {
  const [tab, setTab] = useState<MemoryTab>("facts");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  // Fact form
  const [editingFactId, setEditingFactId] = useState<string | null>(null);
  const [factCategory, setFactCategory] = useState<IraFact["category"]>("name");
  const [factKey, setFactKey] = useState("");
  const [factValue, setFactValue] = useState("");

  // Object form
  const [editingObjectId, setEditingObjectId] = useState<string | null>(null);
  const [objName, setObjName] = useState("");
  const [objDetails, setObjDetails] = useState("");

  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      const matchesQuery =
        !searchQuery.trim() ||
        m.content.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesDate = !dateFilter || m.dateKey === dateFilter;
      return matchesQuery && matchesDate;
    });
  }, [messages, searchQuery, dateFilter]);

  const handleFactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!factKey.trim() || !factValue.trim()) return;
    onSaveFact({
      id: editingFactId || `fact_${Date.now()}`,
      category: factCategory,
      key: factKey.trim(),
      value: factValue.trim(),
      updatedAt: Date.now(),
    });
    setEditingFactId(null);
    setFactKey("");
    setFactValue("");
  };

  const handleObjectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!objName.trim() || !objDetails.trim()) return;
    onSaveObject({
      id: editingObjectId || `obj_${Date.now()}`,
      name: objName.trim(),
      details: objDetails.trim(),
      updatedAt: Date.now(),
    });
    setEditingObjectId(null);
    setObjName("");
    setObjDetails("");
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Memory Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Persistent local storage for conversations, personal facts, and important objects.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleMemory(!memoryEnabled)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              memoryEnabled
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
            }`}
          >
            Memory: {memoryEnabled ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={onRequestDeleteAll}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete All
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit dark:bg-white/5">
        <button
          type="button"
          onClick={() => setTab("facts")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "facts"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Facts ({facts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("objects")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "objects"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          Important Objects ({objects.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("chats")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "chats"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Chat History ({messages.length})
        </button>
      </div>

      {/* Facts Tab */}
      {tab === "facts" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleFactSubmit}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingFactId ? "Edit Saved Fact" : "Add Personal Fact"}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                value={factCategory}
                onChange={(e) => setFactCategory(e.target.value as IraFact["category"])}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white"
              >
                <option value="name">Name</option>
                <option value="birthday">Birthday</option>
                <option value="likes">Likes</option>
                <option value="dislikes">Dislikes</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Label / Key
              </label>
              <input
                type="text"
                value={factKey}
                onChange={(e) => setFactKey(e.target.value)}
                placeholder="e.g. Favorite Coffee, Birthday"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Value
              </label>
              <input
                type="text"
                value={factValue}
                onChange={(e) => setFactValue(e.target.value)}
                placeholder="e.g. Iced Filter Coffee, 14 March"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingFactId ? "Update Fact" : "Save Fact"}
              </button>
              {editingFactId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingFactId(null);
                    setFactKey("");
                    setFactValue("");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {facts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No personal facts saved yet. Share your name, birthday, likes, or dislikes in chat or add them here.
              </div>
            ) : (
              facts.map((fact) => (
                <div
                  key={fact.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="capitalize">{fact.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(fact.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-slate-900 dark:text-white">
                      {fact.key}: <span className="font-normal text-slate-700 dark:text-slate-200">{fact.value}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFactId(fact.id);
                        setFactCategory(fact.category);
                        setFactKey(fact.key);
                        setFactValue(fact.value);
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                      aria-label="Edit fact"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFact(fact.id)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete fact"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Objects Tab */}
      {tab === "objects" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleObjectSubmit}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingObjectId ? "Edit Object Info" : "Save Important Object"}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Object Name
              </label>
              <input
                type="text"
                value={objName}
                onChange={(e) => setObjName(e.target.value)}
                placeholder="e.g. Passport, Spare Car Keys"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Location / Details
              </label>
              <textarea
                rows={3}
                value={objDetails}
                onChange={(e) => setObjDetails(e.target.value)}
                placeholder="e.g. Top shelf of wooden cupboard inside blue folder"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {editingObjectId ? "Update Object" : "Save Object"}
              </button>
              {editingObjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingObjectId(null);
                    setObjName("");
                    setObjDetails("");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {objects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No important objects saved yet. Tell Ira where you keep keys, documents, or valuables!
              </div>
            ) : (
              objects.map((obj) => (
                <div
                  key={obj.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{obj.name}</p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {obj.details}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                      Updated {new Date(obj.updatedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingObjectId(obj.id);
                        setObjName(obj.name);
                        setObjDetails(obj.details);
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
                      aria-label="Edit object"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteObject(obj.id)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Delete object"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Chat History Tab */}
      {tab === "chats" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search past conversations..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
              />
            </div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white tabular-nums"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter("")}
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 dark:border-white/10 dark:text-slate-300 cursor-pointer"
              >
                Clear Date
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {filteredMessages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No matching chat messages found.
              </div>
            ) : (
              [...filteredMessages].reverse().map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {msg.role === "user" ? "You" : "Ira"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(msg.timestamp).toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{msg.mode} mode</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                      {msg.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteMessage(msg.id)}
                    className="shrink-0 rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Delete message"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
