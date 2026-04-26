from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from app import database, models, auth
from pydantic import BaseModel
from datetime import datetime, date
import re
import math
import traceback

router = APIRouter(prefix="/api/produccion", tags=["produccion"])

# ============ Modelos Pydantic ============
class RequerimientoIngrediente(BaseModel):
    ingrediente_id: int
    ingrediente_nombre: str
    cantidad_requerida: float
    unidad_medida: str
    stock_actual: float
    suficiente: bool

class CalcularOrdenResponse(BaseModel):
    producto_id: int
    producto_nombre: str
    cantidad_planificada: int
    peso_total_kg: float
    ingredientes: List[RequerimientoIngrediente]
    puede_producir: bool
    mensaje: str
    batches_estimados: int

class CrearOrdenRequest(BaseModel):
    producto_id: int
    cantidad: int
    fecha_planificada: str
    observaciones: str = ""

class OrdenResponse(BaseModel):
    id: int
    numero_orden: int
    producto_nombre: str
    cantidad_planificada: int
    fecha_planificada: str
    estado: str
    total_batches: int

class AvanzarEtapaBatchRequest(BaseModel):
    batch_id: int
    bandejas: Optional[int] = None
    unidades_defectuosas: Optional[int] = None

class RegistrarEventoRequest(BaseModel):
    batch_id: int
    tipo: str
    etapa: str
    ingrediente_id: Optional[int] = None
    cantidad: float
    descripcion: Optional[str] = ""

# ============ Funciones auxiliares ============
def get_unidades_por_paquete(presentacion: str) -> int:
    match = re.search(r'(\d+)\s*unidades?', presentacion.lower())
    return int(match.group(1)) if match else 1

def calcular_necesidades(producto_id: int, cantidad_paquetes: int, db: Session):
    producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not producto or not producto.formula:
        return None
    unidades_por_paquete = get_unidades_por_paquete(producto.presentacion)
    total_unidades = cantidad_paquetes * unidades_por_paquete
    peso_total_kg = (total_unidades * producto.peso_unitario_g) / 1000
    factor_escala = peso_total_kg / producto.formula.rendimiento_masa_kg
    ingredientes = []
    puede_producir = True
    mensajes = []
    for fi in producto.formula.ingredientes:
        cantidad_requerida = fi.cantidad * factor_escala
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == fi.ingrediente_id).first()
        stock_actual = inventario.stock_actual if inventario else 0
        suficiente = stock_actual >= cantidad_requerida
        if not suficiente:
            puede_producir = False
            faltante = cantidad_requerida - stock_actual
            mensajes.append(f"Falta {round(faltante, 2)} kg de {fi.ingrediente.nombre}")
        ingredientes.append(RequerimientoIngrediente(
            ingrediente_id=fi.ingrediente_id,
            ingrediente_nombre=fi.ingrediente.nombre,
            cantidad_requerida=round(cantidad_requerida, 2),
            unidad_medida=fi.ingrediente.unidad_medida,
            stock_actual=round(stock_actual, 2),
            suficiente=suficiente
        ))
    capacidad_batch = producto.formula.capacidad_kg_por_batch or 70
    batches_estimados = math.ceil(peso_total_kg / capacidad_batch)
    mensaje = "OK" if puede_producir else "; ".join(mensajes)
    return {
        "producto_id": producto.id,
        "producto_nombre": producto.nombre,
        "cantidad_planificada": cantidad_paquetes,
        "peso_total_kg": round(peso_total_kg, 2),
        "ingredientes": ingredientes,
        "puede_producir": puede_producir,
        "mensaje": mensaje,
        "batches_estimados": batches_estimados
    }

# ============ Endpoints ============
@router.post("/calcular-necesidades", response_model=CalcularOrdenResponse)
def calcular_necesidades_endpoint(producto_id: int, cantidad: int, db: Session = Depends(database.get_db)):
    resultado = calcular_necesidades(producto_id, cantidad, db)
    if not resultado:
        raise HTTPException(status_code=404, detail="Producto o fórmula no encontrada")
    return resultado

