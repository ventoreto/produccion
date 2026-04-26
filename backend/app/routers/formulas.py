from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas, database

router = APIRouter(prefix="/api/formulas", tags=["formulas"])

@router.get("/", response_model=List[schemas.Formula])
def get_formulas(skip: int = 0, limit: int = 100, db: Session = Depends(database.get_db)):
    return crud.get_formulas(db, skip=skip, limit=limit)

@router.get("/{formula_id}", response_model=schemas.Formula)
def get_formula(formula_id: int, db: Session = Depends(database.get_db)):
    formula = crud.get_formula(db, formula_id)
    if not formula:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    return formula

@router.post("/", response_model=schemas.Formula, status_code=status.HTTP_201_CREATED)
def create_formula(formula: schemas.FormulaCreate, db: Session = Depends(database.get_db)):
    return crud.create_formula(db, formula)

@router.put("/{formula_id}", response_model=schemas.Formula)
def update_formula(formula_id: int, formula: schemas.FormulaCreate, db: Session = Depends(database.get_db)):
    updated = crud.update_formula(db, formula_id, formula)
    if not updated:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    return updated

@router.delete("/{formula_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_formula(formula_id: int, db: Session = Depends(database.get_db)):
    deleted = crud.delete_formula(db, formula_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Fórmula no encontrada")
    return None
