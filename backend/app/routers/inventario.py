from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import Optional
from app import database, models

router = APIRouter(prefix="/api/inventario", tags=["inventario"])

@router.get("/")
def get_inventario(
    ingrediente_id: Optional[int] = None,
    db: Session = Depends(database.get_db)
):
    if ingrediente_id:
        inventario = db.query(models.Inventario).filter(models.Inventario.ingrediente_id == ingrediente_id).first()
        if not inventario:
            raise HTTPException(status_code=404, detail="Inventario no encontrado para ese ingrediente")
        return {"ingrediente_id": inventario.ingrediente_id, "stock_actual": inventario.stock_actual}
    else:
        inventarios = db.query(models.Inventario).all()
        return [{"ingrediente_id": i.ingrediente_id, "stock_actual": i.stock_actual} for i in inventarios]