@router.post("/crear-orden", response_model=OrdenResponse)
def crear_orden(orden_data: CrearOrdenRequest, db: Session = Depends(database.get_db),
                current_user: models.Usuario = Depends(auth.get_current_active_user)):
    try:
        necesidades = calcular_necesidades(orden_data.producto_id, orden_data.cantidad, db)
        if not necesidades:
            raise HTTPException(status_code=404, detail="Producto o fórmula no encontrada")
        if not necesidades["puede_producir"]:
            raise HTTPException(status_code=400, detail=necesidades["mensaje"])
        producto = db.query(models.Producto).filter(models.Producto.id == orden_data.producto_id).first()
        fecha_planificada = datetime.strptime(orden_data.fecha_planificada, "%Y-%m-%d").date()
        nueva_orden = models.OrdenProduccion(
            producto_id=orden_data.producto_id,
            cantidad_planificada=orden_data.cantidad,
            fecha_planificada=fecha_planificada,
            estado="en_produccion",
            usuario_creacion_id=current_user.id,
            observaciones=orden_data.observaciones,
            total_batches=0,
            fecha_inicio=datetime.now()
        )
        db.add(nueva_orden)
        db.commit()
        db.refresh(nueva_orden)
        # Detalles de ingredientes
        formula = producto.formula
        unidades_por_paquete = get_unidades_por_paquete(producto.presentacion)
        total_unidades = orden_data.cantidad * unidades_por_paquete
        peso_total_kg = (total_unidades * producto.peso_unitario_g) / 1000
        factor_escala = peso_total_kg / formula.rendimiento_masa_kg
        for fi in formula.ingredientes:
            cantidad_requerida = fi.cantidad * factor_escala
            costo_unitario = fi.ingrediente.costo_por_unidad
            costo_total = cantidad_requerida * costo_unitario
            detalle = models.OrdenDetalle(
                orden_id=nueva_orden.id,
                ingrediente_id=fi.ingrediente_id,
                cantidad_requerida=cantidad_requerida,
                cantidad_utilizada=0,
                costo_unitario=costo_unitario,
                costo_total=costo_total
            )
            db.add(detalle)
        db.commit()
        # Crear batches automáticos
        capacidad_batch = formula.capacidad_kg_por_batch or 70
        batches_necesarios = necesidades["batches_estimados"]
        for i in range(batches_necesarios):
            batch = models.BatchProduccion(
                orden_id=nueva_orden.id,
                numero_batch=i+1,
                etapa="pesando_miscelaneos",
                estado="en_proceso"
            )
            db.add(batch)
        nueva_orden.total_batches = batches_necesarios
        db.commit()
        return OrdenResponse(
            id=nueva_orden.id,
            numero_orden=nueva_orden.numero_orden_int,
            producto_nombre=producto.nombre,
            cantidad_planificada=orden_data.cantidad,
            fecha_planificada=orden_data.fecha_planificada,
            estado="en_produccion",
            total_batches=batches_necesarios
        )
    except Exception as e:
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/batch/avanzar-etapa")
def avanzar_etapa_batch(data: AvanzarEtapaBatchRequest, db: Session = Depends(database.get_db),
                         current_user: models.Usuario = Depends(auth.get_current_active_user)):
    batch = db.query(models.BatchProduccion).filter(models.BatchProduccion.id == data.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch no encontrado")
    etapas = ["pesando_miscelaneos", "mezclando", "formando", "fermentando", "horneando", "enfriando", "empacando", "completado"]
    if batch.etapa not in etapas:
        batch.etapa = "pesando_miscelaneos"
    idx_actual = etapas.index(batch.etapa)
    if idx_actual >= len(etapas) - 1:
        raise HTTPException(status_code=400, detail="Batch ya está completado")
    siguiente = etapas[idx_actual + 1]
    # Registrar bandejas al salir de formando
    if batch.etapa == "formando" and siguiente == "fermentando":
        if data.bandejas is None:
            raise HTTPException(status_code=400, detail="Debe indicar número de bandejas")
        batch.bandejas = data.bandejas
        producto = batch.orden.producto
        unidades_por_bandeja = producto.unidades_por_bandeja if producto else 1
        batch.unidades_formadas = data.bandejas * unidades_por_bandeja
        if batch.fecha_inicio is None:
            batch.fecha_inicio = datetime.now()
    # Registrar defectuosos y merma al salir de empacando
    if batch.etapa == "empacando" and siguiente == "completado":
        if data.unidades_defectuosas is None:
            raise HTTPException(status_code=400, detail="Debe indicar unidades defectuosas")
        total_defectuosas = data.unidades_defectuosas + (batch.merma_unidades or 0)
        batch.unidades_defectuosas = total_defectuosas
        batch.unidades_buenas = (batch.unidades_formadas or 0) - total_defectuosas
        if batch.unidades_buenas < 0:
            raise HTTPException(status_code=400, detail="Defectuosos no pueden superar unidades formadas")
        producto = batch.orden.producto
        unidades_por_paquete = get_unidades_por_paquete(producto.presentacion)
        batch.paquetes_buenos = batch.unidades_buenas // unidades_por_paquete
        # Generar lote individual
        hoy = datetime.now().strftime("%y-%m-%d")
        batch.lote = f"{hoy}-{batch.orden.numero_orden_int}-{batch.numero_batch}"
        # Actualizar inventario de producto terminado (por lote)
        almacen_pt = db.query(models.Almacen).filter(models.Almacen.tipo == 'producto_terminado').first()
        nuevo_lote_inv = models.InventarioProducto(
            producto_id=producto.id,
            lote=batch.lote,
            stock_actual=batch.paquetes_buenos,
            stock_minimo=0,
            fecha_produccion=datetime.now()
        )
        db.add(nuevo_lote_inv)
        batch.fecha_fin = datetime.now()
        # Verificar si todos los batches de la orden están completados
        orden = batch.orden
        batches_pendientes = db.query(models.BatchProduccion).filter(
            models.BatchProduccion.orden_id == orden.id,
            models.BatchProduccion.estado != "completado"
        ).count()
        if batches_pendientes == 0:
            orden.estado = "completada"
            orden.fecha_fin = datetime.now()
            # Recalcular costo total sumando los costos de ordenes_detalle (ya actualizados)
            costo_total = db.query(func.sum(models.OrdenDetalle.costo_total)).filter(
                models.OrdenDetalle.orden_id == orden.id
            ).scalar() or 0
            orden.costo_total_produccion = costo_total
    batch.etapa = siguiente
    if siguiente == "completado":
        batch.estado = "completado"
    db.commit()
    db.refresh(batch)
    return {
        "batch_id": batch.id,
        "numero_batch": batch.numero_batch,
        "etapa_anterior": etapas[idx_actual],
        "etapa_actual": siguiente,
        "bandejas": batch.bandejas,
        "unidades_formadas": batch.unidades_formadas,
        "defectuosos": batch.unidades_defectuosas,
        "paquetes_buenos": batch.paquetes_buenos,
        "lote": batch.lote,
        "mensaje": f"Batch {batch.numero_batch} avanzó a {siguiente}"
    }

@router.post("/batch/registrar-evento")
def registrar_evento(
    data: RegistrarEventoRequest,
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    batch = db.query(models.BatchProduccion).filter(models.BatchProduccion.id == data.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch no encontrado")
    
    # Validar tipo de evento permitido según la etapa actual del batch
    tipos_permitidos = ["ajuste_ingrediente", "recuperacion_masa", "uso_masa_recuperada", "merma_pan"]
    if data.tipo not in tipos_permitidos:
        raise HTTPException(status_code=400, detail="Tipo de evento no válido")
    
    # Validaciones de etapa según el tipo
    if data.tipo == "uso_masa_recuperada" and batch.etapa != "pesando_miscelaneos":
        raise HTTPException(status_code=400, detail="Uso de masa recuperada solo permitido en etapa 'pesando_miscelaneos'")
    
    if data.tipo == "recuperacion_masa" and batch.etapa not in ["formando", "fermentando"]:
        raise HTTPException(status_code=400, detail="Recuperación de masa solo permitida en etapas 'formando' o 'fermentando'")
    
    if data.tipo == "merma_pan" and batch.etapa not in ["horneando", "enfriando"]:
        raise HTTPException(status_code=400, detail="Merma de pan solo permitida en etapas 'horneando' o 'enfriando'")
    
    costo_evento = 0
    orden = batch.orden
    
    # --- AJUSTE DE INGREDIENTE ---
    if data.tipo == "ajuste_ingrediente":
        if not data.ingrediente_id:
            raise HTTPException(status_code=400, detail="Se requiere ingrediente para ajuste")
        ingrediente = db.query(models.Ingrediente).filter(models.Ingrediente.id == data.ingrediente_id).first()
        if not ingrediente:
            raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == data.ingrediente_id).first()
        if not inventario or inventario.stock_actual < data.cantidad:
            raise HTTPException(status_code=400, detail="Stock insuficiente para el ajuste")
        inventario.stock_actual -= data.cantidad
        inventario.ultima_actualizacion = datetime.now()
        # Actualizar detalle de la orden
        detalle = db.query(models.OrdenDetalle).filter(
            models.OrdenDetalle.orden_id == batch.orden_id,
            models.OrdenDetalle.ingrediente_id == data.ingrediente_id
        ).first()
        if detalle:
            detalle.cantidad_utilizada = (detalle.cantidad_utilizada or 0) + data.cantidad
            costo_adicional = data.cantidad * ingrediente.costo_por_unidad
            detalle.costo_total = (detalle.costo_total or 0) + costo_adicional
            costo_evento = costo_adicional
        else:
            new_detalle = models.OrdenDetalle(
                orden_id=batch.orden_id,
                ingrediente_id=data.ingrediente_id,
                cantidad_requerida=0,
                cantidad_utilizada=data.cantidad,
                costo_unitario=ingrediente.costo_por_unidad,
                costo_total=data.cantidad * ingrediente.costo_por_unidad
            )
            db.add(new_detalle)
            costo_evento = data.cantidad * ingrediente.costo_por_unidad
        # Movimiento de inventario
        tipo_mov = db.query(models.TipoMovimiento).filter(models.TipoMovimiento.codigo == 'AJUSTE_PROD').first()
        if not tipo_mov:
            tipo_mov = models.TipoMovimiento(codigo='AJUSTE_PROD', nombre='Ajuste producción', signo=-1, activo=True)
            db.add(tipo_mov)
            db.commit()
        mov = models.MovimientoInventario(
            ingrediente_id=data.ingrediente_id,
            tipo_movimiento_id=tipo_mov.id,
            cantidad=data.cantidad,
            stock_antes=inventario.stock_actual + data.cantidad,
            stock_despues=inventario.stock_actual,
            motivo=f"Ajuste en batch {batch.numero_batch} - {data.descripcion}",
            referencia_id=batch.id,
            usuario_id=current_user.id
        )
        db.add(mov)
        orden.costo_total_produccion = (orden.costo_total_produccion or 0) + costo_evento
    
    # --- RECUPERACIÓN DE MASA (incrementa stock de masa recuperada) ---
    elif data.tipo == "recuperacion_masa":
        masa_rec = db.query(models.Ingrediente).filter(models.Ingrediente.nombre == "Masa recuperada").first()
        if not masa_rec:
            raise HTTPException(status_code=404, detail="Ingrediente 'Masa recuperada' no encontrado")
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == masa_rec.id).first()
        if not inventario:
            inventario = models.Inventario(ingrediente_id=masa_rec.id, stock_actual=0)
            db.add(inventario)
        inventario.stock_actual += data.cantidad
        inventario.ultima_actualizacion = datetime.now()
        tipo_mov = db.query(models.TipoMovimiento).filter(models.TipoMovimiento.codigo == 'RECUP_MASA').first()
        if not tipo_mov:
            tipo_mov = models.TipoMovimiento(codigo='RECUP_MASA', nombre='Recuperación masa', signo=1, activo=True)
            db.add(tipo_mov)
            db.commit()
        mov = models.MovimientoInventario(
            ingrediente_id=masa_rec.id,
            tipo_movimiento_id=tipo_mov.id,
            cantidad=data.cantidad,
            stock_antes=inventario.stock_actual - data.cantidad,
            stock_despues=inventario.stock_actual,
            motivo=f"Recuperación masa batch {batch.numero_batch} - {data.descripcion}",
            referencia_id=batch.id,
            usuario_id=current_user.id
        )
        db.add(mov)
        # La masa recuperada tiene costo (se acumula al costo de la orden)
        costo_evento = data.cantidad * masa_rec.costo_por_unidad
        orden.costo_total_produccion = (orden.costo_total_produccion or 0) + costo_evento
    
    # --- USO DE MASA RECUPERADA (consume stock de masa recuperada) ---
    elif data.tipo == "uso_masa_recuperada":
        masa_rec = db.query(models.Ingrediente).filter(models.Ingrediente.nombre == "Masa recuperada").first()
        if not masa_rec:
            raise HTTPException(status_code=404, detail="Ingrediente 'Masa recuperada' no encontrado")
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == masa_rec.id).first()
        if not inventario or inventario.stock_actual < data.cantidad:
            raise HTTPException(status_code=400, detail=f"Stock insuficiente de masa recuperada. Disponible: {inventario.stock_actual if inventario else 0}")
        inventario.stock_actual -= data.cantidad
        inventario.ultima_actualizacion = datetime.now()
        tipo_mov = db.query(models.TipoMovimiento).filter(models.TipoMovimiento.codigo == 'USO_RECUP').first()
        if not tipo_mov:
            tipo_mov = models.TipoMovimiento(codigo='USO_RECUP', nombre='Uso masa recuperada', signo=-1, activo=True)
            db.add(tipo_mov)
            db.commit()
        mov = models.MovimientoInventario(
            ingrediente_id=masa_rec.id,
            tipo_movimiento_id=tipo_mov.id,
            cantidad=data.cantidad,
            stock_antes=inventario.stock_actual + data.cantidad,
            stock_despues=inventario.stock_actual,
            motivo=f"Consumo masa recuperada batch {batch.numero_batch} - {data.descripcion}",
            referencia_id=batch.id,
            usuario_id=current_user.id
        )
        db.add(mov)
        # Costo de la masa recuperada (se suma al costo de la orden)
        costo_evento = data.cantidad * masa_rec.costo_por_unidad
        orden.costo_total_produccion = (orden.costo_total_produccion or 0) + costo_evento
        # Registrar en OrdenDetalle para trazabilidad
        detalle = db.query(models.OrdenDetalle).filter(
            models.OrdenDetalle.orden_id == orden.id,
            models.OrdenDetalle.ingrediente_id == masa_rec.id
        ).first()
        if detalle:
            detalle.cantidad_utilizada = (detalle.cantidad_utilizada or 0) + data.cantidad
            detalle.costo_total = (detalle.costo_total or 0) + costo_evento
        else:
            detalle = models.OrdenDetalle(
                orden_id=orden.id,
                ingrediente_id=masa_rec.id,
                cantidad_requerida=0,
                cantidad_utilizada=data.cantidad,
                costo_unitario=masa_rec.costo_por_unidad,
                costo_total=costo_evento
            )
            db.add(detalle)
    
    # --- MERMA DE PAN (solo acumula, no afecta inventario de ingredientes) ---
    elif data.tipo == "merma_pan":
        batch.merma_unidades = (batch.merma_unidades or 0) + int(data.cantidad)
        costo_evento = 0
    
    # Registrar evento
    evento = models.EventoProduccion(
        batch_id=batch.id,
        etapa=data.etapa,
        tipo=data.tipo,
        ingrediente_id=data.ingrediente_id if data.tipo == "ajuste_ingrediente" else (masa_rec.id if data.tipo in ["recuperacion_masa", "uso_masa_recuperada"] else None),
        cantidad=data.cantidad,
        costo_adicional=costo_evento,
        descripcion=data.descripcion
    )
    db.add(evento)
    db.commit()
    return {"message": "Evento registrado", "evento_id": evento.id}

