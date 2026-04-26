from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app import database, auth, auth_schemas, models

router = APIRouter(prefix="/api/auth", tags=["autenticacion"])

@router.post("/registro", response_model=auth_schemas.Token)
def registro(usuario: auth_schemas.UsuarioCreate, db: Session = Depends(database.get_db)):
    # Verificar si el email ya existe
    existing_user = db.query(models.Usuario).filter(models.Usuario.email == usuario.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email ya registrado")
    
    # Crear nuevo usuario
    hashed_password = auth.get_password_hash(usuario.password)
    db_usuario = models.Usuario(
        nombre=usuario.nombre,
        email=usuario.email,
        password_hash=hashed_password,
        rol="usuario"
    )
    db.add(db_usuario)
    db.commit()
    db.refresh(db_usuario)
    
    # Crear token
    access_token = auth.create_access_token(data={"sub": db_usuario.email})
    
    # Convertir modelo a schema manualmente
    usuario_response = auth_schemas.UsuarioResponse(
        id=db_usuario.id,
        nombre=db_usuario.nombre,
        email=db_usuario.email,
        rol=db_usuario.rol,
        activo=db_usuario.activo,
        created_at=db_usuario.created_at
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "usuario": usuario_response
    }

@router.post("/login", response_model=auth_schemas.Token)
def login(login_data: auth_schemas.UsuarioLogin, db: Session = Depends(database.get_db)):
    user = auth.authenticate_user(db, login_data.email, login_data.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email o contraseña incorrectos",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = auth.create_access_token(data={"sub": user.email})
    
    # Convertir modelo a schema manualmente
    usuario_response = auth_schemas.UsuarioResponse(
        id=user.id,
        nombre=user.nombre,
        email=user.email,
        rol=user.rol,
        activo=user.activo,
        created_at=user.created_at
    )
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "usuario": usuario_response
    }

@router.get("/me", response_model=auth_schemas.UsuarioResponse)
def get_me(current_user: models.Usuario = Depends(auth.get_current_active_user)):
    return auth_schemas.UsuarioResponse(
        id=current_user.id,
        nombre=current_user.nombre,
        email=current_user.email,
        rol=current_user.rol,
        activo=current_user.activo,
        created_at=current_user.created_at
    )
