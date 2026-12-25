'use client';

import React, { useState } from 'react';
import { Plus, Trash2, Armchair, DoorOpen, Home } from 'lucide-react';

export interface BasePreset {
  name: string;
  width: number;
  length: number;
  color: string;
  isCustom?: boolean;
}

export const DEFAULT_PRESETS: BasePreset[] = [
  { name: 'Cama Matrimonial', width: 1.8, length: 2.0, color: '#4b5563' },
  { name: 'Mesa de Comedor', width: 1.6, length: 0.95, color: '#8b5e34' },
  { name: 'Sofá 3 Plazas', width: 2.2, length: 0.9, color: '#2f6f5e' },
  { name: 'Escritorio', width: 1.4, length: 0.7, color: '#8b5e34' },
  { name: 'Mesa de Noche', width: 0.5, length: 0.45, color: '#475569' },
  { name: 'Armario / Clóset', width: 1.8, length: 0.6, color: '#6b4423' },
];

interface BuildPanelProps {
  customPresets: BasePreset[];
  itemsCount: number;
  onAddRoom: (name: string, width: number, length: number) => void;
  onAddDoor: (type: 'door' | 'window', width: number, isVertical: boolean) => void;
  onAddPreset: (preset: BasePreset) => void;
  onCreateCustomPreset: (preset: BasePreset) => void;
  onDeleteCustomPreset: (name: string) => void;
  onClearAllItems: () => void;
}

export default function BuildPanel({
  customPresets,
  itemsCount,
  onAddRoom,
  onAddDoor,
  onAddPreset,
  onCreateCustomPreset,
  onDeleteCustomPreset,
  onClearAllItems,
}: BuildPanelProps) {
  const [roomName, setRoomName] = useState('Dormitorio');
  const [roomW, setRoomW] = useState(3.5);
  const [roomL, setRoomL] = useState(4.0);

  const [doorType, setDoorType] = useState<'door' | 'window'>('door');
  const [doorW, setDoorW] = useState(0.9);
  const [doorVert, setDoorVert] = useState(false);

  const [presetName, setPresetName] = useState('');
  const [presetW, setPresetW] = useState(1.0);
  const [presetL, setPresetL] = useState(1.0);
  const [presetColor, setPresetColor] = useState('#3b82a6');

  const handleRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;
    onAddRoom(roomName.trim(), roomW || 3, roomL || 3);
  };

  const handleDoorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddDoor(doorType, doorW || 0.9, doorVert);
  };

  const handlePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    onCreateCustomPreset({
      name: presetName.trim(),
      width: presetW || 1,
      length: presetL || 1,
      color: presetColor,
      isCustom: true,
    });
    setPresetName('');
    setPresetW(1.0);
    setPresetL(1.0);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Furniture Presets */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2.5">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-semibold text-xs text-white flex items-center gap-1.5">
            <Armchair className="w-3.5 h-3.5 text-primary-accent" /> Muebles Rápidos
          </span>
          {itemsCount > 0 && (
            <button
              type="button"
              onClick={onClearAllItems}
              className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Vaciar ({itemsCount})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
          {[...DEFAULT_PRESETS, ...customPresets].map((preset, index) => (
            <div key={`${preset.name}-${index}`} className="relative group/preset">
              <button
                type="button"
                onClick={() => onAddPreset(preset)}
                className="w-full px-2.5 py-2 bg-white/5 hover:bg-white/10 border border-border-color rounded-xl text-[11px] text-left text-gray-200 font-medium transition-all flex flex-col gap-0.5 cursor-pointer"
              >
                <span className="truncate pr-3">{preset.name}</span>
                <span className="text-[10px] text-gray-400 font-normal">
                  {preset.width}m × {preset.length}m
                </span>
              </button>
              {preset.isCustom && (
                <button
                  type="button"
                  onClick={() => onDeleteCustomPreset(preset.name)}
                  className="absolute top-1 right-1 p-1 bg-black/70 rounded text-rose-400 hover:text-rose-300 opacity-0 group-hover/preset:opacity-100 transition-opacity cursor-pointer"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handlePresetSubmit} className="pt-2 border-t border-white/5 flex flex-col gap-1.5">
          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Mueble Personalizado</span>
          <input
            type="text"
            placeholder="Nombre (ej: Nevera)"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white focus:outline-none focus:border-primary-accent"
          />
          <div className="flex gap-1.5 items-center">
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={presetW || ''}
              onChange={(e) => setPresetW(Number(e.target.value) || 0)}
              placeholder="Ancho"
              className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={presetL || ''}
              onChange={(e) => setPresetL(Number(e.target.value) || 0)}
              placeholder="Largo"
              className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
            <input
              type="color"
              value={presetColor}
              onChange={(e) => setPresetColor(e.target.value)}
              className="w-7 h-7 bg-transparent border border-border-color rounded cursor-pointer shrink-0"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>

      {/* Add Room */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2">
        <span className="font-semibold text-xs text-white flex items-center gap-1.5 border-b border-white/10 pb-2">
          <Home className="w-3.5 h-3.5 text-primary-accent" /> Agregar Habitación
        </span>
        <form onSubmit={handleRoomSubmit} className="flex flex-col gap-2">
          <select
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            className="w-full px-2.5 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white cursor-pointer"
          >
            {['Dormitorio', 'Cocina', 'Baño', 'Sala de Estar', 'Comedor', 'Pasillo', 'Lavadero', 'Despacho', 'Terraza'].map((n) => (
              <option key={n} value={n} className="bg-neutral-900">
                {n}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="number"
              step="0.1"
              min="0.5"
              value={roomW || ''}
              onChange={(e) => setRoomW(Number(e.target.value) || 0)}
              placeholder="Ancho m"
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
            <input
              type="number"
              step="0.1"
              min="0.5"
              value={roomL || ''}
              onChange={(e) => setRoomL(Number(e.target.value) || 0)}
              placeholder="Largo m"
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
            <button
              type="submit"
              className="py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950 cursor-pointer"
            >
              + Añadir
            </button>
          </div>
        </form>
      </div>

      {/* Add Door / Window */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-col gap-2">
        <span className="font-semibold text-xs text-white flex items-center gap-1.5 border-b border-white/10 pb-2">
          <DoorOpen className="w-3.5 h-3.5 text-primary-accent" /> Agregar Puerta / Ventana
        </span>
        <form onSubmit={handleDoorSubmit} className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setDoorType('door')}
              className={`py-1.5 rounded-lg text-xs border font-semibold cursor-pointer ${
                doorType === 'door'
                  ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                  : 'bg-black/30 border-border-color text-gray-400'
              }`}
            >
              Puerta
            </button>
            <button
              type="button"
              onClick={() => setDoorType('window')}
              className={`py-1.5 rounded-lg text-xs border font-semibold cursor-pointer ${
                doorType === 'window'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : 'bg-black/30 border-border-color text-gray-400'
              }`}
            >
              Ventana
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="number"
              step="0.1"
              min="0.2"
              value={doorW}
              onChange={(e) => setDoorW(Number(e.target.value) || 0.2)}
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
            <select
              value={doorVert ? 'true' : 'false'}
              onChange={(e) => setDoorVert(e.target.value === 'true')}
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white cursor-pointer"
            >
              <option value="false" className="bg-neutral-900">Horiz.</option>
              <option value="true" className="bg-neutral-900">Vert.</option>
            </select>
            <button
              type="submit"
              className="py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950 cursor-pointer"
            >
              + Añadir
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
