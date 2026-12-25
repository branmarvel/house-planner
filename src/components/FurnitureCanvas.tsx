'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Stage, Layer, Rect, Image as KonvaImage, Text, Group, Line } from 'react-konva';
import { Trash2, RotateCw, MousePointer, Ruler, Plus, HelpCircle } from 'lucide-react';

interface Room {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  length: number;
  rotation?: number;
}

interface DoorWindow {
  id: string;
  type: 'door' | 'window';
  x: number;
  y: number;
  width: number;
  isVertical: boolean;
}

interface FurnitureItem {
  id: string;
  name: string;
  width: number;
  length: number;
  x: number;
  y: number;
  rotation: number;
  color: string;
}

interface FurnitureCanvasProps {
  rooms: Room[];
  doors: DoorWindow[];
  items: FurnitureItem[];
  onUpdateItems: (items: FurnitureItem[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateDoors: (doors: DoorWindow[]) => void;
  bgImageUrl: string | null;
  selectedItemId: string | null;
  onSelectItem: (id: string | null) => void;
}

export default function FurnitureCanvas({
  rooms,
  doors,
  items,
  onUpdateItems,
  onUpdateRooms,
  onUpdateDoors,
  bgImageUrl,
  selectedItemId,
  onSelectItem,
}: FurnitureCanvasProps) {
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 600, height: 450 });

  const [activePopover, setActivePopover] = useState<'room' | 'opening' | 'furniture' | null>(null);
  
  // States for Quick Room Add
  const [quickRoomName, setQuickRoomName] = useState('Dormitorio');
  const [quickRoomWidth, setQuickRoomWidth] = useState(3.0);
  const [quickRoomLength, setQuickRoomLength] = useState(4.0);

  // States for Quick Door Add
  const [quickDoorType, setQuickDoorType] = useState<'door' | 'window'>('door');
  const [quickDoorWidth, setQuickDoorWidth] = useState(0.9);
  const [quickDoorIsVertical, setQuickDoorIsVertical] = useState(false);

  // Ruler state
  const [isRulerActive, setIsRulerActive] = useState(false);
  const [rulerStart, setRulerStart] = useState<{ x: number; y: number } | null>(null);
  const [rulerEnd, setRulerEnd] = useState<{ x: number; y: number } | null>(null);

  // Handle click outside to close popovers
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.relative')) {
        setActivePopover(null);
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  // Compute bounding box of all rooms
  const maxX = rooms.length > 0 ? Math.max(...rooms.map((r) => r.x + r.width)) : 10;
  const maxY = rooms.length > 0 ? Math.max(...rooms.map((r) => r.y + r.length)) : 10;

  // Enforce a minimum global size so it doesn't zoom in too much on tiny rooms
  const houseWidth = Math.max(maxX, 5);
  const houseLength = Math.max(maxY, 5);

  const [scale, setScale] = useState(40);

  // Load background image
  useEffect(() => {
    if (!bgImageUrl) {
      return;
    }
    let active = true;
    const img = new window.Image();
    img.src = bgImageUrl;
    img.onload = () => {
      if (active) setBgImage(img);
    };
    return () => {
      active = false;
      setBgImage(null);
    };
  }, [bgImageUrl]);

  // Handle window resizing and adjust scale
  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const width = containerRef.current.offsetWidth;
      const height = containerRef.current.offsetHeight || 500;
      setCanvasSize({ width, height });

