import React from "react";
import { Moon, Trash2 } from "lucide-react";
import { IraDream } from "../types/ira";

interface DreamsViewProps {
  dreams: IraDream[];
  isGenerating: boolean;
  onTriggerDreamNow: () => void;
  onDeleteDream: (id: string) => void;
}

export const DreamsView: React.FC<DreamsViewProps> = ({
  dreams,
  isGenerating,
  onTriggerDreamNow,
  onDeleteDream,
}) => {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Ira&apos;s Dream Journal
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Say &ldquo;Ira So Jao&rdquo; in chat anytime, or trigger a sleep cycle here to weave a Fictional Dream.
          </p>
        </div>
        <button
          type="button"
          onClick={onTriggerDreamNow}
          disabled={isGenerating}
          className="flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Moon className="h-4 w-4" />
          {isGenerating ? "Dreaming..." : "Say 'Ira So Jao'"}
        </button>
      </div>

      {dreams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-white/15">
          <Moon className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
            No dreams recorded yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tell Ira &ldquo;Ira So Jao&rdquo; to generate and archive a fictional bedtime story.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {dreams.map((dream) => (
            <article
              key={dream.id}
              className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-semibold text-amber-600 dark:text-amber-300">
                      Fictional Dream
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(dream.createdAt).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{dream.language}</span>
                  </div>
                  <h2 className="mt-1.5 font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {dream.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteDream(dream.id)}
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                  aria-label="Delete dream"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                {dream.story}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
