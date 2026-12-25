import os
import io
import base64
import json
import logging
from typing import Dict, Any, List
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
import torch
import fitz  # PyMuPDF
from qwen_vl_utils import process_vision_info

# Initialize FastAPI
app = FastAPI(title="Local FloorplanVLM Service")

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

@app.exception_handler(RequestValidationError)
def validation_exception_handler(request, exc):
    logger.error(f"Error de validación de Pydantic: {exc.errors()} | Body: {exc.body}")
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors(), "body": str(exc.body)},
    )

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("floorplan_service")

# Model configurations
BASE_MODEL = "Qwen/Qwen2.5-VL-3B-Instruct"
ADAPTER_MODEL = "mudasir13cs/qwen25-vl-3b-floorplan-grpo"

model = None
processor = None

@app.on_event("startup")
def load_model():
    global model, processor
    logger.info("Cargando procesador y modelo base Qwen2.5-VL-3B-Instruct en CUDA/GPU...")
    try:
        from transformers import Qwen2_5_VLForConditionalGeneration, AutoProcessor
        from peft import PeftModel
        
        processor = AutoProcessor.from_pretrained(BASE_MODEL)
        
        device = "cuda" if torch.cuda.is_available() else "cpu"
        logger.info(f"Dispositivo detectado para inferencia: {device}")
        
        # Load base model — use device_map only with accelerate if available
        # Force direct GPU loading without subprocess to avoid nohup kill issues
        if device == "cuda":
            # Load on CPU first (the model is ~6GB, we have enough RAM)
            base_model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
                BASE_MODEL,
                torch_dtype=torch.float16,
                device_map=None,
                low_cpu_mem_usage=True,
            )
            # Move to GPU — PEFT will inherit the device
            base_model = base_model.to("cuda")
        else:
            base_model = Qwen2_5_VLForConditionalGeneration.from_pretrained(
                BASE_MODEL,
                torch_dtype=torch.float32,
                device_map=None,
            )
        
        logger.info(f"Cargando adaptador LoRA de FloorplanVLM ({ADAPTER_MODEL})...")
        model = PeftModel.from_pretrained(base_model, ADAPTER_MODEL)
        model.eval()
        
        logger.info("¡Modelo cargado de forma exitosa y listo para recibir peticiones!")
    except Exception as e:
        logger.error(f"Error cargando el modelo: {str(e)}", exc_info=True)
        # We don't crash the server start, but we raise errors during request

class PlanFile(BaseModel):
    data: str
    mimeType: str

class ParseRequest(BaseModel):
    planFile: PlanFile

def translate_room_name(label: str) -> str:
    translations = {
        "kitchen": "Cocina",
        "bathroom": "Baño",
        "bedroom": "Dormitorio",
        "livingroom": "Sala de Estar",
        "diningroom": "Comedor",
        "hallway": "Pasillo",
        "corridor": "Pasillo",
        "balcony": "Balcón",
        "terrace": "Terraza",
        "closet": "Clóset",
        "stairs": "Escaleras",
        "garage": "Garaje",
        "entrance": "Entrada",
    }
    return translations.get(label.lower(), label.capitalize())