      const margin = 80;
      const scaleX = (width - margin) / houseWidth;
      const scaleY = (height - margin) / houseLength;
      setScale(Math.min(scaleX, scaleY, 150)); // cap zoom
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [houseWidth, houseLength]);

  const offsetX = (canvasSize.width - houseWidth * scale) / 2;
  const offsetY = (canvasSize.height - houseLength * scale) / 2;

  // Handle item dragging
  const handleDragEnd = (id: string, e: { target: { x: () => number; y: () => number } }) => {
    const node = e.target;
    const newX = (node.x() - offsetX) / scale;
    const newY = (node.y() - offsetY) / scale;

    const updated = items.map((item) => {
      if (item.id === id) {
        return { ...item, x: newX, y: newY };
      }
      return item;
    });

    onUpdateItems(updated);
  };

  // Handle room dragging
  const handleRoomDragEnd = (id: string, e: { target: { x: () => number; y: () => number } }) => {
    const node = e.target;
    const newX = (node.x() - offsetX) / scale;
    const newY = (node.y() - offsetY) / scale;

    const updated = rooms.map((room) => {
      if (room.id === id) {
        return {
          ...room,
          x: Math.round(newX * 100) / 100,
          y: Math.round(newY * 100) / 100,
        };
      }
      return room;
    });

    onUpdateRooms(updated);
  };

  // Handle door dragging
  const handleDoorDragEnd = (id: string, e: { target: { x: () => number; y: () => number } }) => {
    const node = e.target;
    const newX = (node.x() - offsetX) / scale;
    const newY = (node.y() - offsetY) / scale;

    const updated = doors.map((door) => {
      if (door.id === id) {
        return {
          ...door,
          x: Math.round(newX * 100) / 100,
          y: Math.round(newY * 100) / 100,
        };
      }
      return door;
    });

    onUpdateDoors(updated);
  };

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedItemId) return;
      const activeElement = document.activeElement;
      if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) return;

      if (e.key.toLowerCase() === 'r') {
        if (selectedItemId.startsWith('room-')) {
          const updated = rooms.map((room) => {
            if (room.id === selectedItemId) {
              return { ...room, rotation: ((room.rotation || 0) + 15) % 360 };
            }
            return room;
          });
          onUpdateRooms(updated);
        } else if (selectedItemId.startsWith('door-') || selectedItemId.startsWith('window-')) {
          const updated = doors.map((door) => {
            if (door.id === selectedItemId) {
              return { ...door, isVertical: !door.isVertical };
            }
            return door;
          });
          onUpdateDoors(updated);
        } else {
          const updated = items.map((item) => {
            if (item.id === selectedItemId) {
              return { ...item, rotation: (item.rotation + 15) % 360 };
            }
            return item;
          });
          onUpdateItems(updated);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedItemId.startsWith('room-')) {
          const updated = rooms.filter((room) => room.id !== selectedItemId);
          onUpdateRooms(updated);
          onSelectItem(null);
        } else if (selectedItemId.startsWith('door-') || selectedItemId.startsWith('window-')) {
          const updated = doors.filter((door) => door.id !== selectedItemId);
          onUpdateDoors(updated);
          onSelectItem(null);
        } else {
          const updated = items.filter((item) => item.id !== selectedItemId);
          onUpdateItems(updated);
          onSelectItem(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, items, rooms, doors, onUpdateItems, onUpdateRooms, onUpdateDoors, onSelectItem]);

  const rotateSelectedItem = (id: string) => {
    if (id.startsWith('room-')) {
      const updated = rooms.map((room) => {
        if (room.id === id) {
          return { ...room, rotation: ((room.rotation || 0) + 15) % 360 };
        }
        return room;
      });
      onUpdateRooms(updated);
    } else if (id.startsWith('door-') || id.startsWith('window-')) {
      const updated = doors.map((door) => {
        if (door.id === id) {
          return { ...door, isVertical: !door.isVertical };
        }
        return door;
      });
      onUpdateDoors(updated);
    } else {
      const updated = items.map((item) => {
        if (item.id === id) {
          return { ...item, rotation: (item.rotation + 15) % 360 };
        }
        return item;
      });
      onUpdateItems(updated);
    }
  };

  const deleteSelectedItem = (id: string) => {
    if (id.startsWith('room-')) {
      const updated = rooms.filter((room) => room.id !== id);
      onUpdateRooms(updated);
      onSelectItem(null);
    } else if (id.startsWith('door-') || id.startsWith('window-')) {
      const updated = doors.filter((door) => door.id !== id);
      onUpdateDoors(updated);
      onSelectItem(null);
    } else {
      const updated = items.filter((item) => item.id !== id);
      onUpdateItems(updated);
      onSelectItem(null);
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center select-none relative" ref={containerRef}>
      {/* Floating Toolbar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 bg-black/85 backdrop-blur-md border border-white/10 px-4 py-2 rounded-2xl shadow-[0_15px_30px_rgba(0,0,0,0.6)]">
        {/* Pointer Mode */}
        <button
          onClick={() => {
            setIsRulerActive(false);
            setRulerStart(null);
            setRulerEnd(null);
          }}
          title="Modo Selección"
          className={`p-2 rounded-xl border transition-all ${
            !isRulerActive
              ? 'bg-sky-500 border-sky-400/50 text-slate-950 shadow-[0_0_12px_rgba(14,165,233,0.35)]'
              : 'bg-transparent border-transparent text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <MousePointer className="w-4 h-4" />
        </button>

        {/* Ruler Mode */}
        <button
          onClick={() => {
            setIsRulerActive(true);
            onSelectItem(null); // deselect in ruler mode
          }}
          title="Regla de Medición"
          className={`p-2 rounded-xl border transition-all ${
            isRulerActive
              ? 'bg-amber-500 border-amber-400/50 text-slate-950 shadow-[0_0_12px_rgba(245,158,11,0.35)]'
              : 'bg-transparent border-transparent text-gray-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Ruler className="w-4 h-4" />
        </button>

        <span className="text-white/15 h-6 w-px mx-1 block" />

        {/* Quick Add Room Popover Button */}
        <div className="relative">
          <button
            onClick={() => setActivePopover(activePopover === 'room' ? null : 'room')}
            className={`flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl transition-all ${
              activePopover === 'room'
                ? 'bg-sky-950/80 border border-sky-500/40 text-sky-300'
                : 'hover:bg-white/5 text-gray-300 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Habitación
          </button>
          
          {activePopover === 'room' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-64 bg-neutral-950 border border-white/10 rounded-2xl p-4 shadow-2xl z-50 flex flex-col gap-3 animate-fade-in text-left">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Nueva Habitación</span>
              <div className="flex flex-col gap-2">
                <select
                  value={quickRoomName}
                  onChange={(e) => setQuickRoomName(e.target.value)}
                  className="w-full px-2 py-1.5 bg-black border border-white/10 rounded-lg text-xs text-white"
                >
                  {['Dormitorio', 'Cocina', 'Baño', 'Sala de Estar', 'Comedor', 'Pasillo', 'Oficina'].map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-gray-500">Ancho (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      value={quickRoomWidth}
                      onChange={(e) => setQuickRoomWidth(Number(e.target.value) || 0.5)}
                      className="w-full px-2 py-1 bg-black border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500">Largo (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      value={quickRoomLength}
                      onChange={(e) => setQuickRoomLength(Number(e.target.value) || 0.5)}
                      className="w-full px-2 py-1 bg-black border border-white/10 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>
                <button
                  onClick={() => {
                    const newRoom = {
                      id: `room-${Date.now()}`,
                      name: quickRoomName,
                      width: quickRoomWidth,
                      length: quickRoomLength,
                      x: 1.5,
                      y: 1.5,
                      rotation: 0,
                    };
                    onUpdateRooms([...rooms, newRoom]);
                    onSelectItem(newRoom.id);
                    setActivePopover(null);
                  }}
                  className="w-full py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950"
                >
                  Agregar
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Quick Add Door/Window Popover Button */}
        <div className="relative">
          <button
            onClick={() => setActivePopover(activePopover === 'opening' ? null : 'opening')}
            className={`flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl transition-all ${
              activePopover === 'opening'
                ? 'bg-sky-950/80 border border-sky-500/40 text-sky-300'
                : 'hover:bg-white/5 text-gray-300 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Abertura
          </button>

          {activePopover === 'opening' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-64 bg-neutral-950 border border-white/10 rounded-2xl p-4 shadow-2xl z-50 flex flex-col gap-3 animate-fade-in text-left">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Nueva Abertura</span>
              <div className="flex gap-2">
                <button
                  onClick={() => setQuickDoorType('door')}
                  className={`flex-1 py-1 rounded-lg text-[10px] border font-semibold ${
                    quickDoorType === 'door' ? 'bg-amber-500/20 border-amber-500 text-amber-300' : 'bg-black border-white/10 text-gray-400'
                  }`}
                >
                  Puerta
                </button>
                <button
                  onClick={() => setQuickDoorType('window')}
                  className={`flex-1 py-1 rounded-lg text-[10px] border font-semibold ${
                    quickDoorType === 'window' ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-black border-white/10 text-gray-400'
                  }`}
                >
                  Ventana
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-gray-500">Ancho (m)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    value={quickDoorWidth}
                    onChange={(e) => setQuickDoorWidth(Number(e.target.value) || 0.2)}
                    className="w-full px-2 py-1 bg-black border border-white/10 rounded-lg text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-gray-500">Orientación</label>
                  <select
                    value={quickDoorIsVertical ? 'true' : 'false'}
                    onChange={(e) => setQuickDoorIsVertical(e.target.value === 'true')}
                    className="w-full px-2 py-1 bg-black border border-white/10 rounded-lg text-xs text-white"
                  >
                    <option value="false">Horizontal</option>
                    <option value="true">Vertical</option>
                  </select>
                </div>
              </div>
              <button
                onClick={() => {
                  const newDoor = {
                    id: `${quickDoorType}-${Date.now()}`,
                    type: quickDoorType,
                    width: quickDoorWidth,
                    isVertical: quickDoorIsVertical,
                    x: 2.0,
                    y: 2.0,
                  };
                  onUpdateDoors([...doors, newDoor]);
                  onSelectItem(newDoor.id);
                  setActivePopover(null);
                }}
                className="w-full py-1.5 bg-sky-500 hover:bg-sky-400 rounded-lg text-xs font-semibold text-slate-950"
              >
                Agregar
              </button>
            </div>
          )}
        </div>

        {/* Quick Add Furniture Popover Button */}
        <div className="relative">
          <button
            onClick={() => setActivePopover(activePopover === 'furniture' ? null : 'furniture')}
            className={`flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl transition-all ${
              activePopover === 'furniture'
                ? 'bg-sky-950/80 border border-sky-500/40 text-sky-300'
                : 'hover:bg-white/5 text-gray-300 hover:text-white'
            }`}
          >
            <Plus className="w-3.5 h-3.5" /> Mueble
          </button>

          {activePopover === 'furniture' && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 w-64 bg-neutral-950 border border-white/10 rounded-2xl p-4 shadow-2xl z-50 flex flex-col gap-3 animate-fade-in text-left">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Agregar Mueble Básico</span>
              <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {[
                  { name: 'Cama Matrimonial', width: 2.0, length: 2.0, color: '#4b5563' },
                  { name: 'Mesa de Comedor', width: 1.5, length: 1.0, color: '#8b5e34' },
                  { name: 'Silla', width: 0.5, length: 0.5, color: '#6b4423' },
                  { name: 'Sofá Grande', width: 2.0, length: 0.9, color: '#2f6f5e' },
                  { name: 'Mesa de Noche', width: 0.5, length: 0.5, color: '#475569' },
                  { name: 'Armario/Clóset', width: 1.8, length: 0.6, color: '#6b4423' },
                ].map((preset, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      let startX = 1.0;
                      let startY = 1.0;
                      if (rooms.length > 0) {
                        startX = rooms[0].x + (rooms[0].width - preset.width) / 2;
                        startY = rooms[0].y + (rooms[0].length - preset.length) / 2;
                      }
                      const newItem = {
                        id: `item-${Date.now()}`,
                        name: preset.name,
                        width: preset.width,
                        length: preset.length,
                        x: startX,
                        y: startY,
                        rotation: 0,
                        color: preset.color,
                      };
                      onUpdateItems([...items, newItem]);
                      onSelectItem(newItem.id);
                      setActivePopover(null);
                    }}
                    className="p-2 bg-black hover:bg-white/5 border border-white/5 rounded-lg text-[10px] text-left text-gray-300 truncate"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <span className="text-white/15 h-6 w-px mx-1 block" />

        {/* Clear Canvas Action */}
        <button
          onClick={() => {
            if (confirm('¿Estás seguro de que querés limpiar todo el plano?')) {
              onUpdateRooms([]);
              onUpdateDoors([]);
              onUpdateItems([]);
              onSelectItem(null);
            }
          }}
          title="Limpiar Plano Completo"
          className="p-2 rounded-xl text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Helper Tooltip for Ruler Mode */}
      {isRulerActive && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-amber-950/90 border border-amber-500/40 text-amber-200 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-lg animate-bounce">
          <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Modo Regla: Hacé clic y arrastrá para medir distancias.</span>
        </div>
      )}

      {selectedItemId && (
        <div className="flex gap-3 mb-3 mt-16 bg-black/75 border border-border-color px-4 py-2 rounded-full text-white text-xs shadow-xl animate-fade-in z-20">
          <span className="font-semibold text-gray-300">
            {items.find((i) => i.id === selectedItemId)?.name ||
             rooms.find((r) => r.id === selectedItemId)?.name ||
             (doors.find((d) => d.id === selectedItemId)?.type === 'door' ? 'Puerta' : 'Ventana')}:
          </span>
          <button
            onClick={() => rotateSelectedItem(selectedItemId)}
            className="flex items-center gap-1 hover:text-primary-accent transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" /> Rotar (R)
          </button>
          <span className="text-gray-600">|</span>
          <button
            onClick={() => deleteSelectedItem(selectedItemId)}
            className="flex items-center gap-1 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Borrar (Supr)
          </button>
        </div>
      )}

      {/* Container spacing when no element selected but toolbar is open */}
      {!selectedItemId && <div className="h-14" />}

      <div className="border border-border-color rounded-2xl bg-black/60 overflow-hidden relative shadow-2xl mt-4">
        <Stage
          width={canvasSize.width}
          height={canvasSize.height}
          onMouseDown={(e) => {
            if (isRulerActive) {
              const stage = e.target.getStage();
              if (stage) {
                const pointer = stage.getPointerPosition();
                if (pointer) {
                  const xMeters = (pointer.x - offsetX) / scale;
                  const yMeters = (pointer.y - offsetY) / scale;
                  setRulerStart({ x: xMeters, y: yMeters });
                  setRulerEnd({ x: xMeters, y: yMeters });
                }
              }
            } else {
              if (e.target === e.target.getStage()) onSelectItem(null);
            }
          }}
          onMouseMove={(e) => {
            if (isRulerActive && rulerStart) {
              const stage = e.target.getStage();
              if (stage) {
                const pointer = stage.getPointerPosition();
                if (pointer) {
                  const xMeters = (pointer.x - offsetX) / scale;
                  const yMeters = (pointer.y - offsetY) / scale;
                  setRulerEnd({ x: xMeters, y: yMeters });
                }
              }
            }
          }}
          onClick={(e) => {
            if (isRulerActive) {
              e.cancelBubble = true;
            } else if (e.target === e.target.getStage()) {
              onSelectItem(null);
            }
          }}
        >
          <Layer>
            {/* Background image covering the house bounding box */}
            {bgImage && (
              <KonvaImage
                image={bgImage}
                x={offsetX}
                y={offsetY}
                width={houseWidth * scale}
                height={houseLength * scale}
                opacity={0.3}
              />
            )}

            {/* Rooms */}
            {rooms.map((room) => {
              const isSelected = room.id === selectedItemId;
              const rWidth = room.width * scale;
              const rHeight = room.length * scale;
              return (
                <Group
                  key={room.id}
                  x={offsetX + room.x * scale}
                  y={offsetY + room.y * scale}
                  draggable={!isRulerActive}
                  onDragEnd={(e) => handleRoomDragEnd(room.id, e)}
                  onClick={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(room.id);
                  }}
                  onTap={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(room.id);
                  }}
                  onMouseEnter={(e) => {
                    if (isRulerActive) return;
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = 'move';
                  }}
                  onMouseLeave={(e) => {
                    if (isRulerActive) return;
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = 'default';
                  }}
                >
                  <Group
                    rotation={room.rotation || 0}
                    offsetX={rWidth / 2}
                    offsetY={rHeight / 2}
                    x={rWidth / 2}
                    y={rHeight / 2}
                  >
                    <Rect
                      width={rWidth}
                      height={rHeight}
                      fill="#111a28"
                      stroke={isSelected ? '#ffffff' : '#38bdf8'}
                      strokeWidth={isSelected ? 3 : 2}
                      opacity={isSelected ? 0.95 : 0.8}
                      cornerRadius={4}
                      shadowColor={isSelected ? '#38bdf8' : '#000000'}
                      shadowBlur={isSelected ? 15 : 4}
                      shadowOpacity={isSelected ? 0.8 : 0.3}
                    />
                    <Text
                      text={`${room.name}\n${room.width.toFixed(2)}m × ${room.length.toFixed(2)}m\n(${(room.width * room.length).toFixed(1)} m²)`}
                      width={rWidth}
                      height={rHeight}
                      align="center"
                      verticalAlign="middle"
                      fill={isSelected ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.4)'}
                      fontSize={Math.max(10, Math.min(14, scale / 3.5))}
                      fontFamily="Outfit"
                      fontStyle="bold"
                      lineHeight={1.4}
                    />
                  </Group>
                </Group>
              );
            })}

            {/* Doors & Windows */}
            {doors.map((door) => {
              const isSelected = door.id === selectedItemId;
              const doorW = door.isVertical ? 4 : door.width * scale;
              const doorH = door.isVertical ? door.width * scale : 4;
              return (
                <Group
                  key={door.id}
                  x={offsetX + door.x * scale}
                  y={offsetY + door.y * scale}
                  draggable={!isRulerActive}
                  onDragEnd={(e) => handleDoorDragEnd(door.id, e)}
                  onClick={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(door.id);
                  }}
                  onTap={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(door.id);
                  }}
                  onMouseEnter={(e) => {
                    if (isRulerActive) return;
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = 'move';
                  }}
                  onMouseLeave={(e) => {
                    if (isRulerActive) return;
                    const stage = e.target.getStage();
                    if (stage) stage.container().style.cursor = 'default';
                  }}
                >
                  <Rect
                    x={door.isVertical ? -2 : 0}
                    y={door.isVertical ? 0 : -2}
                    width={doorW}
                    height={doorH}
                    fill={door.type === 'door' ? '#f59e0b' : '#7dd3fc'} // Amber for doors, Sky glass for windows
                    stroke={isSelected ? '#ffffff' : 'transparent'}
                    strokeWidth={isSelected ? 1.5 : 0}
                    opacity={isSelected ? 1.0 : 0.9}
                    shadowColor={isSelected ? (door.type === 'door' ? '#f59e0b' : '#7dd3fc') : '#000000'}
                    shadowBlur={isSelected ? 10 : 0}
                    shadowOpacity={isSelected ? 0.8 : 0}
                  />
                </Group>
              );
            })}

            {/* Furniture Items */}
            {items.map((item) => {
              const isSelected = item.id === selectedItemId;
              const wPixels = item.width * scale;
              const lPixels = item.length * scale;

              return (
                <Group
                  key={item.id}
                  x={offsetX + item.x * scale}
                  y={offsetY + item.y * scale}
                  draggable={!isRulerActive}
                  onDragEnd={(e) => handleDragEnd(item.id, e)}
                  onClick={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(item.id);
                  }}
                  onTap={(e) => {
                    if (isRulerActive) return;
                    e.cancelBubble = true;
                    onSelectItem(item.id);
                  }}
                >
                  <Group
                    rotation={item.rotation}
                    offsetX={wPixels / 2}
                    offsetY={lPixels / 2}
                    x={wPixels / 2}
                    y={lPixels / 2}
                  >
                    <Rect
                      width={wPixels}
                      height={lPixels}
                      fill={item.color}
                      stroke={isSelected ? '#ffffff' : 'rgba(255, 255, 255, 0.22)'}
                      strokeWidth={isSelected ? 2.5 : 1}
                      cornerRadius={4}
                      opacity={isSelected ? 0.95 : 0.8}
                      shadowColor={isSelected ? '#38bdf8' : '#000000'}
                      shadowBlur={isSelected ? 15 : 6}
                      shadowOpacity={isSelected ? 0.8 : 0.3}
                    />
                    <Text
                      text={`${item.name}\n${item.width}x${item.length}m`}
                      width={wPixels}
                      height={lPixels}
                      align="center"
                      verticalAlign="middle"
                      fontSize={Math.max(8, scale / 8)}
                      fontFamily="Outfit"
                      fill="#ffffff"
                      fontStyle="bold"
                    />
                  </Group>
                </Group>
              );
            })}

            {/* Ruler Line & Labels */}
            {rulerStart && rulerEnd && (
              <Group>
                <Line
                  points={[
                    offsetX + rulerStart.x * scale,
                    offsetY + rulerStart.y * scale,
                    offsetX + rulerEnd.x * scale,
                    offsetY + rulerEnd.y * scale,
                  ]}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dash={[6, 4]}
                />
                <Line
                  points={[
                    offsetX + rulerStart.x * scale - 6,
                    offsetY + rulerStart.y * scale,
                    offsetX + rulerStart.x * scale + 6,
                    offsetY + rulerStart.y * scale,
                  ]}
                  stroke="#f59e0b"
                  strokeWidth={2}
                />
                <Line
                  points={[
                    offsetX + rulerEnd.x * scale - 6,
                    offsetY + rulerEnd.y * scale,
                    offsetX + rulerEnd.x * scale + 6,
                    offsetY + rulerEnd.y * scale,
                  ]}
                  stroke="#f59e0b"
                  strokeWidth={2}
                />
                <Text
                  x={offsetX + ((rulerStart.x + rulerEnd.x) / 2) * scale + 10}
                  y={offsetY + ((rulerStart.y + rulerEnd.y) / 2) * scale - 10}
                  text={`${Math.sqrt(
                    Math.pow(rulerEnd.x - rulerStart.x, 2) +
                    Math.pow(rulerEnd.y - rulerStart.y, 2)
                  ).toFixed(2)} m`}
                  fontSize={14}
                  fontFamily="Outfit"
                  fontStyle="bold"
                  fill="#f59e0b"
                  align="center"
                />
              </Group>
            )}
          </Layer>
        </Stage>

        {/* Info Overlay */}
        <div className="absolute bottom-2 right-4 text-xs font-semibold text-gray-400 bg-black/60 px-2.5 py-1 rounded border border-border-color">
          Escala: {scale.toFixed(0)} px/m | Casa: {houseWidth.toFixed(1)}m × {houseLength.toFixed(1)}m
        </div>
      </div>
    </div>
  );
}