@router.get("/tablero")
def get_tablero(db: Session = Depends(database.get_db), current_user: models.Usuario = Depends(auth.get_current_active_user)):
    batches = db.query(models.BatchProduccion).join(models.OrdenProduccion).filter(
        models.OrdenProduccion.estado != "completada"
    ).order_by(models.BatchProduccion.id).all()
    etapas = ["pesando_miscelaneos", "mezclando", "formando", "fermentando", "horneando", "enfriando", "empacando", "completado"]
    resultado = {etapa: [] for etapa in etapas}
    for batch in batches:
        orden = batch.orden
        producto = orden.producto
        resultado[batch.etapa].append({
            "batch_id": batch.id,
            "numero_batch": batch.numero_batch,
            "orden_id": orden.id,
            "numero_orden": orden.numero_orden_int,
            "producto": producto.nombre,
            "cantidad_planificada": orden.cantidad_planificada,
            "unidades_por_bandeja": producto.unidades_por_bandeja,
            "bandejas": batch.bandejas,
            "unidades_formadas": batch.unidades_formadas,
            "defectuosos": batch.unidades_defectuosas,
            "paquetes_buenos": batch.paquetes_buenos,
            "lote": batch.lote,
            "etapa": batch.etapa,
            "merma_unidades": batch.merma_unidades
        })
    return resultado