@app.post("/parse")
def parse_floorplan(payload: ParseRequest):
    global model, processor
    if model is None or processor is None:
        raise HTTPException(
            status_code=503, 
            detail="El modelo local no está cargado. Verifique los logs del servidor."
        )
        
    try:
        # Decode base64 image
        image_bytes = base64.b64decode(payload.planFile.data)
        
        # Handle PDF: convert first page to image
        mime = payload.planFile.mimeType
        if mime and mime == "application/pdf":
            logger.info("Convirtiendo PDF a imagen con PyMuPDF...")
            pdf_doc = fitz.open(stream=image_bytes, filetype="pdf")
            if pdf_doc.page_count == 0:
                raise HTTPException(status_code=400, detail="El PDF está vacío.")
            page = pdf_doc[0]
            # Render first page at 200 DPI as PNG
            pix = page.get_pixmap(dpi=200)
            img_bytes = pix.tobytes("png")
            image = Image.open(io.BytesIO(img_bytes)).convert("RGB")
            pdf_doc.close()
        else:
            image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        
        # Save temporary image for VLM processors that load from disk or file-like object
        # Qwen-VL-utils or processor takes PIL directly
        logger.info("Imagen del plano decodificada correctamente.")
        
        # Format conversation messages for Qwen2.5-VL
        messages = [
            {
                "role": "system",
                "content": "You are a floorplan vectorization assistant. Your task is to detect all walls, rooms, doors, and windows, and return them as a structured JSON object according to the schema."
            },
            {
                "role": "user",
                "content": [
                    {"type": "image", "image": image},
                    {"type": "text", "text": "Vectorize this floor plan into structured JSON with all walls, doors, windows, and rooms."}
                ]
            }
        ]
        
        # Prepare inputs using the standard processor
        text = processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        
        # Handle visual inputs processing
        image_inputs, video_inputs = process_vision_info(messages)
        
        inputs = processor(
            text=[text],
            images=image_inputs,
            videos=video_inputs,
            padding=True,
            return_tensors="pt"
        )
        
        # Move tensors to the model device
        model_device = next(model.parameters()).device
        inputs = {k: v.to(model_device) if hasattr(v, "to") else v for k, v in inputs.items()}
        
        logger.info("Ejecutando inferencia en la GPU...")
        with torch.no_grad():
            generated_ids = model.generate(**inputs, max_new_tokens=4096)
            generated_ids_trimmed = [
                out_ids[len(in_ids) :] for in_ids, out_ids in zip(inputs["input_ids"], generated_ids)
            ]
            output_text = processor.batch_decode(
                generated_ids_trimmed, skip_special_tokens=True, clean_up_tokenization_spaces=False
            )[0]
            
        logger.info("Inferencia completada.")
        logger.debug(f"Respuesta cruda del modelo: {output_text}")
        
        # Extract JSON from output text (handle markdown blocks if present)
        clean_text = output_text.strip()
        if "```json" in clean_text:
            clean_text = clean_text.split("```json")[1].split("```")[0].strip()
        elif "```" in clean_text:
            clean_text = clean_text.split("```")[1].split("```")[0].strip()
            
        try:
            vlm_data = json.loads(clean_text)
        except Exception as json_err:
            logger.error(f"Falla al parsear el JSON de salida de la IA. Contenido obtenido:\n{clean_text}")
            raise HTTPException(
                status_code=500,
                detail=f"El modelo devolvió un texto que no pudo ser interpretado como JSON válido: {str(json_err)}"
            )
            
        # Map VLM data to the frontend schema
        # Coordinates in FloorplanVLM are in a 1024 scale (0 to 1024 along the longest edge).
        # We will map this to a realistic metric canvas scale.
        # Let's assume the longest edge corresponds to 15.0 meters.
        SCALE_FACTOR = 15.0 / 1024.0
        
        rooms = []
        doors = []
        
        # Index walls for lookup
        walls_by_id = {w["id"]: w for w in vlm_data.get("walls", [])}
        
        # Process rooms
        for idx, r in enumerate(vlm_data.get("rooms", [])):
            room_walls = r.get("walls", [])
            
            # Find bounding box of the room based on its walls
            pts_x = []
            pts_y = []
            for w_id in room_walls:
                wall = walls_by_id.get(w_id)
                if wall:
                    pts_x.extend([wall["start"][0], wall["end"][0]])
                    pts_y.extend([wall["start"][1], wall["end"][1]])
            
            if pts_x and pts_y:
                min_x, max_x = min(pts_x), max(pts_x)
                min_y, max_y = min(pts_y), max(pts_y)
                
                width = (max_x - min_x) * SCALE_FACTOR
                length = (max_y - min_y) * SCALE_FACTOR
                
                # Minimum realistic sizes (sanity check)
                width = max(width, 1.0)
                length = max(length, 1.0)
                
                rooms.append({
                    "id": f"room-{idx}",
                    "name": translate_room_name(r.get("label", "Habitación")),
                    "x": min_x * SCALE_FACTOR,
                    "y": min_y * SCALE_FACTOR,
                    "width": round(width, 2),
                    "length": round(length, 2)
                })
        
        # Process openings (doors/windows) from walls
        opening_idx = 0
        for wall in vlm_data.get("walls", []):
            start = wall.get("start", [0, 0])
            end = wall.get("end", [0, 0])
            openings = wall.get("openings", [])
            
            # Wall properties for vertical check
            dx = end[0] - start[0]
            dy = end[1] - start[1]
            is_vertical = abs(dy) > abs(dx)
            
            for op in openings:
                op_type = op.get("type", "door")
                center = op.get("center")
                width_px = op.get("width", 50.0) # default width in pixels
                
                # Determine absolute center coordinates [x, y] of opening
                if isinstance(center, list) and len(center) == 2:
                    op_x, op_y = center[0], center[1]
                elif isinstance(center, (int, float)):
                    # Center is a scalar ratio between 0 and 1
                    ratio = float(center)
                    op_x = start[0] + ratio * dx
                    op_y = start[1] + ratio * dy
                else:
                    # Fallback to middle of the wall
                    op_x = start[0] + 0.5 * dx
                    op_y = start[1] + 0.5 * dy
                    
                doors.append({
                    "id": f"door-{opening_idx}",
                    "type": "door" if op_type == "door" else "window",
                    "x": round(op_x * SCALE_FACTOR, 2),
                    "y": round(op_y * SCALE_FACTOR, 2),
                    "width": round(width_px * SCALE_FACTOR, 2),
                    "isVertical": is_vertical
                })
                opening_idx += 1
                
        # If no rooms were parsed (fallback in case coordinates weren't mapped correctly)
        if not rooms:
            logger.warning("No se pudieron parsear habitaciones geométricas de la topología. Creando habitación por defecto.")
            rooms.append({
                "id": "room-default",
                "name": "Planta Principal",
                "x": 1.0,
                "y": 1.0,
                "width": 10.0,
                "length": 8.0
            })
            
        result = {
            "rooms": rooms,
            "doors": doors,
            "furniture": [] # FloorplanVLM outputs structural, we leave furniture empty for user to place
        }
        
        logger.info(f"Respuesta mapeada correctamente: {len(rooms)} cuartos, {len(doors)} aberturas.")
        return result
        
    except Exception as e:
        logger.error(f"Error procesando el plano: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Error en inferencia local: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    # Start the server on port 8082
    uvicorn.run("service:app", host="0.0.0.0", port=8082, reload=False)
