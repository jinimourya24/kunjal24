import React, { useState } from "react";
import {
  BookOpen,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Lightbulb,
  PenTool,
  Send,
  Upload,
  UserPlus,
} from "lucide-react";
import { FeatureModuleId, GroundingSource, IraSettings } from "../types/ira";

interface FeatureCenterViewProps {
  settings: IraSettings;
  onToggleFeature: (id: FeatureModuleId, enabled: boolean) => void;
}

interface ModuleDefinition {
  id: FeatureModuleId;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  placeholder: string;
  optionLabel?: string;
  options?: string[];
}

const MODULES: ModuleDefinition[] = [
  {
    id: "creative_writing",
    title: "Creative Writing",
    description: "Draft poems, essays, speeches, or heartfelt letters in your preferred language.",
    icon: PenTool,
    placeholder: "Write a short reflective piece about late-night monsoon rain in Mumbai...",
    optionLabel: "Format",
    options: ["Short Essay", "Poem", "Dialogue", "Heartfelt Letter"],
  },
  {
    id: "story_generator",
    title: "Story Generator",
    description: "Build rich fictional narratives across genres with vivid pacing.",
    icon: BookOpen,
    placeholder: "A quiet radio operator receives a signal from an orbital lighthouse...",
    optionLabel: "Genre",
    options: ["Sci-Fi", "Mystery", "Slice of Life", "Fantasy", "Thriller"],
  },
  {
    id: "brainstorming",
    title: "Brainstorming",
    description: "Generate structured ideas, trade-offs, and actionable next steps.",
    icon: Lightbulb,
    placeholder: "Give me 6 weekend project ideas combining IoT sensors and solar power...",
    optionLabel: "Focus",
    options: ["Practical & Creative", "Startup / Product", "Content Ideas", "Study Plan"],
  },
  {
    id: "character_creator",
    title: "Character Creator",
    description: "Design memorable fictional characters with backstory, quirks, and sample dialogue.",
    icon: UserPlus,
    placeholder: "Create a witty retired clockmaker who secretly builds mechanical birds...",
    optionLabel: "Archetype",
    options: ["Original Hero", "Rival / Anti-Hero", "Mentor", "Comic Relief"],
  },
  {
    id: "image_understanding",
    title: "Image Understanding",
    description: "Upload any image and ask Ira questions using real multimodal vision.",
    icon: ImageIcon,
    placeholder: "What is shown in this image? Explain key details...",
  },
  {
    id: "web_research",
    title: "Web Research Summary",
    description: "Research topics with live Google Search grounding and source citations.",
    icon: Globe,
    placeholder: "Summarize recent breakthroughs in solid-state EV batteries...",
    optionLabel: "Depth",
    options: ["Executive Brief", "Comprehensive Summary", "Pros & Cons Analysis"],
  },
];

