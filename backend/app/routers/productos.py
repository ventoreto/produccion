from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import database, models, schemas

router = APIRouter(prefix="/api/productos", tags=["productos"])

@router.get("/", response_model=List[schemas.Producto])
def get_productos(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(database.get_db)
):
    productos = db.query(models.Producto).offset(skip).limit(limit).all()
    return productos

@router.get("/{producto_id}", response_model=schemas.Producto)
def get_producto(
    producto_id: int,
    db: Session = Depends(database.get_db)
):
    producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return producto

@router.post("/", response_model=schemas.Producto)
def create_producto(
    producto: schemas.ProductoCreate,
    db: Session = Depends(database.get_db)
):
    # Verificar que la fórmula existe
    formula = db.query(models.Formula).filter(models.Formula.id == producto.formula_id).first()
    if not formula:
        raise HTTPException(status_code=400, detail="Fórmula no encontrada")
    
    db_producto = models.Producto(
        nombre=producto.nombre,
        presentacion=producto.presentacion,
        peso_unitario_g=producto.peso_unitario_g,
        formula_id=producto.formula_id,
        unidades_por_bandeja=producto.unidades_por_bandeja
    )
    db.add(db_producto)
    db.commit()
    db.refresh(db_producto)
    return db_producto

@router.put("/{producto_id}", response_model=schemas.Producto)
def update_producto(
    producto_id: int,
    producto: schemas.ProductoUpdate,
    db: Session = Depends(database.get_db)
):
    db_producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not db_producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    
    # Verificar fórmula si cambia
    if producto.formula_id != db_producto.formula_id:
        formula = db.query(models.Formula).filter(models.Formula.id == producto.formula_id).first()
        if not formula:
            raise HTTPException(status_code=400, detail="Fórmula no encontrada")
    
    db_producto.nombre = producto.nombre
    db_producto.presentacion = producto.presentacion
    db_producto.peso_unitario_g = producto.peso_unitario_g
    db_producto.formula_id = producto.formula_id
    db_producto.unidades_por_bandeja = producto.unidades_por_bandeja
    
    db.commit()
    db.refresh(db_producto)
    return db_producto

@router.delete("/{producto_id}")
def delete_producto(
    producto_id: int,
    db: Session = Depends(database.get_db)
):
    db_producto = db.query(models.Producto).filter(models.Producto.id == producto_id).first()
    if not db_producto:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    db.delete(db_producto)
    db.commit()
    return {"message": "Producto eliminado"}