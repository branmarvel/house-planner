'use client';

import React from 'react';
import { Edit3, Trash2, X } from 'lucide-react';
import type { DoorWindowInput, FurnitureInput, RoomInput } from '@/lib/floorplan-types';

interface InspectorPanelProps {
  selectedItem: FurnitureInput | null;
  selectedRoom: RoomInput | null;
  selectedDoor: DoorWindowInput | null;
  onClose: () => void;
  onUpdateItem: (field: keyof FurnitureInput, value: string | number) => void;
  onDeleteItem: (id: string) => void;
  onUpdateRoom: (field: keyof RoomInput, value: string | number) => void;
  onDeleteRoom: (id: string) => void;
  onUpdateDoor: (field: keyof DoorWindowInput, value: string | number | boolean) => void;
  onDeleteDoor: (id: string) => void;
}

export default function InspectorPanel({
  selectedItem,
  selectedRoom,
  selectedDoor,
  onClose,
  onUpdateItem,
  onDeleteItem,
  onUpdateRoom,
  onDeleteRoom,
  onUpdateDoor,
  onDeleteDoor,
}: InspectorPanelProps) {
  if (!selectedItem && !selectedRoom && !selectedDoor) return null;

  return (
    <div className="glass-panel rounded-2xl p-3.5 border border-primary-accent/50 flex flex-col gap-2.5 animate-fade-in">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
          <Edit3 className="w-3.5 h-3.5 text-primary-accent" />
          {selectedItem ? 'Editar Mueble' : selectedRoom ? 'Editar Habitación' : 'Editar Abertura'}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-white p-0.5 cursor-pointer"
          aria-label="Cerrar inspector"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {selectedItem && (
        <div className="flex flex-col gap-2">
          <input
            type="text"
            value={selectedItem.name}
            onChange={(e) => onUpdateItem('name', e.target.value)}
            className="w-full px-2.5 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white focus:outline-none focus:border-primary-accent"
          />
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className="block text-[10px] text-gray-400 mb-0.5">Ancho (m)</label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={selectedItem.width}
                onChange={(e) => onUpdateItem('width', Number(e.target.value) || 0.2)}
                className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-gray-400 mb-0.5">Largo (m)</label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={selectedItem.length}
                onChange={(e) => onUpdateItem('length', Number(e.target.value) || 0.2)}
                className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-gray-400 mb-0.5">Rot (°)</label>
              <button
                type="button"
                onClick={() => onUpdateItem('rotation', ((selectedItem.rotation || 0) + 90) % 360)}
                className="w-full py-1 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 rounded-lg text-xs font-semibold text-sky-200 cursor-pointer"
              >
                {selectedItem.rotation || 0}° +90°
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex gap-1 flex-wrap">
              {['#8b5e34', '#6b4423', '#2f6f5e', '#475569', '#3b82a6', '#4b5563'].map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onUpdateItem('color', col)}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    selectedItem.color === col ? 'border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => onDeleteItem(selectedItem.id)}
              className="px-2.5 py-1 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-600/30 text-rose-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" /> Borrar
            </button>
          </div>
        </div>
      )}

      {selectedRoom && (
        <div className="flex flex-col gap-2">
          <input
            type="text"
            value={selectedRoom.name}
            onChange={(e) => onUpdateRoom('name', e.target.value)}
            className="w-full px-2.5 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white focus:outline-none focus:border-primary-accent"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="block text-[10px] text-gray-400 mb-0.5">Ancho (m)</label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={selectedRoom.width}
                onChange={(e) => onUpdateRoom('width', Number(e.target.value) || 0.5)}
                className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-gray-400 mb-0.5">Largo (m)</label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={selectedRoom.length}
                onChange={(e) => onUpdateRoom('length', Number(e.target.value) || 0.5)}
                className="w-full px-2 py-1 bg-black/40 border border-border-color rounded-lg text-xs text-white"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDeleteRoom(selectedRoom.id)}
            className="w-full py-1.5 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-600/30 text-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" /> Borrar Habitación
          </button>
        </div>
      )}

      {selectedDoor && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={selectedDoor.type}
              onChange={(e) => onUpdateDoor('type', e.target.value)}
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white cursor-pointer"
            >
              <option value="door" className="bg-neutral-900">Puerta</option>
              <option value="window" className="bg-neutral-900">Ventana</option>
            </select>
            <input
              type="number"
              step="0.1"
              min="0.2"
              value={selectedDoor.width}
              onChange={(e) => onUpdateDoor('width', Number(e.target.value) || 0.2)}
              className="px-2 py-1.5 bg-black/40 border border-border-color rounded-lg text-xs text-white"
            />
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateDoor('isVertical', !selectedDoor.isVertical)}
              className="flex-1 py-1.5 bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-sky-200 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {selectedDoor.isVertical ? 'Vertical → Horizontal' : 'Horizontal → Vertical'}
            </button>
            <button
              type="button"
              onClick={() => onDeleteDoor(selectedDoor.id)}
              className="px-2.5 py-1.5 bg-rose-600/20 border border-rose-600/30 text-rose-200 rounded-lg text-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
