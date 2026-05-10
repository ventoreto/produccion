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

class PlanProduccion(BaseModel):
    producto_id: int
    masa_asignada_kg: float
    unidades_por_bandeja: Optional[int] = None
    peso_unitario_g: Optional[int] = None
    presentacion: Optional[str] = None

class CrearOrdenRequest(BaseModel):
    fecha_planificada: str
    formula_id: int
    cantidad_batches: int
    observaciones: str = ""

class AvanzarEtapaBatchRequest(BaseModel):
    batch_id: int
    registros_bandejas: Optional[List[dict]] = None   # [{"plan_id": X, "bandejas": Y}, ...]
    unidades_defectuosas_plan: Optional[dict] = None  # {"plan_id": X, "defectuosos": Y}
    solo_guardar: bool = False   # <--- NUEVO CAMPO

class RegistrarEventoRequest(BaseModel):
    batch_id: int
    plan_id: Optional[int] = None
    tipo: str
    etapa: str
    ingrediente_id: Optional[int] = None
    cantidad: float
    descripcion: Optional[str] = ""

class OrdenResponse(BaseModel):
    id: int
    numero_orden: int
    fecha_planificada: str
    estado: str
    batches: List[dict] = []

class CrearOrdenRequest(BaseModel):
    fecha_planificada: str
    formula_id: int
    cantidad_batches: int
    observaciones: str = ""

class AsignarProductosBatchRequest(BaseModel):
    batch_id: int
    planes: List[PlanProduccion]  # plan con producto_id y masa_asignada_kg

# ============ Funciones auxiliares ============

def consumir_ingredientes_batch(batch, db):
    """Consume los ingredientes según la fórmula del batch y el peso total."""
    if not batch.formula_id:
        raise HTTPException(status_code=400, detail="El batch no tiene fórmula asociada")
    formula = db.query(models.Formula).filter(models.Formula.id == batch.formula_id).first()
    if not formula:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    factor = batch.masa_total_kg / formula.rendimiento_masa_kg
    costo_total = 0
    for fi in formula.ingredientes:
        cantidad_necesaria = fi.cantidad * factor
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == fi.ingrediente_id).first()
        if not inventario or inventario.stock_actual < cantidad_necesaria:
            raise HTTPException(status_code=400, detail=f"Stock insuficiente de {fi.ingrediente.nombre}. Disponible: {inventario.stock_actual if inventario else 0}, necesario: {cantidad_necesaria:.2f}")
        stock_antes = inventario.stock_actual
        inventario.stock_actual -= cantidad_necesaria
        inventario.ultima_actualizacion = datetime.now()
        # Tipo de movimiento (asegurar que exista)
        tipo_mov = db.query(models.TipoMovimiento).filter(models.TipoMovimiento.codigo == 'PROD_SALIDA').first()
        if not tipo_mov:
            tipo_mov = models.TipoMovimiento(
                codigo='PROD_SALIDA',
                nombre='Salida producción',
                signo=-1,
                activo=True
            )
            db.add(tipo_mov)
            db.commit()
        movimiento = models.MovimientoInventario(
            ingrediente_id=fi.ingrediente_id,
            tipo_movimiento_id=tipo_mov.id,
            cantidad=cantidad_necesaria,
            stock_antes=stock_antes,
            stock_despues=inventario.stock_actual,
            motivo=f"Consumo para batch {batch.id} (orden {batch.orden.numero_orden_int})",
            referencia_id=batch.id,
            usuario_id=batch.orden.usuario_creacion_id
        )
        db.add(movimiento)
        costo_total += cantidad_necesaria * fi.ingrediente.costo_por_unidad
    return costo_total

def get_unidades_por_paquete(presentacion: str) -> int:
    match = re.search(r'(\d+)', presentacion)
    return int(match.group(1)) if match else 1

def calcular_necesidades(formula_id: int, masa_total_kg: float, db: Session):
    """Devuelve los ingredientes necesarios y costo estimado para una masa dada."""
    formula = db.query(models.Formula).filter(models.Formula.id == formula_id).first()
    if not formula:
        return None
    factor_escala = masa_total_kg / formula.rendimiento_masa_kg
    ingredientes = []
    costo_total = 0
    for fi in formula.ingredientes:
        cantidad_necesaria = fi.cantidad * factor_escala
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == fi.ingrediente_id).first()
        stock_actual = inventario.stock_actual if inventario else 0
        suficiente = stock_actual >= cantidad_necesaria
        ingredientes.append({
            "ingrediente_id": fi.ingrediente_id,
            "nombre": fi.ingrediente.nombre,
            "cantidad": round(cantidad_necesaria, 2),
            "unidad": fi.ingrediente.unidad_medida,
            "stock_actual": round(stock_actual, 2),
            "suficiente": suficiente
        })
        costo_total += cantidad_necesaria * fi.ingrediente.costo_por_unidad
    puede_producir = all(i["suficiente"] for i in ingredientes)
    return {
        "puede_producir": puede_producir,
        "ingredientes": ingredientes,
        "costo_total": round(costo_total, 2),
        "masa_kg": masa_total_kg
    }

