'use client';

import React from 'react';
import dynamic from 'next/dynamic';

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

// Load FurnitureCanvas dynamically, bypassing Server-Side Rendering (SSR)
const DynamicFurnitureCanvas = dynamic(
  () => import('./FurnitureCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full max-w-3xl aspect-[4/3] glass-panel rounded-3xl flex flex-col justify-center items-center text-center p-8 animate-pulse">
        <p className="text-sm text-gray-400">Cargando lienzo interactivo 2D...</p>
      </div>
    ),
  }
);

export default function CanvasWrapper(props: FurnitureCanvasProps) {
  return <DynamicFurnitureCanvas {...props} />;
}
