#!/bin/bash

# Get current script directory
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

echo "=========================================================="
echo "🚀 Iniciando Microservicio Local de FloorplanVLM"
echo "=========================================================="
echo "• Activando entorno virtual..."
source test_venv/bin/activate

echo "• Iniciando servidor FastAPI en http://localhost:8082..."
echo "• (La primera ejecución descargará Qwen2.5-VL y sus adaptadores..."
echo "=========================================================="

python3 floorplan_service/service.py
