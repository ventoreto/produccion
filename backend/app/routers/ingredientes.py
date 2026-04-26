from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas, database

router = APIRouter(prefix="/api/ingredientes", tags=["ingredientes"])

@router.get("/", response_model=List[schemas.Ingrediente])
def get_ingredientes(skip: int = 0, limit: int = 100, db: Session = Depends(database.get_db)):
    return crud.get_ingredientes(db, skip=skip, limit=limit)

@router.get("/{ingrediente_id}", response_model=schemas.Ingrediente)
def get_ingrediente(ingrediente_id: int, db: Session = Depends(database.get_db)):
    ingrediente = crud.get_ingrediente(db, ingrediente_id)
    if not ingrediente:
        raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
    return ingrediente

@router.post("/", response_model=schemas.Ingrediente, status_code=status.HTTP_201_CREATED)
def create_ingrediente(ingrediente: schemas.IngredienteCreate, db: Session = Depends(database.get_db)):
    return crud.create_ingrediente(db, ingrediente)

@router.put("/{ingrediente_id}", response_model=schemas.Ingrediente)
def update_ingrediente(ingrediente_id: int, ingrediente: schemas.IngredienteCreate, db: Session = Depends(database.get_db)):
    updated = crud.update_ingrediente(db, ingrediente_id, ingrediente)
    if not updated:
        raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
    return updated

@router.delete("/{ingrediente_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ingrediente(ingrediente_id: int, db: Session = Depends(database.get_db)):
    deleted = crud.delete_ingrediente(db, ingrediente_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Ingrediente no encontrado")
    return None
