from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import date
from typing import List, Optional
from app import database, models
from pydantic import BaseModel
import re

router = APIRouter(prefix="/api/costos", tags=["costos"])

def get_unidades_por_paquete(presentacion: str) -> int:
    """Extrae el primer número de la presentación (ej: '12 unidades' o '12' -> 12)"""
    match = re.search(r'(\d+)', presentacion)
    if match:
        return int(match.group(1))
    return 1

class CalculoCostoResponse(BaseModel):
    producto_id: int
    producto_nombre: str
    presentacion: str
    cantidad_producida: int
    costo_total_masa: float
    costo_por_unidad: float
    costo_por_kg: float
    total_kg_masa: float
    ingredientes_detalle: List[dict]

class RegistroCostoResponse(BaseModel):
    id: int
    producto_id: int
    fecha: date
    costo_total_masa: float
    costo_por_unidad: float
    cantidad_producida: int
    producto: dict

@router.post("/calcular", response_model=CalculoCostoResponse)
def calcular_costo(producto_id: int, cantidad: int, db: Session = Depends(database.get_db)):
    # Obtener el producto
    producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    
    # Obtener la fórmula del producto
    formula = producto.formula
    if not formula:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    
    # Calcular unidades totales según presentación
    unidades_por_paquete = get_unidades_por_paquete(producto.presentacion)
    unidades_totales = cantidad * unidades_por_paquete
    
    # Calcular peso total a producir (en kg)
    peso_total_gramos = unidades_totales * producto.peso_unitario_g
    peso_total_kg = peso_total_gramos / 1000
    
    # Factor de escala: cuántas veces la fórmula necesitamos
    factor_escala = peso_total_kg / formula.rendimiento_masa_kg
    
    # Calcular costo total y total de kg de masa
    costo_total = 0
    total_kg_masa = 0
    ingredientes_detalle = []
    
    for fi in formula.ingredientes:
        cantidad_necesaria = fi.cantidad * factor_escala
        total_kg_masa += cantidad_necesaria
        costo_ingrediente = cantidad_necesaria * fi.ingrediente.costo_por_unidad
        costo_total += costo_ingrediente
        
        ingredientes_detalle.append({
            "ingrediente": fi.ingrediente.nombre,
            "cantidad_necesaria": round(cantidad_necesaria, 3),
            "unidad": fi.ingrediente.unidad_medida,
            "costo": round(costo_ingrediente, 2)
        })
    
    costo_por_unidad = costo_total / cantidad
    costo_por_kg = costo_total / peso_total_kg
    
    return CalculoCostoResponse(
        producto_id=producto.id,
        producto_nombre=producto.nombre,
        presentacion=producto.presentacion,
        cantidad_producida=cantidad,
        costo_total_masa=round(costo_total, 2),
        costo_por_unidad=round(costo_por_unidad, 2),
        costo_por_kg=round(costo_por_kg, 2),
        total_kg_masa=round(total_kg_masa, 2),
        ingredientes_detalle=ingredientes_detalle
    )

@router.post("/guardar")
def guardar_costo(
    producto_id: int,
    cantidad_producida: int,
    fecha: Optional[date] = None,
    db: Session = Depends(database.get_db)
):
    if fecha is None:
        fecha = date.today()
    
    # Calcular costo actual (reutilizando la lógica)
    producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    
    formula = producto.formula
    if not formula:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    
    unidades_por_paquete = get_unidades_por_paquete(producto.presentacion)
    unidades_totales = cantidad_producida * unidades_por_paquete
    peso_total_gramos = unidades_totales * producto.peso_unitario_g
    peso_total_kg = peso_total_gramos / 1000
    factor_escala = peso_total_kg / formula.rendimiento_masa_kg
    
    costo_total = 0
    for fi in formula.ingredientes:
        cantidad_necesaria = fi.cantidad * factor_escala
        costo_total += cantidad_necesaria * fi.ingrediente.costo_por_unidad
    
    costo_por_unidad = costo_total / cantidad_producida
    
    # Guardar en la base de datos
    db_registro = models.RegistroCosto(
        producto_id=producto_id,
        fecha=fecha,
        costo_total_masa=round(costo_total, 2),
        costo_por_unidad=round(costo_por_unidad, 2),
        cantidad_producida=cantidad_producida
    )
    db.add(db_registro)
    db.commit()
    db.refresh(db_registro)
    
    return {"message": "Costo guardado exitosamente", "id": db_registro.id}

@router.get("/historial/{producto_id}", response_model=List[RegistroCostoResponse])
def get_historial(producto_id: int, db: Session = Depends(database.get_db)):
    historial = db.query(models.RegistroCosto).filter(
        models.RegistroCosto.producto_id == producto_id
    ).order_by(models.RegistroCosto.fecha.desc()).all()
    
    return [
        {
            "id": h.id,
            "producto_id": h.producto_id,
            "fecha": h.fecha,
            "costo_total_masa": h.costo_total_masa,
            "costo_por_unidad": h.costo_por_unidad,
            "cantidad_producida": h.cantidad_producida,
            "producto": {
                "id": h.producto.id,
                "nombre": h.producto.nombre,
                "presentacion": h.producto.presentacion
            }
        }
        for h in historial
    ]