def get_producto_campo(producto, plan, campo):
    """Devuelve el valor del campo (del plan si está definido, sino del producto)."""
    valor_plan = getattr(plan, campo, None) if plan else None
    if valor_plan is not None:
        return valor_plan
    return getattr(producto, campo, None)

# ============ Endpoints ============



@router.post("/crear-orden", response_model=OrdenResponse)
def crear_orden(
    orden_data: CrearOrdenRequest,
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    try:
        formula = db.query(models.Formula).filter(models.Formula.id == orden_data.formula_id).first()
        if not formula:
            raise HTTPException(status_code=404, detail="Fórmula no encontrada")
        
        fecha_planificada = datetime.strptime(orden_data.fecha_planificada, "%Y-%m-%d").date()
        nueva_orden = models.OrdenProduccion(
            fecha_planificada=fecha_planificada,
            estado="pendiente",
            usuario_creacion_id=current_user.id,
            observaciones=orden_data.observaciones
        )
        db.add(nueva_orden)
        db.flush()  # obtener id

        # Crear batches según la capacidad de la fórmula
        masa_por_batch = formula.capacidad_kg_por_batch or 70
        for i in range(orden_data.cantidad_batches):
            batch = models.BatchProduccion(
                orden_id=nueva_orden.id,
                numero_batch=i+1,
                masa_total_kg=masa_por_batch,
                formula_id=orden_data.formula_id,  # <-- agregar esta línea
                etapa="mezclando",
                estado="en_proceso",
                fecha_inicio=datetime.now()
            )
            db.add(batch)
        
        nueva_orden.estado = "en_produccion"
        nueva_orden.fecha_inicio = datetime.now()
        
        db.commit()
        db.refresh(nueva_orden)
        
        return OrdenResponse(
            id=nueva_orden.id,
            numero_orden=nueva_orden.numero_orden_int,
            fecha_planificada=orden_data.fecha_planificada,
            estado="en_produccion",
            batches=[]
        )
    except Exception as e:
        db.rollback()
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/batch/avanzar-etapa")
def avanzar_etapa_batch(
    data: AvanzarEtapaBatchRequest,
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    batch = db.query(models.BatchProduccion).filter(models.BatchProduccion.id == data.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch no encontrado")
    
    etapas = ["pesando_miscelaneos", "mezclando", "formando", "fermentando", 
              "horneando", "enfriando", "empacando", "completado"]
    if batch.etapa not in etapas:
        batch.etapa = "pesando_miscelaneos"
    
    idx_actual = etapas.index(batch.etapa)
    if idx_actual >= len(etapas) - 1:
        raise HTTPException(status_code=400, detail="Batch ya completado")
    
    siguiente = etapas[idx_actual + 1]

    # Si estamos saliendo de mezclando a formando, consumir ingredientes
    if batch.etapa == "mezclando" and siguiente == "formando":
        # Verificar si ya se consumieron (evitar doble consumo)
        ya_consumido = db.query(models.MovimientoInventario).filter(
            models.MovimientoInventario.referencia_id == batch.id,
            models.MovimientoInventario.tipo_movimiento.has(codigo='PROD_SALIDA')
        ).first()
        if not ya_consumido:
            costo_ingredientes = consumir_ingredientes_batch(batch, db)
            # Opcional: actualizar costo total de la orden
            orden = batch.orden
            orden.costo_total_produccion = (orden.costo_total_produccion or 0) + costo_ingredientes
            db.commit()

    # Registrar bandejas al salir de formando
    if batch.etapa == "formando" and siguiente == "fermentando":
        # Procesar los registros de bandejas (si los hay)
        if data.registros_bandejas:
            for reg in data.registros_bandejas:
                # Buscar o crear plan
                plan = db.query(models.BatchPlan).filter(
                    models.BatchPlan.batch_id == batch.id,
                    models.BatchPlan.producto_id == reg["producto_id"]
                ).first()
                if not plan:
                    producto = db.query(models.Producto).filter(models.Producto.id == reg["producto_id"]).first()
                    if not producto:
                        raise HTTPException(status_code=404, detail=f"Producto {reg['producto_id']} no encontrado")
                    plan = models.BatchPlan(
                        batch_id=batch.id,
                        producto_id=producto.id,
                        masa_asignada_kg=0,
                        unidades_por_bandeja=producto.unidades_por_bandeja,
                        peso_unitario_g=producto.peso_unitario_g,
                        presentacion=producto.presentacion,
                        estado="pendiente"
                    )
                    db.add(plan)
                    db.flush()
                
                # Actualizar bandejas y unidades
                bandejas = reg["bandejas"]
                plan.bandejas_registradas = bandejas
                plan.unidades_formadas = bandejas * plan.unidades_por_bandeja
                masa_consumida = plan.unidades_formadas * (plan.peso_unitario_g / 1000.0)
                plan.masa_asignada_kg = masa_consumida
            
            db.commit()
        
        # Verificar si se debe solo guardar (sin avanzar)
        if data.solo_guardar:
            return {
                "message": "Bandejas guardadas. El batch permanece en formando.",
                "batch_id": batch.id,
                "etapa_actual": batch.etapa
            }
        
        # Si no es solo guardar, entonces avanzamos a fermentando
        siguiente = "fermentando"
        batch.etapa = siguiente
        db.commit()
    # (Opcional: agregar lógica adicional para cuando se avanza)
        
        # Luego continuamos con el resto de la función (que devuelve la respuesta normal)
    
    # Registrar defectuosos al salir de empacando (por producto)
    
    if batch.etapa == "empacando" and siguiente == "completado":
        if not data.unidades_defectuosas_plan:
            raise HTTPException(status_code=400, detail="Debe indicar unidades defectuosas por producto")
        
        for plan in batch.planes:
            defectuosos = data.unidades_defectuosas_plan.get(str(plan.id), 0)  # Obtiene 0 si no existe
            plan.unidades_defectuosas = defectuosos
            plan.unidades_buenas = (plan.unidades_formadas or 0) - defectuosos
            if plan.unidades_buenas < 0:
                raise HTTPException(status_code=400, detail=f"Defectuosos no pueden superar unidades formadas para {plan.producto.nombre}")
            
            # Calcular paquetes buenos
            unidades_por_paquete = get_unidades_por_paquete(plan.presentacion or plan.producto.presentacion)
            plan.paquetes_buenos = plan.unidades_buenas // unidades_por_paquete
            
            # Generar lote individual para este producto
            hoy = datetime.now().strftime("%y-%m-%d")
            lote = f"{hoy}-{batch.orden.numero_orden_int}-{batch.numero_batch}-{plan.id}"
            plan.lote = lote
            
            # Registrar inventario de producto terminado
            inventario = db.query(models.InventarioProducto).filter(
                models.InventarioProducto.producto_id == plan.producto_id,
                models.InventarioProducto.lote == lote
            ).first()
            if inventario:
                inventario.stock_actual += plan.paquetes_buenos
                inventario.fecha_produccion = datetime.now()
            else:
                inventario = models.InventarioProducto(
                    producto_id=plan.producto_id,
                    lote=lote,
                    stock_actual=plan.paquetes_buenos,
                    fecha_produccion=datetime.now()
                )
                db.add(inventario)
            
            plan.estado = "completado"
        
        batch.fecha_fin = datetime.now()
        batch.estado = "completado"
        # Marcar la orden como completada si todos los batches lo están
        orden = batch.orden
        batches_pendientes = db.query(models.BatchProduccion).filter(
            models.BatchProduccion.orden_id == orden.id,
            models.BatchProduccion.estado != "completado"
        ).count()
        if batches_pendientes == 0:
            orden.estado = "completada"
            orden.fecha_fin = datetime.now()
    
    batch.etapa = siguiente
    if siguiente == "completado":
        batch.estado = "completado"
    
    db.commit()
    db.refresh(batch)
    
    # Preparar respuesta con datos actualizados de planes
    updated_planes = []
    for plan in batch.planes:
        updated_planes.append({
            "plan_id": plan.id,
            "producto": plan.producto.nombre,
            "masa_asignada": plan.masa_asignada_kg,
            "bandejas": plan.bandejas_registradas,
            "unidades_formadas": plan.unidades_formadas,
            "defectuosos": plan.unidades_defectuosas,
            "paquetes_buenos": plan.paquetes_buenos,
            "lote": plan.lote
        })
    
    return {
        "batch_id": batch.id,
        "etapa_anterior": etapas[idx_actual],
        "etapa_actual": siguiente,
        "planes": updated_planes,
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
    
    tipos_permitidos = ["ajuste_ingrediente", "recuperacion_masa", "uso_masa_recuperada", "merma_pan"]
    if data.tipo not in tipos_permitidos:
        raise HTTPException(status_code=400, detail="Tipo no válido")
    
    # Validaciones de etapa (similares a las que ya tenías)
    if data.tipo == "uso_masa_recuperada" and batch.etapa != "pesando_miscelaneos":
        raise HTTPException(status_code=400, detail="Uso de masa recuperada solo en pesando_miscelaneos")
    if data.tipo == "recuperacion_masa" and batch.etapa not in ["formando", "fermentando"]:
        raise HTTPException(status_code=400, detail="Recuperación de masa solo en formando/fermentando")
    if data.tipo == "merma_pan" and data.plan_id is None:
        raise HTTPException(status_code=400, detail="Merma de pan requiere plan_id")
    if data.tipo == "merma_pan" and batch.etapa not in ["horneando", "enfriando"]:
        raise HTTPException(status_code=400, detail="Merma de pan solo en horneando/enfriando")
    
    orden = batch.orden
    costo_evento = 0
    plan = None
    if data.plan_id:
        plan = db.query(models.BatchPlan).filter(models.BatchPlan.id == data.plan_id).first()
        if not plan or plan.batch_id != batch.id:
            raise HTTPException(status_code=404, detail="Plan no encontrado")
    
    if data.tipo == "ajuste_ingrediente":
        if not data.ingrediente_id:
            raise HTTPException(status_code=400, detail="Se requiere ingrediente")
        ingrediente = db.query(models.Ingrediente).filter(models.Ingrediente.id == data.ingrediente_id).first()
        if not ingrediente:
            raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == data.ingrediente_id).first()
        if not inventario or inventario.stock_actual < data.cantidad:
            raise HTTPException(status_code=400, detail="Stock insuficiente")
        inventario.stock_actual -= data.cantidad
        inventario.ultima_actualizacion = datetime.now()
        batch.masa_total_kg += data.cantidad
        # Actualizar costo
        costo_adicional = data.cantidad * ingrediente.costo_por_unidad
        orden.costo_total = (orden.costo_total or 0) + costo_adicional
        costo_evento = costo_adicional
        # Registrar movimiento (similar a antes)
    
    elif data.tipo == "recuperacion_masa":
        if data.plan_id:
            plan = db.query(models.BatchPlan).filter(models.BatchPlan.id == data.plan_id).first()
            if not plan or plan.batch_id != batch.id:
                raise HTTPException(status_code=404, detail="Plan no encontrado")
            
            # Verificar que el plan tenga bandejas registradas
            if not plan.bandejas_registradas or plan.bandejas_registradas <= 0:
                raise HTTPException(status_code=400, detail="El producto no tiene bandejas registradas")
            
            bandejas_danadas = int(data.cantidad)
            if bandejas_danadas <= 0:
                raise HTTPException(status_code=400, detail="Debe indicar un número positivo de bandejas")
            if bandejas_danadas > plan.bandejas_registradas:
                raise HTTPException(status_code=400, detail=f"No hay suficientes bandejas. Máximo: {plan.bandejas_registradas}")
            
            # Calcular masa recuperada
            peso_unitario_kg = plan.peso_unitario_g / 1000.0
            unidades_por_bandeja = plan.unidades_por_bandeja
            masa_recuperada = bandejas_danadas * unidades_por_bandeja * peso_unitario_kg
            
            # Verificar que no supere la masa asignada actual
            if masa_recuperada > plan.masa_asignada_kg + 0.01:
                raise HTTPException(status_code=400, detail="La masa a recuperar supera la masa asignada al producto")
            
            # Restar del plan
            plan.masa_asignada_kg -= masa_recuperada
            plan.bandejas_registradas -= bandejas_danadas
            plan.unidades_formadas = plan.bandejas_registradas * unidades_por_bandeja
            
            # Restar del batch global
            batch.masa_total_kg -= masa_recuperada
            
            descripcion_extra = f" Se recuperaron {bandejas_danadas} bandejas ({masa_recuperada:.2f} kg). Nuevas bandejas: {plan.bandejas_registradas}."
            
            # Incrementar stock de masa recuperada (como antes)
            masa_rec_ing = db.query(models.Ingrediente).filter(models.Ingrediente.nombre == "Masa recuperada").first()
            if not masa_rec_ing:
                masa_rec_ing = models.Ingrediente(nombre="Masa recuperada", costo_por_unidad=0.35, unidad_medida="kg")
                db.add(masa_rec_ing)
                db.commit()
            inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == masa_rec_ing.id).first()
            if not inventario:
                inventario = models.Inventario(ingrediente_id=masa_rec_ing.id, stock_actual=0)
                db.add(inventario)
            inventario.stock_actual += masa_recuperada
            inventario.ultima_actualizacion = datetime.now()
            
            # Registrar movimiento
            tipo_mov = db.query(models.TipoMovimiento).filter(models.TipoMovimiento.codigo == 'RECUP_MASA').first()
            if not tipo_mov:
                tipo_mov = models.TipoMovimiento(codigo='RECUP_MASA', nombre='Recuperación masa', signo=1, activo=True)
                db.add(tipo_mov)
                db.commit()
            mov = models.MovimientoInventario(
                ingrediente_id=masa_rec_ing.id,
                tipo_movimiento_id=tipo_mov.id,
                cantidad=masa_recuperada,
                stock_antes=inventario.stock_actual - masa_recuperada,
                stock_despues=inventario.stock_actual,
                motivo=f"Recuperación {bandejas_danadas} bandejas plan {plan.id} batch {batch.numero_batch}",
                referencia_id=batch.id,
                usuario_id=current_user.id
            )
            db.add(mov)
            costo_evento = 0
            descripcion = (data.descripcion or "") + descripcion_extra
            
            # Actualizar también el lote del plan (opcional, para futuras referencias)
            # No se genera nuevo lote hasta el empacado.
            
        else:
            # Recuperación general (sin plan) – mantener la lógica anterior (en kg)
            # ... (código que ya tenías para recuperación general)
            pass
        
        evento = models.EventoProduccion(
            batch_id=batch.id,
            plan_id=data.plan_id,
            etapa=data.etapa,
            tipo=data.tipo,
            ingrediente_id=data.ingrediente_id,
            cantidad=data.cantidad if data.plan_id is None else masa_recuperada,  # guardar en kg
            costo_adicional=costo_evento,
            descripcion=descripcion
        )
        db.add(evento)
        db.commit()
        return {"message": "Evento registrado", "evento_id": evento.id}
    
    elif data.tipo == "uso_masa_recuperada":
        masa_rec = db.query(models.Ingrediente).filter(models.Ingrediente.nombre == "Masa recuperada").first()
        if not masa_rec:
            raise HTTPException(status_code=404, detail="Masa recuperada no definida")
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == masa_rec.id).first()
        if not inventario or inventario.stock_actual < data.cantidad:
            raise HTTPException(status_code=400, detail="Stock insuficiente")
        inventario.stock_actual -= data.cantidad
        inventario.ultima_actualizacion = datetime.now()
        batch.masa_total_kg += data.cantidad
        costo_adicional = data.cantidad * masa_rec.costo_por_unidad
        orden.costo_total = (orden.costo_total or 0) + costo_adicional
        costo_evento = costo_adicional
    
    elif data.tipo == "merma_pan":
        if not plan:
            raise HTTPException(status_code=400, detail="Se requiere plan_id")
        plan.unidades_defectuosas = (plan.unidades_defectuosas or 0) + int(data.cantidad)
        costo_evento = 0
    
    evento = models.EventoProduccion(
        batch_id=batch.id,
        plan_id=data.plan_id,
        etapa=data.etapa,
        tipo=data.tipo,
        ingrediente_id=data.ingrediente_id,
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
    etapas = ["pesando_miscelaneos", "mezclando", "formando", "fermentando", 
              "horneando", "enfriando", "empacando", "completado"]
    resultado = {etapa: [] for etapa in etapas}
    for batch in batches:
        orden = batch.orden
        planes_info = []
        for plan in batch.planes:
            planes_info.append({
                "plan_id": plan.id,
                "producto": plan.producto.nombre,
                "producto_id": plan.producto_id,
                "masa_asignada": plan.masa_asignada_kg,
                "unidades_por_bandeja": plan.unidades_por_bandeja or plan.producto.unidades_por_bandeja,
                "peso_unitario_g": plan.peso_unitario_g or plan.producto.peso_unitario_g,
                "presentacion": plan.presentacion or plan.producto.presentacion,
                "bandejas": plan.bandejas_registradas,
                "unidades_formadas": plan.unidades_formadas,
                "defectuosos": plan.unidades_defectuosas,
                "paquetes_buenos": plan.paquetes_buenos,
                "lote": plan.lote
            })
        resultado[batch.etapa].append({
            "batch_id": batch.id,
            "numero_batch": batch.numero_batch,
            "orden_id": orden.id,
            "numero_orden": orden.numero_orden_int,
            "fecha_planificada": orden.fecha_planificada.isoformat(),
            "masa_total_kg": batch.masa_total_kg,
            "etapa": batch.etapa,
            "formula_id": batch.formula_id, 
            "planes": planes_info
        })
    return resultado

@router.get("/ordenes")
def get_ordenes(
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    """Lista todas las órdenes con sus batches y planes (sin importar etapa)"""
    ordenes = db.query(models.OrdenProduccion).order_by(models.OrdenProduccion.id.desc()).all()
    resultado = []
    for orden in ordenes:
        orden_data = {
            "id": orden.id,
            "numero_orden": orden.numero_orden_int,
            "fecha_planificada": orden.fecha_planificada.isoformat(),
            "estado": orden.estado,
            "fecha_inicio": orden.fecha_inicio.isoformat() if orden.fecha_inicio else None,
            "fecha_fin": orden.fecha_fin.isoformat() if orden.fecha_fin else None,
            "batches": []
        }
        for batch in orden.batches:
            batch_data = {
                "id": batch.id,
                "numero_batch": batch.numero_batch,
                "masa_total_kg": batch.masa_total_kg,
                "etapa": batch.etapa,
                "planes": []
            }
            for plan in batch.planes:
                plan_data = {
                    "id": plan.id,
                    "producto_id": plan.producto_id,
                    "producto_nombre": plan.producto.nombre,
                    "masa_asignada_kg": plan.masa_asignada_kg,
                    "unidades_por_bandeja": plan.unidades_por_bandeja,
                    "peso_unitario_g": plan.peso_unitario_g,
                    "presentacion": plan.presentacion,
                    "estado": plan.estado
                }
                batch_data["planes"].append(plan_data)
            orden_data["batches"].append(batch_data)
        resultado.append(orden_data)
    return resultado

@router.post("/batch/asignar-productos")
def asignar_productos_batch(
    data: AsignarProductosBatchRequest,
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    batch = db.query(models.BatchProduccion).filter(models.BatchProduccion.id == data.batch_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Batch no encontrado")
    if batch.etapa != "formando" and batch.etapa != "pesando_miscelaneos":
        raise HTTPException(status_code=400, detail="Solo se pueden asignar productos en formando o antes")
    
    # Validar que todos los productos pertenezcan a la misma fórmula del batch (cómo obtener fórmula? Asociada a la orden? Necesitamos guardar formula_id en orden o batch)
    # Por simplicidad, asumimos que la fórmula se puede obtener del primer producto o de un campo en batch. Mejor agregar formula_id a BatchProduccion.
    # Pero para avanzar, asumimos que el usuario validó en frontend.
    
    suma_masas = sum(p.masa_asignada_kg for p in data.planes)
    if suma_masas > batch.masa_total_kg + 0.01:
        raise HTTPException(status_code=400, detail=f"La suma de masas asignadas ({suma_masas:.2f}) supera la masa total del batch ({batch.masa_total_kg:.2f})")
    
    # Eliminar planes anteriores (si los hubiera)
    db.query(models.BatchPlan).filter(models.BatchPlan.batch_id == batch.id).delete()
    
    # Crear nuevos planes
    for plan in data.planes:
        producto = db.query(models.Producto).filter(models.Producto.id == plan.producto_id).first()
        if not producto:
            raise HTTPException(status_code=404, detail=f"Producto {plan.producto_id} no encontrado")
        nuevo_plan = models.BatchPlan(
            batch_id=batch.id,
            producto_id=plan.producto_id,
            masa_asignada_kg=plan.masa_asignada_kg,
            unidades_por_bandeja=plan.unidades_por_bandeja or producto.unidades_por_bandeja,
            peso_unitario_g=plan.peso_unitario_g or producto.peso_unitario_g,
            presentacion=plan.presentacion or producto.presentacion,
            estado="pendiente"
        )
        db.add(nuevo_plan)
    
    db.commit()
    return {"message": "Productos asignados correctamente", "batch_id": batch.id}