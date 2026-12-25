'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  Copy,
  ClipboardPaste,
  Download,
  Shuffle,
  LayoutGrid,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { GeminiModelOption } from '@/lib/gemini-models';

interface AiControlPanelProps {
  userApiKey: string;
  onChangeApiKey: (key: string) => void;
  onClearApiKey: () => void;
  hasServerKey: boolean;
  models: GeminiModelOption[];
  selectedModel: string;
  onSelectModel: (id: string) => void;
  isLoadingModels: boolean;
  modelsError: string | null;
  onRefreshModels: () => void;
  onLoadDemo: (kind: 'messy' | 'clean') => void;
  isLoadingDemo: boolean;
  uploadedFileName: string | null;
  isPdf: boolean;
  hasPlanFile: boolean;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: () => void;
  onGeneratePlan: () => void;
  isGeneratingPlan: boolean;
  onOptimizeSpace: () => void;
  isOptimizing: boolean;
  itemsCount: number;
  apiWarning: string | null;
  apiError: string | null;
  onCopyPrompt: () => void;
  jsonInput: string;
  onChangeJsonInput: (val: string) => void;
  onLoadJson: () => void;
  onDownloadJson: () => void;
  onCopyExportJson: () => void;
}

export default function AiControlPanel({
  userApiKey,
  onChangeApiKey,
  onClearApiKey,
  hasServerKey,
  models,
  selectedModel,
  onSelectModel,
  isLoadingModels,
  modelsError,
  onRefreshModels,
  onLoadDemo,
  isLoadingDemo,
  uploadedFileName,
  isPdf,
  hasPlanFile,
  onFileUpload,
  onRemoveFile,
  onGeneratePlan,
  isGeneratingPlan,
  onOptimizeSpace,
  isOptimizing,
  itemsCount,
  apiWarning,
  apiError,
  onCopyPrompt,
  jsonInput,
  onChangeJsonInput,
  onLoadJson,
  onDownloadJson,
  onCopyExportJson,
}: AiControlPanelProps) {
  const [showKey, setShowKey] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(!hasServerKey && !userApiKey);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showJsonDrawer, setShowJsonDrawer] = useState(false);

  const activeModelMeta = models.find((m) => m.id === selectedModel);
  const isByokActive = userApiKey.trim().length > 0;
  const isAiReady = isByokActive || hasServerKey || selectedModel === 'local-floorplan-vlm';

  return (
    <div className="flex flex-col gap-3">
      {/* 1. Quick 1-Click Demo Plans */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Planos de Prueba (85 m²)
          </span>
          <span className="text-[10px] text-sky-300/90 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded-full">
            1 clic
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isLoadingDemo}
            onClick={() => onLoadDemo('messy')}
            className="px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            title="Carga el apartamento con muebles desordenados para ver el antes y después con IA"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>Desordenado</span>
          </button>
          <button
            type="button"
            disabled={isLoadingDemo}
            onClick={() => onLoadDemo('clean')}
            className="px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-[0.98]"
            title="Carga el apartamento ya distribuido y listo para editar o calcular techo"
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Armado</span>
          </button>
        </div>
      </div>

      {/* 2. API Key (BYOK) + Dynamic Model Selector with Token Cost */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-primary-accent" />
            <span className="text-xs font-semibold text-white">Gemini API & Modelo</span>
          </div>
          <button
            type="button"
            onClick={() => setShowKeyBox((v) => !v)}
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 cursor-pointer transition-colors ${
              isByokActive
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : hasServerKey
                ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
            }`}
          >
            {isByokActive ? (
              <>
                <CheckCircle2 className="w-3 h-3" /> Key Local
              </>
            ) : hasServerKey ? (
              <>
                <CheckCircle2 className="w-3 h-3" /> Key Servidor
              </>
            ) : (
              'Poner API Key'
            )}
            {showKeyBox ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        {/* Collapsible BYOK Key input */}
        {showKeyBox && (
          <div className="flex flex-col gap-2 bg-black/35 border border-white/10 rounded-xl p-2.5">
            <div className="flex gap-1.5">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={userApiKey}
                  onChange={(e) => onChangeApiKey(e.target.value)}
                  placeholder="AIzaSy... (tu GEMINI_API_KEY)"
                  autoComplete="off"
                  className="w-full pl-2.5 pr-8 py-1.5 bg-black/50 border border-border-color rounded-lg text-xs text-white focus:outline-none focus:border-primary-accent font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                  aria-label="Mostrar u ocultar API Key"
                >
                  {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={onRefreshModels}
                disabled={isLoadingModels}
                className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950 flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                title="Consultar modelos disponibles para esta API Key"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingModels ? 'animate-spin' : ''}`} />
                <span>Cargar</span>
              </button>
              {isByokActive && (
                <button
                  type="button"
                  onClick={onClearApiKey}
                  className="px-2 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-lg text-rose-300 cursor-pointer"
                  title="Borrar API Key local"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-gray-400 flex items-start gap-1.5 leading-snug">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Se guarda solo en tu navegador (<code className="text-gray-300">localStorage</code>) y llama directo a Google Gemini.
              </span>
            </p>
            {modelsError && (
              <div className="text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2 py-1.5">
                {modelsError}
              </div>
            )}
          </div>
        )}

        {/* Custom Model Selector Dropdown with Cost & Tier (visible in recordings & richer UX) */}
        <div className="flex flex-col gap-1.5 relative">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              Modelo ({models.length} disponibles)
            </label>
            <button
              type="button"
              onClick={onRefreshModels}
              disabled={isLoadingModels}
              className="text-[10px] text-sky-300 hover:text-sky-200 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-2.5 h-2.5 ${isLoadingModels ? 'animate-spin' : ''}`} />
              Actualizar lista
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowModelMenu((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={showModelMenu}
            className="w-full bg-black/55 hover:bg-black/70 border border-border-color hover:border-sky-500/50 text-xs text-gray-100 rounded-xl px-2.5 py-2 outline-none focus:border-primary-accent cursor-pointer flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate font-mono text-[11px]">
              {activeModelMeta
                ? `${activeModelMeta.tier === 'recommended' ? '★ ' : ''}${activeModelMeta.id}`
                : 'Local VLM (FloorplanVLM)'}
            </span>
            <span className="flex items-center gap-1.5 shrink-0">
              {activeModelMeta && (
                <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">
                  ${activeModelMeta.inputPricePer1M.toFixed(2)}/${activeModelMeta.outputPricePer1M.toFixed(2)}
                </span>
              )}
              {showModelMenu ? (
                <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              )}
            </span>
          </button>

          {showModelMenu && (
            <div
              role="listbox"
              className="absolute left-0 right-0 top-[58px] z-50 max-h-60 overflow-y-auto bg-[#0f172a] border border-sky-500/40 rounded-xl shadow-2xl shadow-black/70 p-1.5 flex flex-col gap-1"
            >
              {models.map((m) => {
                const isActive = m.id === selectedModel;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onSelectModel(m.id);
                      setShowModelMenu(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer flex flex-col gap-0.5 ${
                      isActive
                        ? 'bg-sky-500/20 border border-sky-400/50 text-white'
                        : 'hover:bg-white/5 border border-transparent text-gray-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold truncate">
                        {m.tier === 'recommended' ? '★ ' : ''}
                        {m.id}
                      </span>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          m.tier === 'recommended'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : m.tier === 'pro'
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                        }`}
                      >
                        {m.tier === 'recommended' ? 'Recomendado' : m.tier === 'pro' ? 'Pro' : m.tier === 'fast' ? 'Rápido' : 'Flash'}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">{m.priceLabel}</span>
                  </button>
                );
              })}
              <button
                type="button"
                role="option"
                aria-selected={selectedModel === 'local-floorplan-vlm'}
                onClick={() => {
                  onSelectModel('local-floorplan-vlm');
                  setShowModelMenu(false);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer flex flex-col gap-0.5 ${
                  selectedModel === 'local-floorplan-vlm'
                    ? 'bg-sky-500/20 border border-sky-400/50 text-white'
                    : 'hover:bg-white/5 border border-transparent text-gray-200'
                }`}
              >
                <span className="font-mono text-[11px] font-semibold">Local VLM (FloorplanVLM)</span>
                <span className="text-[10px] text-slate-400 font-mono">$0 local (microservicio Python)</span>
              </button>
            </div>
          )}

          {activeModelMeta && (
            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-2.5 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${
                    activeModelMeta.tier === 'recommended'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : activeModelMeta.tier === 'pro'
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                  }`}
                >
                  {activeModelMeta.badge}
                </span>
                <span className="text-[10px] font-mono text-gray-300">{activeModelMeta.priceLabel}</span>
              </div>
              <p className="text-[10px] text-gray-400 leading-snug">{activeModelMeta.note}</p>
            </div>
          )}
        </div>
      </div>

      {/* 3. Primary AI Actions (Upload + Analyze + Optimize together — NO SCROLL!) */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary-accent" /> Acciones con IA
        </span>

        {/* Optimize Space Primary CTA */}
        <button
          type="button"
          onClick={onOptimizeSpace}
          disabled={isOptimizing || itemsCount === 0}
          className={`w-full py-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 border transition-all duration-200 ${
            itemsCount === 0
              ? 'bg-sky-500/5 border-sky-500/15 text-sky-400/40 cursor-not-allowed'
              : isOptimizing
              ? 'bg-sky-500/40 border-sky-400/60 text-white cursor-wait'
              : 'bg-gradient-to-r from-sky-500 to-cyan-600 hover:from-sky-400 hover:to-cyan-500 border-sky-400/40 text-slate-950 font-bold shadow-lg shadow-sky-500/20 cursor-pointer active:scale-[0.98]'
          }`}
        >
          <Sparkles className={`w-3.5 h-3.5 ${isOptimizing ? 'animate-spin' : ''}`} />
          {isOptimizing ? 'Optimizando Distribución...' : `Optimizar Espacio (${itemsCount} muebles)`}
        </button>

        {/* Upload PDF/Image + Analyze directly below */}
        <div className="pt-2 border-t border-white/5 flex flex-col gap-2">
          <label className="flex items-center justify-center gap-2 px-3 py-2 bg-black/40 hover:bg-black/60 border border-dashed border-border-color hover:border-sky-400/60 rounded-xl cursor-pointer transition-all text-xs font-medium text-gray-300">
            <Upload className="w-3.5 h-3.5 text-primary-accent" />
            <span>{uploadedFileName ? 'Cambiar plano (Imagen / PDF)' : 'Subir plano (Imagen / PDF)'}</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={onFileUpload}
              className="hidden"
            />
          </label>

          {uploadedFileName && (
            <div className="flex items-center gap-2 bg-black/50 border border-border-color rounded-lg px-2.5 py-1.5">
              {isPdf ? (
                <FileText className="w-3.5 h-3.5 text-red-400 shrink-0" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 text-primary-accent shrink-0" />
              )}
              <span className="text-[11px] text-gray-200 truncate flex-1">{uploadedFileName}</span>
              <button
                type="button"
                onClick={onRemoveFile}
                className="text-[10px] text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Quitar
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onGeneratePlan}
            disabled={isGeneratingPlan || !hasPlanFile}
            className={`w-full py-2 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 border transition-all ${
              !hasPlanFile
                ? 'bg-white/[0.02] border-white/10 text-gray-500 cursor-not-allowed'
                : isGeneratingPlan
                ? 'bg-sky-500/40 border-sky-400/60 text-white cursor-wait'
                : 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/40 text-sky-200 cursor-pointer'
            }`}
          >
            <Sparkles className={`w-3.5 h-3.5 ${isGeneratingPlan ? 'animate-spin' : ''}`} />
            {isGeneratingPlan ? 'Analizando Archivo...' : 'Generar Plano desde Archivo'}
          </button>

          {!isAiReady && (
            <p className="text-[10px] text-amber-300/90 leading-snug">
              Ingresa tu GEMINI_API_KEY arriba para ejecutar IA (sin key puedes usar el editor 2D, demos y calculador de techo).
            </p>
          )}
        </div>

        {/* Status Feedback */}
        {apiWarning && (
          <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/25 p-2 rounded-lg leading-snug">
            {apiWarning}
          </div>
        )}
        {apiError && (
          <div className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-500/25 p-2 rounded-lg leading-snug flex gap-1.5 items-start">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
            <span>{apiError}</span>
          </div>
        )}
      </div>

      {/* 4. Collapsible JSON Import / Export */}
      <div className="glass-panel rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowJsonDrawer((v) => !v)}
          className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-gray-200 hover:bg-white/[0.03] transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            Importar / Exportar JSON
          </span>
          {showJsonDrawer ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>

        {showJsonDrawer && (
          <div className="px-3.5 pb-3.5 pt-1 flex flex-col gap-2 border-t border-white/5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onCopyPrompt}
                className="py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copiar Prompt
              </button>
              <button
                type="button"
                onClick={onDownloadJson}
                className="py-1.5 px-2 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 cursor-pointer"
              >
                <Download className="w-3 h-3" /> Descargar .json
              </button>
            </div>
            <textarea
              value={jsonInput}
              onChange={(e) => onChangeJsonInput(e.target.value)}
              placeholder='Pegá aquí un JSON con {"rooms":[...], "doors":[...], "furniture":[...]}'
              className="w-full h-24 px-2.5 py-2 bg-black/50 border border-border-color rounded-xl text-[11px] text-gray-200 font-mono focus:outline-none focus:border-emerald-500 resize-y"
            />
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onLoadJson}
                className="flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" /> Cargar Plano
              </button>
              <button
                type="button"
                onClick={onCopyExportJson}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-border-color text-gray-300 cursor-pointer"
                title="Copiar JSON actual del plano"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
