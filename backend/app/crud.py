from sqlalchemy.orm import Session
from app import models, schemas

# ============ CRUD Ingredientes ============
def get_ingrediente(db: Session, ingrediente_id: int):
    return db.query(models.Ingrediente).filter(models.Ingrediente.id == ingrediente_id).first()

def get_ingredientes(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Ingrediente).offset(skip).limit(limit).all()

def create_ingrediente(db: Session, ingrediente: schemas.IngredienteCreate):
    db_ingrediente = models.Ingrediente(**ingrediente.model_dump())
    db.add(db_ingrediente)
    db.commit()
    db.refresh(db_ingrediente)
    return db_ingrediente

def update_ingrediente(db: Session, ingrediente_id: int, ingrediente: schemas.IngredienteCreate):
    db_ingrediente = get_ingrediente(db, ingrediente_id)
    if db_ingrediente:
        for key, value in ingrediente.model_dump().items():
            setattr(db_ingrediente, key, value)
        db.commit()
        db.refresh(db_ingrediente)
    return db_ingrediente

def delete_ingrediente(db: Session, ingrediente_id: int):
    db_ingrediente = get_ingrediente(db, ingrediente_id)
    if db_ingrediente:
        db.delete(db_ingrediente)
        db.commit()
        return True
    return False

# ============ CRUD Fórmulas ============
def get_formula(db: Session, formula_id: int):
    return db.query(models.Formula).filter(models.Formula.id == formula_id).first()

def get_formulas(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Formula).offset(skip).limit(limit).all()

def create_formula(db: Session, formula: schemas.FormulaCreate):
    db_formula = models.Formula(
        nombre=formula.nombre,
        descripcion=formula.descripcion,
        rendimiento_masa_kg=formula.rendimiento_masa_kg,
        capacidad_kg_por_batch=formula.capacidad_kg_por_batch   # <-- NUEVO
    )
    db.add(db_formula)
    db.commit()
    db.refresh(db_formula)
    
    # Agregar ingredientes
    for ing in formula.ingredientes:
        db_ingrediente = models.FormulaIngrediente(
            formula_id=db_formula.id,
            ingrediente_id=ing.ingrediente_id,
            cantidad=ing.cantidad
        )
        db.add(db_ingrediente)
    db.commit()
    db.refresh(db_formula)
    return db_formula

def update_formula(db: Session, formula_id: int, formula: schemas.FormulaUpdate):
    db_formula = db.query(models.Formula).filter(models.Formula.id == formula_id).first()
    if not db_formula:
        return None
    
    db_formula.nombre = formula.nombre
    db_formula.descripcion = formula.descripcion
    db_formula.rendimiento_masa_kg = formula.rendimiento_masa_kg
    db_formula.capacidad_kg_por_batch = formula.capacidad_kg_por_batch   # <-- NUEVO
    
    # Reemplazar ingredientes
    db.query(models.FormulaIngrediente).filter(models.FormulaIngrediente.formula_id == formula_id).delete()
    for ing in formula.ingredientes:
        db_ingrediente = models.FormulaIngrediente(
            formula_id=db_formula.id,
            ingrediente_id=ing.ingrediente_id,
            cantidad=ing.cantidad
        )
        db.add(db_ingrediente)
    
    db.commit()
    db.refresh(db_formula)
    return db_formula

def delete_formula(db: Session, formula_id: int):
    db_formula = get_formula(db, formula_id)
    if db_formula:
        db.delete(db_formula)
        db.commit()
        return True
    return False

# ============ CRUD Productos ============
def get_producto(db: Session, producto_id: int):
    return db.query(models.Producto).filter(models.Producto.id == producto_id).first()

def get_productos(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Producto).offset(skip).limit(limit).all()

def create_producto(db: Session, producto: schemas.ProductoCreate):
    db_producto = models.Producto(**producto.model_dump())
    db.add(db_producto)
    db.commit()
    db.refresh(db_producto)
    return db_producto

def update_producto(db: Session, producto_id: int, producto: schemas.ProductoCreate):
    db_producto = get_producto(db, producto_id)
    if db_producto:
        for key, value in producto.model_dump().items():
            setattr(db_producto, key, value)
        db.commit()
        db.refresh(db_producto)
    return db_producto

def delete_producto(db: Session, producto_id: int):
    db_producto = get_producto(db, producto_id)
    if db_producto:
        db.delete(db_producto)
        db.commit()
        return True
    return False
