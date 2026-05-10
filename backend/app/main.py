from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import ingredientes, formulas, productos, costos, auth, produccion,dashboard,reportes,inventario

app = FastAPI(title="Panificadora Costos API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(ingredientes.router)
app.include_router(formulas.router)
app.include_router(productos.router)
app.include_router(costos.router)
app.include_router(produccion.router)
app.include_router(dashboard.router)
app.include_router(reportes.router)
app.include_router(inventario.router)

@app.get("/")
def root():
    return {"message": "API Panificadora Costos", "status": "running"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}
