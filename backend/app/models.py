from sqlalchemy import Column, Integer, String, Float, DateTime, Date, ForeignKey, Boolean, Text, TIMESTAMP, text, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base
from datetime import datetime

# ============================================
# MODELOS BASE (ingredientes, formulas, productos)
# ============================================

class Ingrediente(Base):
    __tablename__ = "ingredientes"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), unique=True, nullable=False)
    costo_por_unidad = Column(Float, nullable=False)
    unidad_medida = Column(String(20), nullable=False)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

class Formula(Base):
    __tablename__ = "formulas"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), unique=True, nullable=False)
    descripcion = Column(String, nullable=True)
    rendimiento_masa_kg = Column(Float, nullable=False)
    capacidad_kg_por_batch = Column(Float, default=70)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    ingredientes = relationship("FormulaIngrediente", back_populates="formula", cascade="all, delete-orphan")

class FormulaIngrediente(Base):
    __tablename__ = "formulas_ingredientes"
    id = Column(Integer, primary_key=True, index=True)
    formula_id = Column(Integer, ForeignKey("formulas.id", ondelete="CASCADE"))
    ingrediente_id = Column(Integer, ForeignKey("ingredientes.id", ondelete="CASCADE"))
    cantidad = Column(Float, nullable=False)
    formula = relationship("Formula", back_populates="ingredientes")
    ingrediente = relationship("Ingrediente")

class Producto(Base):
    __tablename__ = "productos"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    presentacion = Column(String(50), nullable=False)       # ej: "12 unidades"
    peso_unitario_g = Column(Float, nullable=False)
    formula_id = Column(Integer, ForeignKey("formulas.id"))
    unidades_por_bandeja = Column(Integer, default=1)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    formula = relationship("Formula")

class RegistroCosto(Base):
    __tablename__ = "registros_costos"
    id = Column(Integer, primary_key=True, index=True)
    producto_id = Column(Integer, ForeignKey("productos.id"))
    fecha = Column(TIMESTAMP, nullable=False)
    costo_total_masa = Column(Float, nullable=False)
    costo_por_unidad = Column(Float, nullable=False)
    cantidad_producida = Column(Integer, nullable=False)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    producto = relationship("Producto")

class Usuario(Base):
    __tablename__ = "usuarios"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    rol = Column(String(50), default='usuario')
    activo = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

# ============================================
# MODELOS DE INVENTARIO DE INGREDIENTES
# ============================================

class TipoMovimiento(Base):
    __tablename__ = "tipos_movimiento"
    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(20), unique=True, nullable=False)
    nombre = Column(String(50), nullable=False)
    descripcion = Column(String)
    signo = Column(Integer, nullable=False)
    tabla_referencia = Column(String(50))
    afecta_costo = Column(Boolean, default=True)
    activo = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

class Inventario(Base):
    __tablename__ = "inventario"
    id = Column(Integer, primary_key=True, index=True)
    ingrediente_id = Column(Integer, ForeignKey("ingredientes.id"), unique=True)
    stock_actual = Column(Float, nullable=False, default=0)
    stock_minimo = Column(Float, nullable=True)
    stock_maximo = Column(Float, nullable=True)
    almacen_id = Column(Integer, ForeignKey("almacenes.id"))
    fecha_vencimiento = Column(TIMESTAMP)
    ultima_actualizacion = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    ingrediente = relationship("Ingrediente")
    almacen = relationship("Almacen")

class MovimientoInventario(Base):
    __tablename__ = "movimientos_inventario"
    id = Column(Integer, primary_key=True, index=True)
    ingrediente_id = Column(Integer, ForeignKey("ingredientes.id"))
    tipo_movimiento_id = Column(Integer, ForeignKey("tipos_movimiento.id"))
    cantidad = Column(Float, nullable=False)
    stock_antes = Column(Float, nullable=False)
    stock_despues = Column(Float, nullable=False)
    motivo = Column(String(100))
    referencia_id = Column(Integer)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"))
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    ingrediente = relationship("Ingrediente")
    tipo_movimiento = relationship("TipoMovimiento")
    usuario = relationship("Usuario")

# ============================================
# MODELOS DE PRODUCCIÓN CON MÚLTIPLES PRODUCTOS POR BATCH
# ============================================

class OrdenProduccion(Base):
    __tablename__ = "ordenes_produccion"
    id = Column(Integer, primary_key=True, index=True)
    numero_orden_int = Column(Integer, unique=True, index=True, server_default=text("nextval('ordenes_produccion_numero_seq')"))
    fecha_planificada = Column(Date, nullable=False)
    fecha_inicio = Column(DateTime, nullable=True)
    fecha_fin = Column(DateTime, nullable=True)
    estado = Column(String(20), default="pendiente")
    usuario_creacion_id = Column(Integer, ForeignKey("usuarios.id"))
    observaciones = Column(Text, default="")
    costo_total_produccion = Column(Float, default=0)
    created_at = Column(DateTime, default=datetime.now)
    usuario_creacion = relationship("Usuario")
    batches = relationship("BatchProduccion", back_populates="orden", cascade="all, delete-orphan")

class BatchProduccion(Base):
    __tablename__ = "batches_produccion"
    id = Column(Integer, primary_key=True, index=True)
    orden_id = Column(Integer, ForeignKey("ordenes_produccion.id", ondelete="CASCADE"))
    numero_batch = Column(Integer, nullable=False)
    masa_total_kg = Column(Float, nullable=False)          # masa real de este batch (kg)
    etapa = Column(String(50), default="pesando_miscelaneos")
    estado = Column(String(20), default="en_proceso")
    fecha_inicio = Column(DateTime, nullable=True)
    fecha_fin = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    formula_id = Column(Integer, ForeignKey("formulas.id"), nullable=True) 
    orden = relationship("OrdenProduccion", back_populates="batches")
    planes = relationship("BatchPlan", back_populates="batch", cascade="all, delete-orphan")
    eventos = relationship("EventoProduccion", back_populates="batch", cascade="all, delete-orphan")

