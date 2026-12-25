'use client';

import React, { useState } from 'react';
import { Calculator, Percent, Layers, Square } from 'lucide-react';

interface CeilingCalculatorProps {
  totalArea: number;
}

export default function CeilingCalculator({
  totalArea,
}: CeilingCalculatorProps) {
  const [tileWidth, setTileWidth] = useState<number>(1.2);
  const [tileLength, setTileLength] = useState<number>(0.6);
  const [wastePercent, setWastePercent] = useState<number>(10);

  const tileArea = tileWidth * tileLength;
  const adjustedArea = totalArea * (1 + wastePercent / 100);
  const tilesNeeded = tileArea > 0 ? Math.ceil(adjustedArea / tileArea) : 0;

  return (
    <div className="glass-panel rounded-2xl p-6 flex flex-col gap-5 w-full">
      <div className="flex items-center gap-3 border-b border-border-color pb-3">
        <Calculator className="w-6 h-6 text-primary-accent" />
        <h2 className="text-xl font-bold tracking-tight text-white">Calculador de Techo (Toda la casa)</h2>
      </div>

      {/* Tile Dimensions */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
          Dimensiones de la Lámina (Anime)
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm text-gray-300 mb-1.5">Ancho Lámina (m)</label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              value={tileWidth}
              onChange={(e) => setTileWidth(Number(e.target.value) || 0.1)}
              className="w-full px-3 py-2 bg-black/40 border border-border-color rounded-lg text-white focus:outline-none focus:border-primary-accent transition-colors"
            />
          </div>
          <div>
            <label className="block text-sm text-gray-300 mb-1.5">Largo Lámina (m)</label>
            <input
              type="number"
              step="0.05"
              min="0.1"
              value={tileLength}
              onChange={(e) => setTileLength(Number(e.target.value) || 0.1)}
              className="w-full px-3 py-2 bg-black/40 border border-border-color rounded-lg text-white focus:outline-none focus:border-primary-accent transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Waste Percentage */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
          Desperdicio y Aleros (%)
        </label>
        <div className="flex gap-2">
          {[0, 5, 10, 15, 20].map((pct) => (
            <button
              key={pct}
              onClick={() => setWastePercent(pct)}
              className={`flex-1 py-1.5 rounded-lg text-sm border font-medium transition-all ${
                wastePercent === pct
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300 shadow-[0_0_15px_rgba(14,165,233,0.2)]'
                  : 'bg-black/30 border-border-color text-gray-400 hover:text-white hover:border-gray-500'
              }`}
            >
              {pct}%
            </button>
          ))}
        </div>
      </div>

      {/* Results panel */}
      <div className="mt-2 bg-black/50 border border-border-color rounded-xl p-4 flex flex-col gap-3.5">
        <div className="flex justify-between items-center text-sm border-b border-white/5 pb-2">
          <span className="text-gray-400 flex items-center gap-1.5">
            <Square className="w-4 h-4" /> Área Total Detectada
          </span>
          <span className="text-white font-semibold">{totalArea.toFixed(2)} m²</span>
        </div>
        <div className="flex justify-between items-center text-sm border-b border-white/5 pb-2">
          <span className="text-gray-400 flex items-center gap-1.5">
            <Percent className="w-4 h-4" /> Con Desperdicio
          </span>
          <span className="text-white font-semibold">{adjustedArea.toFixed(2)} m²</span>
        </div>
        <div className="flex justify-between items-center text-sm border-b border-white/5 pb-2">
          <span className="text-gray-400 flex items-center gap-1.5">
            <Layers className="w-4 h-4" /> Área por Lámina
          </span>
          <span className="text-white font-semibold">{tileArea.toFixed(3)} m²</span>
        </div>
        <div className="flex justify-between items-center pt-1.5">
          <span className="text-gray-300 font-medium text-base">Láminas Necesarias</span>
          <span className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-amber-400 drop-shadow-[0_0_15px_rgba(14,165,233,0.25)]">
            {tilesNeeded}
          </span>
        </div>
      </div>
    </div>
  );
}
