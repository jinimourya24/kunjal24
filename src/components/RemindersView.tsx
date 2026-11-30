import React, { useState } from "react";
import {
  Bell,
  Cake,
  CalendarCheck,
  Check,
  Edit3,
  FileText,
  Plus,
  Trash2,
} from "lucide-react";
import { DailyTask, IraNote, IraReminder } from "../types/ira";

interface RemindersViewProps {
  reminders: IraReminder[];
  plannerTasks: DailyTask[];
  notes: IraNote[];
  notificationPermission: NotificationPermission | "unsupported";
  onRequestNotificationPermission: () => void;
  onSaveReminder: (reminder: IraReminder) => void;
  onDeleteReminder: (id: string) => void;
  onSavePlannerTask: (task: DailyTask) => void;
  onDeletePlannerTask: (id: string) => void;
  onSaveNote: (note: IraNote) => void;
  onDeleteNote: (id: string) => void;
}

type AutomationTab = "reminders" | "planner" | "notes";

export const RemindersView: React.FC<RemindersViewProps> = ({
  reminders,
  plannerTasks,
  notes,
  notificationPermission,
  onRequestNotificationPermission,
  onSaveReminder,
  onDeleteReminder,
  onSavePlannerTask,
  onDeletePlannerTask,
  onSaveNote,
  onDeleteNote,
}) => {
  const [tab, setTab] = useState<AutomationTab>("reminders");

  // Reminder state
  const [remTitle, setRemTitle] = useState("");
  const [remDatetime, setRemDatetime] = useState("");
  const [remType, setRemType] = useState<"general" | "birthday">("general");

  // Planner state (local calendar date)
  const nowDate = new Date();
  const todayKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(nowDate.getDate()).padStart(2, "0")}`;
  const [plannerDate, setPlannerDate] = useState(todayKey);
  const [taskTime, setTaskTime] = useState("09:00");
  const [taskTitle, setTaskTitle] = useState("");

  // Notes state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDatetime) return;
    onSaveReminder({
      id: `rem_${Date.now()}`,
      title: remTitle.trim(),
      datetime: remDatetime,
      type: remType,
      completed: false,
      notified: false,
      createdAt: Date.now(),
    });
    setRemTitle("");
    setRemDatetime("");
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onSavePlannerTask({
      id: `task_${Date.now()}`,
      dateKey: plannerDate,
      timeSlot: taskTime,
      title: taskTitle.trim(),
      done: false,
    });
    setTaskTitle("");
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    onSaveNote({
      id: editingNoteId || `note_${Date.now()}`,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      updatedAt: Date.now(),
    });
    setEditingNoteId(null);
    setNoteTitle("");
    setNoteContent("");
  };

  const dayTasks = plannerTasks.filter((t) => t.dateKey === plannerDate);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Reminders &amp; Daily Automation
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Schedule real browser notifications, track birthdays, plan your day, and keep notes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Alerts:{" "}
            <strong className="text-slate-800 dark:text-slate-200 capitalize">
              {notificationPermission}
            </strong>
          </span>
          {notificationPermission !== "granted" &&
            notificationPermission !== "unsupported" && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-700 hover:bg-cyan-500/20 dark:text-cyan-300 cursor-pointer whitespace-nowrap"
              >
                Enable Browser Alerts
              </button>
            )}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit dark:bg-white/5">
        <button
          type="button"
          onClick={() => setTab("reminders")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "reminders"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Reminders &amp; Birthdays ({reminders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("planner")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "planner"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <CalendarCheck className="h-3.5 w-3.5" />
          Daily Planner
        </button>
        <button
          type="button"
          onClick={() => setTab("notes")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === "notes"
              ? "bg-white text-slate-900 shadow-xs dark:bg-cyan-500 dark:text-slate-950"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Notes ({notes.length})
        </button>
      </div>

      {/* Reminders & Birthdays */}
      {tab === "reminders" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddReminder}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              New Reminder
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Type
              </label>
              <select
                value={remType}
                onChange={(e) => setRemType(e.target.value as "general" | "birthday")}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950 dark:text-white"
              >
                <option value="general">General Reminder</option>
                <option value="birthday">Birthday Reminder</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder={
                  remType === "birthday" ? "e.g. Rohan's Birthday" : "e.g. Take evening walk"
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Date &amp; Time
              </label>
              <input
                type="datetime-local"
                value={remDatetime}
                onChange={(e) => setRemDatetime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white tabular-nums"
                required
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Schedule Reminder
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {reminders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No reminders scheduled yet.
              </div>
            ) : (
              reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveReminder({ ...rem, completed: !rem.completed })
                      }
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        rem.completed
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-300 dark:border-white/20"
                      }`}
                      aria-label="Toggle completed"
                    >
                      {rem.completed && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {rem.type === "birthday" && (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 font-medium">
                            <Cake className="h-3.5 w-3.5" />
                            Birthday
                          </span>
                        )}
                        {rem.type === "birthday" && <span aria-hidden="true">·</span>}
                        <span>{new Date(rem.datetime).toLocaleString()}</span>
                        {rem.notified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400">
                              Notified
                            </span>
                          </>
                        )}
                      </div>
                      <p
                        className={`mt-1 text-sm font-medium ${
                          rem.completed
                            ? "line-through text-slate-400"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {rem.title}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteReminder(rem.id)}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Daily Planner */}
      {tab === "planner" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleAddTask}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Add Planner Block
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={plannerDate}
                onChange={(e) => setPlannerDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Time Slot
              </label>
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Activity
              </label>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g. Deep work session"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add to Schedule
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {dayTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No time blocks planned for {plannerDate}.
              </div>
            ) : (
              dayTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onSavePlannerTask({ ...task, done: !task.done })}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        task.done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-slate-300 dark:border-white/20"
                      }`}
                    >
                      {task.done && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <span className="font-mono text-xs text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {task.timeSlot}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        task.done
                          ? "line-through text-slate-400"
                          : "text-slate-900 dark:text-white"
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePlannerTask(task.id)}
                    className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    aria-label="Delete task"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Notes */}
      {tab === "notes" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleSaveNote}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 space-y-4 h-fit"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {editingNoteId ? "Edit Note" : "Create Note"}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Content
              </label>
              <textarea
                rows={5}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write anything to keep handy..."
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
                {editingNoteId ? "Update Note" : "Save Note"}
              </button>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(null);
                    setNoteTitle("");
                    setNoteContent("");
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-600 dark:border-white/10 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
            {notes.length === 0 ? (
              <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                No notes yet.
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-semibold text-slate-900 dark:text-white">
                        {note.title}
                      </h3>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(note.id);
                            setNoteTitle(note.title);
                            setNoteContent(note.content);
                          }}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
                          aria-label="Edit note"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          aria-label="Delete note"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                      {note.content}
                    </p>
                  </div>
                  <p className="mt-3 text-xs text-slate-400 tabular-nums">
                    {new Date(note.updatedAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
