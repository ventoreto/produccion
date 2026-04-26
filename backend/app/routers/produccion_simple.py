@router.post("/completar-produccion-simple", response_model=CompletarProduccionResponse)
def completar_produccion_simple(
    data: CompletarProduccionRequest,
    db: Session = Depends(database.get_db),
    current_user: models.Usuario = Depends(auth.get_current_active_user)
):
    """Versión simplificada para pruebas"""
    try:
        orden = db.query(models.OrdenProduccion).filter(models.OrdenProduccion.id == data.orden_id).first()
        if not orden:
            raise HTTPException(status_code=404, detail="Orden no encontrada")
        
        if orden.estado != "en_produccion":
            raise HTTPException(status_code=400, detail=f"La orden debe estar 'en_produccion'. Estado actual: {orden.estado}")
        
        cantidad_producida = data.cantidad_producida if data.cantidad_producida else orden.cantidad_planificada
        
        # Actualizar orden
        orden.estado = "completada"
        orden.cantidad_producida = cantidad_producida
        orden.fecha_fin = datetime.now()
        
        db.commit()
        
        return CompletarProduccionResponse(
            orden_id=orden.id,
            numero_orden=orden.numero_orden,
            estado=orden.estado,
            cantidad_producida=cantidad_producida,
            cantidad_defectuosa=data.cantidad_defectuosa,
            producto_terminado_id=None,
            mensaje=f"Orden {orden.numero_orden} completada (versión simplificada)"
        )
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error: {e}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
