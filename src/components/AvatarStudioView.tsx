import React, { useRef } from "react";
import { Eye, EyeOff, RotateCcw, Trash2, Upload } from "lucide-react";
import {
  AvatarAction,
  AvatarConfig,
  AvatarEmotion,
  RoomEnvironmentType,
} from "../types/ira";
import { AvatarCanvas } from "./AvatarCanvas";
import { DEFAULT_AVATAR_CONFIG } from "../lib/idb";

interface AvatarStudioViewProps {
  config: AvatarConfig;
  emotion: AvatarEmotion;
  action: AvatarAction;
  isSpeaking: boolean;
  onUpdateConfig: (next: AvatarConfig) => void;
  onSetEmotion: (emotion: AvatarEmotion) => void;
  onTriggerAction: (action: AvatarAction) => void;
  onUploadVRMFile: (file: File) => void;
  onRemoveVRMFile: () => void;
}

const ROOMS: Array<{ id: RoomEnvironmentType; label: string }> = [
  { id: "cyber", label: "Cyber City" },
  { id: "bedroom", label: "Bedroom" },
  { id: "space", label: "Space" },
  { id: "beach", label: "Beach" },
];

const EMOTIONS: AvatarEmotion[] = [
  "neutral",
  "happy",
  "excited",
  "thinking",
  "sad",
];

const OUTFIT_SWATCHES = ["#0EA5E9", "#10B981", "#F59E0B", "#EC4899", "#6366F1", "#E2E8F0"];
const HAIR_SWATCHES = ["#1E293B", "#3B2820", "#4C1D95", "#0F766E", "#991B1B", "#CBD5E1"];

export const AvatarStudioView: React.FC<AvatarStudioViewProps> = ({
  config,
  emotion,
  action,
  isSpeaking,
  onUpdateConfig,
  onSetEmotion,
  onTriggerAction,
  onUploadVRMFile,
  onRemoveVRMFile,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center dark:border-white/10">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Avatar Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Customize Ira&apos;s 3D appearance, load your own VRM model (e.g. ira3.vrm), and choose a 3D environment.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateConfig({ ...config, visible: !config.visible })}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            {config.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            {config.visible ? "Hide Avatar" : "Show Avatar"}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateConfig({
                ...DEFAULT_AVATAR_CONFIG,
                vrmFileName: config.vrmFileName,
              })
            }
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Defaults
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <AvatarCanvas
            config={config}
            emotion={emotion}
            action={action}
            isSpeaking={isSpeaking}
            onTriggerAction={onTriggerAction}
            onUploadVRMFile={onUploadVRMFile}
          />

          {/* Emotion & Action Test Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              Expression Preview
            </p>
            <div className="flex flex-wrap gap-2">
              {EMOTIONS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSetEmotion(em)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    emotion === em
                      ? "bg-cyan-600 text-white dark:bg-cyan-500 dark:text-slate-950"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Customization Panel */}
        <div className="lg:col-span-5 space-y-5 rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/60 h-fit">
          {/* VRM Model Loader */}
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              VRM Model (.vrm)
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Active:{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {config.vrmFileName || "Default Animated 3D Companion"}
              </strong>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 dark:bg-cyan-500 dark:text-slate-950 cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload ira3.vrm
              </button>
              {config.vrmFileName && (
                <button
                  type="button"
                  onClick={onRemoveVRMFile}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Use Default Avatar
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".vrm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onUploadVRMFile(f);
                    e.target.value = "";
                  }
                }}
              />
            </div>
          </div>

          {/* Background Room Selector */}
          <div className="border-t border-slate-200/80 pt-4 dark:border-white/10">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
              Background Room
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {ROOMS.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onUpdateConfig({ ...config, room: room.id })}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    config.room === room.id
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                  }`}
                >
                  {room.label}
                </button>
              ))}
            </div>
          </div>

          {/* Colors (Outfit & Hair) */}
          <div className="border-t border-slate-200/80 pt-4 dark:border-white/10 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Outfit Color
                </label>
                <input
                  type="color"
                  value={config.outfitColor}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, outfitColor: e.target.value })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </div>
              <div className="flex items-center gap-2">
                {OUTFIT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateConfig({ ...config, outfitColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                      config.outfitColor.toLowerCase() === hex.toLowerCase()
                        ? "border-white ring-2 ring-cyan-500"
                        : "border-transparent"
                    }`}
                    aria-label={`Outfit color ${hex}`}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Hairstyle Color
                </label>
                <input
                  type="color"
                  value={config.hairColor}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, hairColor: e.target.value })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </div>
              <div className="flex items-center gap-2">
                {HAIR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onUpdateConfig({ ...config, hairColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                      config.hairColor.toLowerCase() === hex.toLowerCase()
                        ? "border-white ring-2 ring-cyan-500"
                        : "border-transparent"
                    }`}
                    aria-label={`Hair color ${hex}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Scale & Position Sliders */}
          <div className="border-t border-slate-200/80 pt-4 dark:border-white/10 space-y-3">
            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                <span>Scale</span>
                <span>{config.scale.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.05}
                value={config.scale}
                onChange={(e) =>
                  onUpdateConfig({ ...config, scale: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                <span>Horizontal Position (X)</span>
                <span>{config.positionX.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-1.0}
                max={1.0}
                step={0.05}
                value={config.positionX}
                onChange={(e) =>
                  onUpdateConfig({ ...config, positionX: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                <span>Vertical Position (Y)</span>
                <span>{config.positionY.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={-0.6}
                max={0.6}
                step={0.05}
                value={config.positionY}
                onChange={(e) =>
                  onUpdateConfig({ ...config, positionY: Number(e.target.value) })
                }
                className="w-full accent-cyan-500"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
