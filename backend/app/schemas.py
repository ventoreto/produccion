from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List

# Ingrediente Schemas
class IngredienteBase(BaseModel):
    nombre: str
    costo_por_unidad: float
    unidad_medida: str

class IngredienteCreate(IngredienteBase):
    pass

class IngredienteUpdate(IngredienteBase):
    pass

class Ingrediente(IngredienteBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Fórmula Schemas
class FormulaIngredienteBase(BaseModel):
    ingrediente_id: int
    cantidad: float

class FormulaIngredienteCreate(FormulaIngredienteBase):
    pass

class FormulaIngrediente(FormulaIngredienteBase):
    id: int
    formula_id: int
    ingrediente: Optional[Ingrediente] = None

    class Config:
        from_attributes = True

class FormulaBase(BaseModel):
    nombre: str
    descripcion: Optional[str] = None
    rendimiento_masa_kg: float
    capacidad_kg_por_batch: float = 70   # <-- NUEVO CAMPO

class FormulaCreate(FormulaBase):
    ingredientes: List[FormulaIngredienteCreate]

class FormulaUpdate(FormulaBase):
    ingredientes: List[FormulaIngredienteCreate]

class Formula(FormulaBase):
    id: int
    created_at: datetime
    ingredientes: List[FormulaIngrediente] = []

    class Config:
        from_attributes = True

# Producto Schemas
class ProductoBase(BaseModel):
    nombre: str
    presentacion: str
    peso_unitario_g: float
    formula_id: int
    unidades_por_bandeja: int = 1

class ProductoCreate(ProductoBase):
    pass

class ProductoUpdate(ProductoBase):
    pass

class Producto(ProductoBase):
    id: int
    created_at: datetime
    formula: Optional[Formula] = None

    class Config:
        from_attributes = True

# Registro Costo Schemas
class RegistroCostoBase(BaseModel):
    producto_id: int
    fecha: datetime
    costo_total_masa: float
    costo_por_unidad: float
    cantidad_producida: int

class RegistroCostoCreate(RegistroCostoBase):
    pass

class RegistroCosto(RegistroCostoBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Usuario Schemas
class UsuarioBase(BaseModel):
    nombre: str
    email: str
    rol: str = "usuario"
    activo: bool = True

class UsuarioCreate(UsuarioBase):
    password: str

class UsuarioUpdate(UsuarioBase):
    password: Optional[str] = None

class Usuario(UsuarioBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True