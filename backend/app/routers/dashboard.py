from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from datetime import datetime, timedelta
from typing import List, Dict, Any
from app import database, models, auth

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

@router.get("/indicadores")
def get_indicadores(
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    """Devuelve indicadores para el panel de control"""
    
    # Umbral de stock mínimo fijo (puedes cambiarlo)
    STOCK_MINIMO_UMBRAL = 10.0
    
    # 1. Stock bajo (ingredientes con stock_actual < umbral)
    stock_bajo = db.query(
        models.Ingrediente.id,
        models.Ingrediente.nombre,
        models.Ingrediente.unidad_medida,
        models.Inventario.stock_actual
    ).join(
        models.Inventario, models.Inventario.ingrediente_id == models.Ingrediente.id
    ).filter(
        models.Inventario.stock_actual < STOCK_MINIMO_UMBRAL
    ).all()
    
    stock_bajo_list = [
        {
            "id": i.id,
            "nombre": i.nombre,
            "stock_actual": round(i.stock_actual, 2),
            "stock_minimo": STOCK_MINIMO_UMBRAL,
            "unidad": i.unidad_medida
        }
        for i in stock_bajo
    ]
    
    # 2. Órdenes activas (pendiente + en_produccion)
    ordenes_activas = db.query(
        models.OrdenProduccion
    ).filter(
        models.OrdenProduccion.estado.in_(["pendiente", "en_produccion"])
    ).order_by(
        models.OrdenProduccion.fecha_planificada
    ).all()
    
    ordenes_activas_list = [
        {
            "id": o.id,
            "numero_orden": o.numero_orden,
            "producto": o.producto.nombre,
            "cantidad": o.cantidad_planificada,
            "estado": o.estado,
            "fecha_planificada": o.fecha_planificada.isoformat() if o.fecha_planificada else None
        }
        for o in ordenes_activas
    ]
    
    # 3. Costos recientes (últimas 5 órdenes completadas con costo)
    costos_recientes = db.query(
        models.OrdenProduccion.numero_orden,
        models.OrdenProduccion.fecha_fin,
        models.OrdenProduccion.costo_total_produccion,
        models.Producto.nombre.label("producto_nombre")
    ).join(
        models.Producto, models.Producto.id == models.OrdenProduccion.producto_id
    ).filter(
        models.OrdenProduccion.estado == "completada",
        models.OrdenProduccion.costo_total_produccion.isnot(None)
    ).order_by(
        desc(models.OrdenProduccion.fecha_fin)
    ).limit(5).all()
    
    costos_list = [
        {
            "numero_orden": c.numero_orden,
            "producto": c.producto_nombre,
            "fecha": c.fecha_fin.isoformat() if c.fecha_fin else None,
            "costo_total": round(c.costo_total_produccion, 2)
        }
        for c in costos_recientes
    ]
    
    # 4. Resumen de órdenes por estado
    resumen_estados = db.query(
        models.OrdenProduccion.estado,
        func.count(models.OrdenProduccion.id)
    ).group_by(models.OrdenProduccion.estado).all()
    
    resumen = {estado: count for estado, count in resumen_estados}
    
    return {
        "stock_bajo": stock_bajo_list,
        "ordenes_activas": ordenes_activas_list,
        "costos_recientes": costos_list,
        "resumen_estados": resumen,
        "fecha_consulta": datetime.now().isoformat()
    }
@router.get("/stock-productos")
def get_stock_productos(db: Session = Depends(database.get_db)):
    lotes = db.query(models.InventarioProducto).all()
    resultado = []
    for l in lotes:
        resultado.append({
            "producto": l.producto.nombre,
            "lote": l.lote,
            "stock": l.stock_actual,
            "fecha_produccion": l.fecha_produccion.isoformat() if l.fecha_produccion else None
        })
    return resultado

