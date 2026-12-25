'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Home as HomeIcon,
  Sparkles,
  Wrench,
  Calculator,
  FileText,
  Layers,
  Square,
  Armchair,
} from 'lucide-react';
import CeilingCalculator from '@/components/CeilingCalculator';
import CanvasWrapper from '@/components/CanvasWrapper';
import AiControlPanel from '@/components/AiControlPanel';
import InspectorPanel from '@/components/InspectorPanel';
import BuildPanel, { type BasePreset } from '@/components/BuildPanel';
import type { DoorWindowInput, FurnitureInput, PlanFileInput, RoomInput } from '@/lib/floorplan-types';
import {
  DEFAULT_MODEL_OPTIONS,
  fetchAvailableGeminiModels,
  type GeminiModelOption,
} from '@/lib/gemini-models';
import {
  generatePlanWithGemini,
  optimizeLayoutWithGemini,
} from '@/lib/gemini-layout';

type SidebarTab = 'ai' | 'build' | 'ceiling';

interface FurnitureItem extends FurnitureInput {
  rotation: number;
}

const BYOK_STORAGE_KEY = 'homeplanner_gemini_api_key';

const PLAN_PROMPT = `Sos un arquitecto experto analizando el plano de una casa a partir de una imagen o PDF.
Devolvé ÚNICAMENTE un JSON válido con:
{ "rooms": [{ "id": "room-0", "name": "Cocina", "x": 0, "y": 0, "width": 3.5, "length": 4.2 }],
  "doors": [{ "id": "door-0", "type": "door", "x": 1.75, "y": 4.2, "width": 0.9, "isVertical": false }],
  "furniture": [{ "id": "furn-0", "name": "Mesa de Comedor", "width": 1.5, "length": 1.0, "x": 1.0, "y": 1.5, "color": "#78350f" }] }
Coordenadas en METROS, origen (0,0) arriba-izquierda. Habitaciones contiguas sin solaparse.`;