export const FeatureCenterView: React.FC<FeatureCenterViewProps> = ({
  settings,
  onToggleFeature,
}) => {
  const [activeId, setActiveId] = useState<FeatureModuleId>("creative_writing");
  const [prompt, setPrompt] = useState("");
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [output, setOutput] = useState("");
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeModule = MODULES.find((m) => m.id === activeId) || MODULES[0];
  const isModuleEnabled = settings.enabledFeatures[activeId];

  const handleSelectModule = (mod: ModuleDefinition) => {
    setActiveId(mod.id);
    setSelectedOption(mod.options?.[0] || "");
    setOutput("");
    setSources([]);
    setErrorMsg("");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      setImagePreview(result);
      const commaIdx = result.indexOf(",");
      if (commaIdx !== -1) {
        setImageBase64(result.slice(commaIdx + 1));
        setImageMimeType(file.type || "image/png");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isModuleEnabled) return;
    if (settings.engineMode === "local") {
      setErrorMsg(
        "Engine is currently set to Local Offline Mode. Switch to Auto or Cloud in Settings to run Gemini Studio modules."
      );
      return;
    }

    setIsRunning(true);
    setErrorMsg("");
    setOutput("");
    setSources([]);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (settings.apiKey.trim()) {
        headers["x-custom-gemini-key"] = settings.apiKey.trim();
      }

      const res = await fetch("/api/feature", {
        method: "POST",
        headers,
        body: JSON.stringify({
          moduleId: activeId,
          prompt: prompt.trim(),
          options: activeModule.optionLabel
            ? {
                [activeModule.optionLabel.toLowerCase()]:
                  selectedOption || activeModule.options?.[0] || "",
              }
            : {},
          imageBase64: activeId === "image_understanding" ? imageBase64 : undefined,
          imageMimeType: activeId === "image_understanding" ? imageMimeType : undefined,
          language: settings.language,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to generate output.");
      }
      if (data.quotaExceeded) {
        setErrorMsg(
          data.message ||
            "Cloud AI daily free quota reached. Add a personal Gemini API key in Settings or try again later."
        );
        return;
      }

      setOutput(data.output || "");
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error occurred.");
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="border-b border-slate-200/80 pb-5 dark:border-white/10">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Feature Center
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Dedicated AI studio modules powered by Gemini. Toggle modules on or off and run real workflows.
        </p>
      </div>

      {/* Module Selector Grid with Real Toggle Switches */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          const enabled = settings.enabledFeatures[mod.id];
          const selected = activeId === mod.id;
          return (
            <div
              key={mod.id}
              onClick={() => handleSelectModule(mod)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectModule(mod);
                }
              }}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors cursor-pointer ${
                selected
                  ? "border-cyan-500 bg-cyan-500/10"
                  : "border-slate-200/80 bg-white/80 hover:border-slate-300 dark:border-white/10 dark:bg-slate-900/60 dark:hover:border-white/20"
              } ${!enabled ? "opacity-60" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {mod.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFeature(mod.id, !enabled);
                  }}
                  aria-label={`Toggle ${mod.title}`}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    enabled
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400"
                  }`}
                >
                  {enabled ? "Enabled" : "Disabled"}
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {mod.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Active Module Workspace */}
      <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/65">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <activeModule.icon className="h-5 w-5 text-cyan-500" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {activeModule.title}
            </h2>
          </div>
          {!isModuleEnabled && (
            <span className="text-xs font-medium text-amber-600 dark:text-amber-300">
              Module is disabled — enable it above to run
            </span>
          )}
        </div>

        <form onSubmit={handleRun} className="mt-4 space-y-4">
          {activeModule.options && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeModule.optionLabel}:
              </span>
              {activeModule.options.map((opt) => {
                const current = selectedOption || activeModule.options![0];
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedOption(opt)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      current === opt
                        ? "bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950"
                        : "border border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {activeId === "image_understanding" && (
            <div className="space-y-3">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-colors hover:border-cyan-500/60 dark:border-white/15 dark:bg-white/5">
                <Upload className="h-6 w-6 text-cyan-500" />
                <span className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  {imagePreview ? "Click to change uploaded image" : "Upload an image (PNG, JPG, WebP)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
              {imagePreview && (
                <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30 p-2">
                  <img
                    src={imagePreview}
                    alt="Uploaded preview for Ira Image Understanding"
                    className="mx-auto max-h-64 rounded-lg object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
            </div>
          )}

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={activeModule.placeholder}
            disabled={!isModuleEnabled}
            className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={
                !isModuleEnabled ||
                isRunning ||
                (!prompt.trim() && activeId !== "image_understanding") ||
                (activeId === "image_understanding" && !imageBase64)
              }
              className="flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {isRunning ? "Generating..." : `Run ${activeModule.title}`}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {output && (
          <div className="mt-5 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-5 dark:border-white/10 dark:bg-slate-950/60">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-white/10">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Generated Output
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
              {output}
            </div>

            {sources.length > 0 && (
              <div className="mt-4 border-t border-slate-200 pt-3 dark:border-white/10">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Cited Web Sources
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sources.map((src, i) => (
                    <a
                      key={`${src.uri}-${i}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-200/80 px-2.5 py-1 text-xs text-cyan-700 hover:underline dark:bg-white/10 dark:text-cyan-300"
                    >
                      <span className="max-w-[220px] truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