class BatchPlan(Base):
    __tablename__ = "batch_planes"
    __table_args__ = (UniqueConstraint('batch_id', 'producto_id', name='unique_batch_producto'),)
    id = Column(Integer, primary_key=True, index=True)
    batch_id = Column(Integer, ForeignKey("batches_produccion.id", ondelete="CASCADE"))
    producto_id = Column(Integer, ForeignKey("productos.id"))
    masa_asignada_kg = Column(Float, nullable=False)        # kg de masa destinados a este producto
    unidades_por_bandeja = Column(Integer, nullable=True)   # anulación opcional
    peso_unitario_g = Column(Integer, nullable=True)
    presentacion = Column(String(50), nullable=True)
    bandejas_registradas = Column(Integer, nullable=True)
    unidades_formadas = Column(Integer, nullable=True)
    unidades_defectuosas = Column(Integer, default=0)
    unidades_buenas = Column(Integer, nullable=True)
    paquetes_buenos = Column(Integer, nullable=True)
    lote = Column(String(50), nullable=True)
    estado = Column(String(20), default="pendiente")
    created_at = Column(DateTime, default=datetime.now)
    batch = relationship("BatchProduccion", back_populates="planes")
    producto = relationship("Producto")
    eventos = relationship("EventoProduccion", back_populates="plan", cascade="all, delete-orphan")

class EventoProduccion(Base):
    __tablename__ = "eventos_produccion"
    id = Column(Integer, primary_key=True, index=True)
    batch_id = Column(Integer, ForeignKey("batches_produccion.id", ondelete="CASCADE"))
    plan_id = Column(Integer, ForeignKey("batch_planes.id", ondelete="CASCADE"), nullable=True)
    etapa = Column(String(50), nullable=False)
    tipo = Column(String(30), nullable=False)
    ingrediente_id = Column(Integer, ForeignKey("ingredientes.id"), nullable=True)
    cantidad = Column(Float, nullable=False)
    costo_adicional = Column(Float, default=0)
    descripcion = Column(Text)
    created_at = Column(DateTime, default=datetime.now)
    batch = relationship("BatchProduccion", back_populates="eventos")
    plan = relationship("BatchPlan", back_populates="eventos")
    ingrediente = relationship("Ingrediente")

class InventarioProducto(Base):
    __tablename__ = "inventario_productos"
    id = Column(Integer, primary_key=True, index=True)
    producto_id = Column(Integer, ForeignKey("productos.id"))
    lote = Column(String(50), nullable=False)
    stock_actual = Column(Integer, nullable=False, default=0)
    stock_minimo = Column(Integer, default=0)
    fecha_produccion = Column(TIMESTAMP, default=datetime.now)
    fecha_vencimiento = Column(TIMESTAMP)
    ultima_actualizacion = Column(TIMESTAMP, default=datetime.now)
    __table_args__ = (UniqueConstraint('producto_id', 'lote', name='uq_producto_lote'),)
    producto = relationship("Producto")

# ============================================
# MODELOS AUXILIARES (almacenes, compras, mermas, operadores, etc.)
# ============================================

class Almacen(Base):
    __tablename__ = "almacenes"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    codigo = Column(String(20), unique=True, nullable=False)
    tipo = Column(String(50), default='materia_prima')
    ubicacion_fisica = Column(String(200))
    responsable = Column(String(100))
    activo = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

class Compra(Base):
    __tablename__ = "compras"
    id = Column(Integer, primary_key=True, index=True)
    numero_factura = Column(String(50), unique=True)
    proveedor = Column(String(100))
    fecha = Column(TIMESTAMP, nullable=False)
    total_compra = Column(Float)
    estado = Column(String(20), default='recibido')
    usuario_id = Column(Integer, ForeignKey("usuarios.id"))
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

class Merma(Base):
    __tablename__ = "mermas"
    id = Column(Integer, primary_key=True, index=True)
    ingrediente_id = Column(Integer, ForeignKey("ingredientes.id"))
    cantidad = Column(Float, nullable=False)
    tipo = Column(String(50))
    orden_id = Column(Integer, ForeignKey("ordenes_produccion.id"))
    motivo = Column(String)
    usuario_id = Column(Integer, ForeignKey("usuarios.id"))
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))

class ProduccionDiaria(Base):
    __tablename__ = "produccion_diaria"
    id = Column(Integer, primary_key=True, index=True)
    fecha = Column(Date, nullable=False)
    batch_id = Column(Integer, ForeignKey("batches_produccion.id"))
    plan_id = Column(Integer, ForeignKey("batch_planes.id"))
    cantidad_producida = Column(Integer)
    cantidad_defectuosa = Column(Integer, default=0)
    tiempo_inicio = Column(TIMESTAMP)
    tiempo_fin = Column(TIMESTAMP)
    observaciones = Column(String)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))
    batch = relationship("BatchProduccion")
    plan = relationship("BatchPlan")

class Operador(Base):
    __tablename__ = "operadores"
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(100), nullable=False)
    codigo = Column(String(20), unique=True)
    cargo = Column(String(50))
    telefono = Column(String(20))
    email = Column(String(100))
    activo = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP, server_default=text('CURRENT_TIMESTAMP'))