export default function Home() {
  const [activeTab, setActiveTab] = useState<SidebarTab>('ai');
  const [rooms, setRooms] = useState<RoomInput[]>([]);
  const [doors, setDoors] = useState<DoorWindowInput[]>([]);
  const [items, setItems] = useState<FurnitureItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  // Background plan file states
  const [bgImageUrl, setBgImageUrl] = useState<string | null>(null);
  const [planFile, setPlanFile] = useState<PlanFileInput | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState<boolean>(false);

  // Custom presets
  const [customPresets, setCustomPresets] = useState<BasePreset[]>([]);

  // BYOK & Gemini Model Discovery
  const [userApiKey, setUserApiKey] = useState<string>('');
  const [hasServerKey, setHasServerKey] = useState<boolean>(false);
  const [models, setModels] = useState<GeminiModelOption[]>(DEFAULT_MODEL_OPTIONS);
  const [aiModel, setAiModel] = useState<string>('gemini-3.5-flash-lite');
  const [isLoadingModels, setIsLoadingModels] = useState<boolean>(false);
  const [modelsError, setModelsError] = useState<string | null>(null);

  // AI Action States
  const [isLoadingDemo, setIsLoadingDemo] = useState<boolean>(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [optimizationStep, setOptimizationStep] = useState<number>(0);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [jsonInput, setJsonInput] = useState<string>('');

  const optimizationSteps = [
    'Leyendo habitaciones y aberturas...',
    'Asignando muebles a cada ambiente...',
    'Calculando circulación y márgenes...',
    'Validando colisiones geométricas...',
  ];

  const generationSteps = [
    'Analizando imagen o PDF del plano...',
    'Detectando paredes y dimensiones...',
    'Identificando puertas y muebles...',
    'Construyendo plano 2D editable...',
  ];

  useEffect(() => {
    if (!isOptimizing && !isGeneratingPlan) return;
    const interval = setInterval(() => {
      setOptimizationStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 2200);
    return () => clearInterval(interval);
  }, [isOptimizing, isGeneratingPlan]);

  // Load saved presets + BYOK key + discover server models on mount
  const loadModelsFromKey = useCallback(async (keyOverride?: string) => {
    const keyToUse = (keyOverride ?? userApiKey).trim();
    setIsLoadingModels(true);
    setModelsError(null);

    try {
      if (keyToUse) {
        const fetched = await fetchAvailableGeminiModels(keyToUse);
        setModels(fetched);
        setAiModel((prev) => (fetched.some((m) => m.id === prev) ? prev : fetched[0].id));
      } else {
        const res = await fetch('/api/models');
        if (res.ok) {
          const data = (await res.json()) as {
            hasServerKey: boolean;
            models: GeminiModelOption[];
          };
          setHasServerKey(Boolean(data.hasServerKey));
          if (Array.isArray(data.models) && data.models.length > 0) {
            setModels(data.models);
            setAiModel((prev) => (data.models.some((m) => m.id === prev) ? prev : data.models[0].id));
          }
        }
      }
    } catch (err: unknown) {
      setModelsError(err instanceof Error ? err.message : 'Error consultando modelos de Gemini.');
    } finally {
      setIsLoadingModels(false);
    }
  }, [userApiKey]);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      let savedKey = '';
      try {
        const savedPresets = localStorage.getItem('homeplanner_custom_presets');
        if (savedPresets && !cancelled) {
          setCustomPresets(JSON.parse(savedPresets));
        }
        savedKey = localStorage.getItem(BYOK_STORAGE_KEY) || '';
        if (savedKey && !cancelled) {
          setUserApiKey(savedKey);
        }
      } catch {
        // ignore storage errors
      }
      if (!cancelled) {
        await loadModelsFromKey(savedKey);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeApiKey = (val: string) => {
    setUserApiKey(val);
    setModelsError(null);
    try {
      if (val.trim()) {
        localStorage.setItem(BYOK_STORAGE_KEY, val.trim());
      } else {
        localStorage.removeItem(BYOK_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleClearApiKey = () => {
    setUserApiKey('');
    setModelsError(null);
    try {
      localStorage.removeItem(BYOK_STORAGE_KEY);
    } catch {
      // ignore
    }
    void loadModelsFromKey('');
  };

  // Load Demo JSON in 1 click
  const handleLoadDemo = async (kind: 'messy' | 'clean') => {
    setIsLoadingDemo(true);
    setApiError(null);
    setApiWarning(null);
    try {
      const path = kind === 'messy' ? '/demo-apartment-85m2-messy.json' : '/demo-apartment-85m2.json';
      const res = await fetch(path);
      if (!res.ok) throw new Error('No se pudo cargar el plano de demostración.');
      const data = (await res.json()) as {
        rooms?: RoomInput[];
        doors?: DoorWindowInput[];
        furniture?: FurnitureItem[];
      };

      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      setDoors(Array.isArray(data.doors) ? data.doors : []);
      setItems(
        Array.isArray(data.furniture)
          ? data.furniture.map((it, idx) => ({
              ...it,
              id: it.id || `demo-${Date.now()}-${idx}`,
              color: it.color || '#3b82a6',
              rotation: it.rotation || 0,
            }))
          : []
      );
      setSelectedItemId(null);
      setApiWarning(
        kind === 'messy'
          ? 'Plano desordenado cargado (85 m²). Pulsa "Optimizar Espacio" para ver a Gemini ordenarlo.'
          : 'Plano armado cargado (85 m², 6 habitaciones, 16 muebles).'
      );
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Error cargando demo.');
    } finally {
      setIsLoadingDemo(false);
    }
  };

  // Upload image or PDF
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];
    setUploadedFileName(file.name);
    const isPdfFile = file.type === 'application/pdf';
    setIsPdf(isPdfFile);
    setBgImageUrl(isPdfFile ? null : URL.createObjectURL(file));

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target && typeof event.target.result === 'string') {
        const base64Data = event.target.result.split(',')[1];
        setPlanFile({
          data: base64Data,
          mimeType: file.type || (isPdfFile ? 'application/pdf' : 'image/png'),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  // AI Optimize Space (supports BYOK direct browser call OR server API route)
  const handleAIOptimize = async () => {
    if (items.length === 0 || rooms.length === 0) {
      setApiError('Carga un plano o agrega habitaciones y muebles primero.');
      return;
    }

    setOptimizationStep(0);
    setIsOptimizing(true);
    setApiWarning(null);
    setApiError(null);
    const t0 = performance.now();

    try {
      const cleanFurniture = items.map((i) => ({
        id: i.id,
        name: i.name,
        width: i.width,
        length: i.length,
        x: i.x,
        y: i.y,
        color: i.color,
      }));

      let resultFurniture: Array<{ id: string; x: number; y: number; rotation: number }> = [];
      let warningMsg: string | undefined;
      let modelUsed = aiModel;

      if (userApiKey.trim() && aiModel !== 'local-floorplan-vlm') {
        // Direct client-side BYOK execution (works even on static Firebase Hosting!)
        const data = await optimizeLayoutWithGemini(
          userApiKey.trim(),
          aiModel,
          rooms,
          cleanFurniture,
          doors,
          planFile || undefined
        );
        resultFurniture = data.furniture;
        modelUsed = data.modelUsed;
      } else {
        const response = await fetch('/api/layout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rooms,
            doors,
            furniture: items.map((i) => ({
              id: i.id,
              name: i.name,
              width: i.width,
              length: i.length,
            })),
            planFile,
            modelName: aiModel,
          }),
        });
        const data = await response.json();
        if (!response.ok || data.error) {
          throw new Error(data.error || data.details || 'Error al conectar con el servidor de diseño.');
        }
        resultFurniture = data.furniture;
        warningMsg = data.warning;
        modelUsed = data.modelUsed || aiModel;
      }

      setItems((prev) =>
        prev.map((item) => {
          const match = resultFurniture.find((f) => f.id === item.id);
          return match
            ? { ...item, x: match.x, y: match.y, rotation: match.rotation || 0 }
            : item;
        })
      );

      const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
      setApiWarning(warningMsg || `Distribución optimizada con ${modelUsed} en ${elapsed} s.`);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Error inesperado al optimizar.');
    } finally {
      setIsOptimizing(false);
    }
  };

  // AI Generate Plan from PDF/Image (supports BYOK direct browser call OR server API route)
  const handleAIGeneratePlan = async () => {
    if (!planFile) {
      setApiError('Sube una imagen o PDF del plano primero.');
      return;
    }

    setOptimizationStep(0);
    setIsGeneratingPlan(true);
    setApiWarning(null);
    setApiError(null);

    try {
      let data: {
        rooms?: RoomInput[];
        doors?: DoorWindowInput[];
        furniture?: Array<{ name: string; width: number; length: number; x?: number; y?: number; color?: string }>;
      };

      if (userApiKey.trim() && aiModel !== 'local-floorplan-vlm') {
        data = await generatePlanWithGemini(userApiKey.trim(), aiModel, planFile);
      } else {
        const response = await fetch('/api/generate-plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planFile, modelName: aiModel }),
        });
        const json = await response.json();
        if (!response.ok || json.error) {
          throw new Error(json.error || json.details || 'Error al analizar el archivo.');
        }
        data = json;
      }

      if (Array.isArray(data.rooms)) setRooms(data.rooms);
      if (Array.isArray(data.doors)) setDoors(data.doors);
      if (Array.isArray(data.furniture)) {
        setItems(
          data.furniture.map((item, idx) => ({
            id: `gen-${Date.now()}-${idx}`,
            name: item.name,
            width: item.width,
            length: item.length,
            color: item.color || '#3b82a6',
            x: item.x || 0,
            y: item.y || 0,
            rotation: 0,
          }))
        );
      }
      setApiWarning(`Plano generado desde archivo (${data.rooms?.length ?? 0} habitaciones).`);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Error inesperado al generar el plano.');
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  // Manual JSON load/export
  const handleLoadJson = async () => {
    if (!jsonInput.trim()) {
      setApiError('Pega el JSON primero.');
      return;
    }
    setApiError(null);
    setApiWarning(null);
    try {
      const parsed = JSON.parse(jsonInput) as {
        rooms?: RoomInput[];
        doors?: DoorWindowInput[];
        furniture?: FurnitureItem[];
      };
      if (!Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
        throw new Error('El JSON debe contener un array "rooms" con al menos 1 habitación.');
      }
      setRooms(parsed.rooms);
      setDoors(Array.isArray(parsed.doors) ? parsed.doors : []);
      setItems(
        Array.isArray(parsed.furniture)
          ? parsed.furniture.map((item, idx) => ({
              id: item.id || `load-${Date.now()}-${idx}`,
              name: item.name,
              width: item.width,
              length: item.length,
              color: item.color || '#3b82a6',
              x: item.x || 0,
              y: item.y || 0,
              rotation: item.rotation || 0,
            }))
          : []
      );
      setJsonInput('');
      setApiWarning(`Plano cargado: ${parsed.rooms.length} habitaciones.`);
    } catch (err: unknown) {
      setApiError(err instanceof SyntaxError ? 'JSON inválido. Revisa comas y comillas.' : (err as Error).message);
    }
  };

  const buildExportJson = () =>
    JSON.stringify(
      {
        rooms,
        doors,
        furniture: items.map(({ name, width, length, x, y, rotation, color }) => ({
          name,
          width,
          length,
          x,
          y,
          rotation,
          color,
        })),
      },
      null,
      2
    );

  const handleDownloadJson = () => {
    const blob = new Blob([buildExportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `plano-casa-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyExportJson = async () => {
    try {
      await navigator.clipboard.writeText(buildExportJson());
      setApiWarning('JSON del plano copiado al portapapeles.');
    } catch {
      setApiError('No se pudo copiar al portapapeles.');
    }
  };

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(PLAN_PROMPT);
      setApiWarning('Prompt copiado al portapapeles.');
    } catch {
      setApiError('No se pudo copiar al portapapeles.');
    }
  };

  // Manual build actions
  const handleAddPreset = (preset: BasePreset) => {
    const startX = rooms.length > 0 ? rooms[0].x + (rooms[0].width - preset.width) / 2 : 0;
    const startY = rooms.length > 0 ? rooms[0].y + (rooms[0].length - preset.length) / 2 : 0;
    const newItem: FurnitureItem = {
      id: `item-${Date.now()}`,
      name: preset.name,
      width: preset.width,
      length: preset.length,
      x: Number(startX.toFixed(2)),
      y: Number(startY.toFixed(2)),
      rotation: 0,
      color: preset.color,
    };
    setItems((prev) => [...prev, newItem]);
    setSelectedItemId(newItem.id);
  };

  const handleCreateCustomPreset = (preset: BasePreset) => {
    const updated = [...customPresets, preset];
    setCustomPresets(updated);
    localStorage.setItem('homeplanner_custom_presets', JSON.stringify(updated));
  };

  const handleDeleteCustomPreset = (name: string) => {
    const updated = customPresets.filter((p) => p.name !== name);
    setCustomPresets(updated);
    localStorage.setItem('homeplanner_custom_presets', JSON.stringify(updated));
  };

  const handleAddRoom = (name: string, width: number, length: number) => {
    const newRoom: RoomInput = { id: `room-${Date.now()}`, name, width, length, x: 1, y: 1, rotation: 0 };
    setRooms((prev) => [...prev, newRoom]);
    setSelectedItemId(newRoom.id);
  };

  const handleAddDoor = (type: 'door' | 'window', width: number, isVertical: boolean) => {
    const newDoor: DoorWindowInput = { id: `${type}-${Date.now()}`, type, width, isVertical, x: 2, y: 2 };
    setDoors((prev) => [...prev, newDoor]);
    setSelectedItemId(newDoor.id);
  };

  // Live metrics for header bar
  const totalArea = rooms.reduce((acc, r) => acc + r.width * r.length, 0);
  const estPanels = totalArea > 0 ? Math.ceil((totalArea * 1.1) / (1.2 * 0.6)) : 0;

  const selectedItem = items.find((i) => i.id === selectedItemId) || null;
  const selectedRoom = rooms.find((r) => r.id === selectedItemId) || null;
  const selectedDoor = doors.find((d) => d.id === selectedItemId) || null;

  return (
    <div className="h-screen flex flex-col bg-background text-foreground font-sans overflow-hidden">
      {/* Compact Studio Header with Live KPI Pills */}
      <header className="glass-panel shrink-0 z-40 flex items-center justify-between px-4 md:px-6 py-2.5 border-b border-border-color">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-primary-accent/15 border border-primary-accent/30 rounded-xl">
            <HomeIcon className="w-5 h-5 text-primary-accent" />
          </div>
          <div>
            <h1 className="text-base md:text-lg font-bold tracking-tight text-white flex items-center gap-2">
              HomePlanner
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500 text-slate-950 font-bold uppercase tracking-wider">
                AI
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300 font-medium hidden sm:inline">
                Prototipo
              </span>
            </h1>
            <p className="text-[11px] text-gray-400 hidden sm:block">
              Planificador 2D de espacios y cálculo de láminas de techo
            </p>
          </div>
        </div>

        {/* Live Telemetry Pills (always visible without scrolling!) */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1.5 text-xs bg-white/5 border border-white/10 px-2.5 py-1 rounded-full text-gray-200">
            <Square className="w-3.5 h-3.5 text-sky-400" />
            <span className="font-semibold">{totalArea.toFixed(1)} m²</span>
            <span className="text-gray-400">· {rooms.length} hab.</span>
          </div>
          <div className="hidden lg:flex items-center gap-1.5 text-xs bg-white/5 border border-white/10 px-2.5 py-1 rounded-full text-gray-200">
            <Armchair className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-semibold">{items.length}</span>
            <span className="text-gray-400">muebles</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('ceiling')}
            className="flex items-center gap-1.5 text-xs bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 px-2.5 py-1 rounded-full text-sky-200 font-semibold transition-colors cursor-pointer"
            title="Abrir Calculador de Techo"
          >
            <Layers className="w-3.5 h-3.5 text-sky-300" />
            <span>~{estPanels} láminas</span>
          </button>
        </div>
      </header>

      {/* Main Split CAD Workspace */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Compact Tabbed Left Sidebar */}
        <aside className="w-full md:w-[390px] flex flex-col border-r border-border-color bg-black/25 shrink-0 min-h-0">
          {/* Segmented Tab Switcher (Fixed, never scrolls out of view) */}
          <div className="p-3 pb-2 border-b border-white/5 shrink-0">
            <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('ai')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'ai'
                    ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>IA & Planos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('build')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'build'
                    ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Construir</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ceiling')}
                className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'ceiling'
                    ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>Techo</span>
              </button>
            </div>
          </div>

          {/* Scrollable Tab Body (Clean, short, focused) */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
            {/* Contextual Selection Inspector */}
            <InspectorPanel
              selectedItem={selectedItem}
              selectedRoom={selectedRoom}
              selectedDoor={selectedDoor}
              onClose={() => setSelectedItemId(null)}
              onUpdateItem={(field, val) =>
                setItems((prev) =>
                  prev.map((it) => (it.id === selectedItemId ? { ...it, [field]: val } : it))
                )
              }
              onDeleteItem={(id) => {
                setItems((prev) => prev.filter((it) => it.id !== id));
                setSelectedItemId(null);
              }}
              onUpdateRoom={(field, val) =>
                setRooms((prev) =>
                  prev.map((r) => (r.id === selectedItemId ? { ...r, [field]: val } : r))
                )
              }
              onDeleteRoom={(id) => {
                setRooms((prev) => prev.filter((r) => r.id !== id));
                setSelectedItemId(null);
              }}
              onUpdateDoor={(field, val) =>
                setDoors((prev) =>
                  prev.map((d) => (d.id === selectedItemId ? { ...d, [field]: val } : d))
                )
              }
              onDeleteDoor={(id) => {
                setDoors((prev) => prev.filter((d) => d.id !== id));
                setSelectedItemId(null);
              }}
            />

            {activeTab === 'ai' && (
              <AiControlPanel
                userApiKey={userApiKey}
                onChangeApiKey={handleChangeApiKey}
                onClearApiKey={handleClearApiKey}
                hasServerKey={hasServerKey}
                models={models}
                selectedModel={aiModel}
                onSelectModel={setAiModel}
                isLoadingModels={isLoadingModels}
                modelsError={modelsError}
                onRefreshModels={() => void loadModelsFromKey()}
                onLoadDemo={(kind) => void handleLoadDemo(kind)}
                isLoadingDemo={isLoadingDemo}
                uploadedFileName={uploadedFileName}
                isPdf={isPdf}
                hasPlanFile={Boolean(planFile)}
                onFileUpload={handleImageUpload}
                onRemoveFile={() => {
                  setBgImageUrl(null);
                  setPlanFile(null);
                  setUploadedFileName(null);
                  setIsPdf(false);
                }}
                onGeneratePlan={() => void handleAIGeneratePlan()}
                isGeneratingPlan={isGeneratingPlan}
                onOptimizeSpace={() => void handleAIOptimize()}
                isOptimizing={isOptimizing}
                itemsCount={items.length}
                apiWarning={apiWarning}
                apiError={apiError}
                onCopyPrompt={() => void handleCopyPrompt()}
                jsonInput={jsonInput}
                onChangeJsonInput={setJsonInput}
                onLoadJson={() => void handleLoadJson()}
                onDownloadJson={handleDownloadJson}
                onCopyExportJson={() => void handleCopyExportJson()}
              />
            )}

            {activeTab === 'build' && (
              <BuildPanel
                customPresets={customPresets}
                itemsCount={items.length}
                onAddRoom={handleAddRoom}
                onAddDoor={handleAddDoor}
                onAddPreset={handleAddPreset}
                onCreateCustomPreset={handleCreateCustomPreset}
                onDeleteCustomPreset={handleDeleteCustomPreset}
                onClearAllItems={() => {
                  setItems([]);
                  setSelectedItemId(null);
                }}
              />
            )}

            {activeTab === 'ceiling' && (
              <div className="flex flex-col gap-3">
                <CeilingCalculator totalArea={totalArea} />
                {rooms.length > 0 && (
                  <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                      Desglose por Habitación
                    </span>
                    <div className="flex flex-col gap-1.5">
                      {rooms.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between text-xs bg-black/30 border border-white/5 px-2.5 py-1.5 rounded-lg"
                        >
                          <span className="text-gray-200 truncate pr-2">{r.name}</span>
                          <span className="font-mono text-sky-300 shrink-0">
                            {r.width.toFixed(1)}×{r.length.toFixed(1)}m · {(r.width * r.length).toFixed(1)} m²
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Full-Height Interactive Canvas */}
        <main className="flex-1 p-4 md:p-6 flex flex-col justify-center items-center bg-[#0b111b] blueprint-grid relative min-h-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.06),transparent_65%)] pointer-events-none" />

          <div className="w-full h-full flex items-center justify-center relative">
            {isPdf && uploadedFileName && (
              <div className="absolute top-3 left-3 z-10 flex items-center gap-2 bg-black/80 border border-primary-accent/50 text-primary-accent px-3 py-1.5 rounded-xl text-xs font-semibold shadow-lg">
                <FileText className="w-3.5 h-3.5 text-red-400" />
                <span>PDF listo: {uploadedFileName}</span>
              </div>
            )}

            {(isOptimizing || isGeneratingPlan) && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/85 backdrop-blur-md rounded-2xl border border-primary-accent/25 p-8 text-center animate-fade-in">
                <div className="relative mb-5">
                  <div className="absolute inset-0 bg-primary-accent/25 rounded-full blur-xl animate-pulse" />
                  <div className="relative p-4 bg-black/60 border border-primary-accent/40 rounded-full">
                    <Sparkles className="w-10 h-10 text-primary-accent animate-spin" style={{ animationDuration: '3s' }} />
                  </div>
                </div>
                <div className="max-w-md flex flex-col gap-3">
                  <h3 className="text-lg font-bold text-white">
                    {isGeneratingPlan ? 'Analizando Plano con Gemini' : 'Optimizando Espacio con Gemini'}
                  </h3>
                  <div className="w-64 h-1.5 bg-white/10 rounded-full overflow-hidden mx-auto">
                    <div className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-amber-400 rounded-full animate-loading-bar" />
                  </div>
                  <p className="text-xs font-semibold text-sky-300 font-mono">
                    {isGeneratingPlan ? generationSteps[optimizationStep] : optimizationSteps[optimizationStep]}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Modelo activo: <span className="text-gray-200 font-mono">{aiModel}</span>
                  </p>
                </div>
              </div>
            )}

            <CanvasWrapper
              rooms={rooms}
              doors={doors}
              items={items}
              onUpdateItems={setItems}
              onUpdateRooms={setRooms}
              onUpdateDoors={setDoors}
              bgImageUrl={bgImageUrl}
              selectedItemId={selectedItemId}
              onSelectItem={setSelectedItemId}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
