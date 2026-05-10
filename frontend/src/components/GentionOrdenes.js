import React, { useState, useEffect } from 'react';
import api from '../services/api';

const GestionOrdenes = () => {
  const [ordenes, setOrdenes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [mostrarFormOrden, setMostrarFormOrden] = useState(false);
  const [fechaPlanificada, setFechaPlanificada] = useState(new Date().toISOString().split('T')[0]);
  const [formulaSeleccionada, setFormulaSeleccionada] = useState('');
  const [cantidadBatches, setCantidadBatches] = useState(1);
  const [observaciones, setObservaciones] = useState('');
  const [formulas, setFormulas] = useState([]);

  // Estados para crear batch (ya no se usa porque los batches se crean automáticamente)
  // Pero mantenemos la carga de fórmulas para el selector

  useEffect(() => {
    const fetchFormulas = async () => {
      try {
        const response = await api.get('/formulas');
        setFormulas(response.data);
      } catch (err) {
        console.error('Error cargando fórmulas:', err);
      }
    };
    fetchFormulas();
    cargarOrdenes();
  }, []);

  const cargarOrdenes = async () => {
    setCargando(true);
    try {
      const response = await api.get('/produccion/ordenes');
      setOrdenes(response.data);
      setError(null);
    } catch (err) {
      console.error(err);
      setError('Error al cargar órdenes');
    } finally {
      setCargando(false);
    }
  };

  const crearOrden = async (e) => {
    e.preventDefault();
    try {
      await api.post('/produccion/crear-orden', {
        fecha_planificada: fechaPlanificada,
        formula_id: parseInt(formulaSeleccionada),
        cantidad_batches: cantidadBatches,
        observaciones: observaciones
      });
      setMostrarFormOrden(false);
      setFechaPlanificada(new Date().toISOString().split('T')[0]);
      setFormulaSeleccionada('');
      setCantidadBatches(1);
      setObservaciones('');
      cargarOrdenes();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al crear orden');
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>📋 Órdenes de Producción</h2>
      <button onClick={() => setMostrarFormOrden(true)} style={{ marginBottom: '20px' }}>+ Nueva Orden</button>

      {/* Formulario nueva orden */}
      {mostrarFormOrden && (
        <div style={{ border: '1px solid #ccc', padding: '15px', marginBottom: '20px', borderRadius: '5px' }}>
          <h3>Crear nueva orden</h3>
          <form onSubmit={crearOrden}>
            <div style={{ marginBottom: '10px' }}>
              <label>Fecha planificada: </label>
              <input type="date" value={fechaPlanificada} onChange={e => setFechaPlanificada(e.target.value)} required />
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label>Fórmula (masa base): </label>
              <select value={formulaSeleccionada} onChange={e => setFormulaSeleccionada(e.target.value)} required>
                <option value="">-- Seleccione fórmula --</option>
                {formulas.map(f => (
                  <option key={f.id} value={f.id}>{f.nombre} (capacidad: {f.capacidad_kg_por_batch} kg/batch)</option>
                ))}
              </select>
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label>Cantidad de batches: </label>
              <input type="number" min="1" value={cantidadBatches} onChange={e => setCantidadBatches(parseInt(e.target.value))} required />
            </div>
            <div style={{ marginBottom: '10px' }}>
              <label>Observaciones: </label>
              <textarea value={observaciones} onChange={e => setObservaciones(e.target.value)} />
            </div>
            <button type="submit">Guardar orden</button>
            <button type="button" onClick={() => setMostrarFormOrden(false)} style={{ marginLeft: '10px' }}>Cancelar</button>
          </form>
        </div>
      )}

      {/* Lista de órdenes */}
      {cargando && <p>Cargando...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {!cargando && ordenes.length === 0 && <p>No hay órdenes registradas.</p>}
      {ordenes.map(orden => (
        <div key={orden.id} style={{ border: '1px solid #ddd', marginBottom: '15px', padding: '15px', borderRadius: '5px', backgroundColor: '#fafafa' }}>
          <div>
            <h3>Orden #{orden.numero_orden}</h3>
            <p>Fecha planificada: {orden.fecha_planificada} | Estado: <strong>{orden.estado}</strong></p>
            {orden.fecha_inicio && <p>Inicio: {orden.fecha_inicio}</p>}
            {orden.fecha_fin && <p>Fin: {orden.fecha_fin}</p>}
          </div>

          {/* Batches de esta orden (se muestran los creados automáticamente) */}
          {orden.batches && orden.batches.length > 0 && (
            <div style={{ marginTop: '15px' }}>
              <h4>Batches</h4>
              {orden.batches.map(batch => (
                <div key={batch.id} style={{ borderLeft: '3px solid #2196f3', marginLeft: '10px', paddingLeft: '10px', marginBottom: '10px' }}>
                  <div><strong>Batch {batch.numero_batch}</strong> - Masa total: {batch.masa_total_kg} kg - Etapa: {batch.etapa}</div>
                  <div style={{ fontSize: '0.9em' }}>
                    {batch.planes && batch.planes.length > 0 ? (
                      batch.planes.map(plan => (
                        <div key={plan.id} style={{ marginTop: '5px' }}>
                          • {plan.producto_nombre}: {plan.masa_asignada_kg} kg asignados
                          {plan.unidades_por_bandeja && `, bandeja: ${plan.unidades_por_bandeja} und`}
                          {plan.peso_unitario_g && `, peso: ${plan.peso_unitario_g}g`}
                          {plan.presentacion && `, presentación: ${plan.presentacion}`}
                          <span style={{ marginLeft: '10px', color: plan.estado === 'completado' ? 'green' : 'orange' }}>({plan.estado})</span>
                        </div>
                      ))
                    ) : (
                      <span style={{ color: '#999' }}>Sin productos asignados aún</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default GestionOrdenes;