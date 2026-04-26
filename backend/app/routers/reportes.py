from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_
from datetime import datetime, date, timedelta
from typing import Optional
from app import database, models, auth
from fastapi.responses import StreamingResponse
import io
import csv

router = APIRouter(prefix="/api/reportes", tags=["reportes"])

@router.get("/produccion")
def reporte_produccion(
    fecha_desde: Optional[str] = Query(None, description="YYYY-MM-DD"),
    fecha_hasta: Optional[str] = Query(None, description="YYYY-MM-DD"),
    formato: str = Query("json", description="json o csv"),
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    # Si no se especifican fechas, últimos 30 días
    if not fecha_desde:
        fecha_desde = (date.today() - timedelta(days=30)).isoformat()
    if not fecha_hasta:
        fecha_hasta = date.today().isoformat()
    
    try:
        desde = datetime.strptime(fecha_desde, "%Y-%m-%d").date()
        hasta = datetime.strptime(fecha_hasta, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(status_code=400, detail="Formato de fecha inválido. Use YYYY-MM-DD")
    
    # Consultar órdenes completadas en el rango
    ordenes = db.query(
        models.OrdenProduccion.numero_orden,
        models.OrdenProduccion.fecha_planificada,
        models.OrdenProduccion.fecha_inicio,
        models.OrdenProduccion.fecha_fin,
        models.OrdenProduccion.cantidad_planificada,
        models.OrdenProduccion.cantidad_producida,
        models.OrdenProduccion.costo_total_produccion,
        models.OrdenProduccion.observaciones,
        models.Producto.nombre.label("producto_nombre")
    ).join(
        models.Producto, models.Producto.id == models.OrdenProduccion.producto_id
    ).filter(
        models.OrdenProduccion.estado == "completada",
        models.OrdenProduccion.fecha_fin >= desde,
        models.OrdenProduccion.fecha_fin <= hasta
    ).order_by(
        models.OrdenProduccion.fecha_fin.desc()
    ).all()
    
    # Preparar datos
    data = []
    for o in ordenes:
        data.append({
            "numero_orden": o.numero_orden,
            "producto": o.producto_nombre,
            "fecha_planificada": o.fecha_planificada.isoformat() if o.fecha_planificada else None,
            "fecha_inicio": o.fecha_inicio.isoformat() if o.fecha_inicio else None,
            "fecha_fin": o.fecha_fin.isoformat() if o.fecha_fin else None,
            "cantidad_planificada": o.cantidad_planificada,
            "cantidad_producida": o.cantidad_producida or 0,
            "costo_total": round(o.costo_total_produccion or 0, 2),
            "observaciones": o.observaciones or ""
        })
    
    # Resumen
    total_ordenes = len(data)
    total_paquetes = sum(d["cantidad_producida"] for d in data)
    total_costo = sum(d["costo_total"] for d in data)
    
    resumen = {
        "total_ordenes": total_ordenes,
        "total_paquetes": total_paquetes,
        "total_costo": round(total_costo, 2),
        "desde": desde.isoformat(),
        "hasta": hasta.isoformat()
    }
    
    if formato == "csv":
        # Generar CSV en memoria
        output = io.StringIO()
        writer = csv.writer(output)
        # Encabezados
        writer.writerow([
            "N° Orden", "Producto", "Fecha Planificada", "Fecha Inicio", "Fecha Fin",
            "Cantidad Planificada", "Cantidad Producida", "Costo Total (USD)", "Observaciones"
        ])
        # Datos
        for d in data:
            writer.writerow([
                d["numero_orden"],
                d["producto"],
                d["fecha_planificada"],
                d["fecha_inicio"],
                d["fecha_fin"],
                d["cantidad_planificada"],
                d["cantidad_producida"],
                d["costo_total"],
                d["observaciones"]
            ])
        # Resumen al final
        writer.writerow([])
        writer.writerow(["RESUMEN", "", "", "", "", "", "", "", ""])
        writer.writerow(["Total órdenes", total_ordenes])
        writer.writerow(["Total paquetes producidos", total_paquetes])
        writer.writerow(["Costo total", f"${total_costo}"])
        
        # Devolver como archivo descargable
        response = StreamingResponse(
            io.BytesIO(output.getvalue().encode('utf-8')),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=reporte_produccion_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
        return response
    
    # JSON
    return {
        "resumen": resumen,
        "detalle": data
    }
