import React, { useState, useEffect } from 'react';
import api from '../services/api';

const TableroKanban = () => {
  const [batches, setBatches] = useState({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [stockMasaRecuperada, setStockMasaRecuperada] = useState(0);
  const [productos, setProductos] = useState([]);

  // Modal de bandejas (etapa formando)
  const [modalBandejasVisible, setModalBandejasVisible] = useState(false);
  const [batchSeleccionado, setBatchSeleccionado] = useState(null);
  const [itemsBandejas, setItemsBandejas] = useState([]);
  const [productosFiltrados, setProductosFiltrados] = useState([]);
  const [masaTotalBatch, setMasaTotalBatch] = useState(0);
  const [sumaMasas, setSumaMasas] = useState(0);
  const [restante, setRestante] = useState(0);

  // Modal de defectuosos (etapa empacando)
  const [modalDefectuososVisible, setModalDefectuososVisible] = useState(false);
  const [batchEmpacando, setBatchEmpacando] = useState(null);
  const [defectuososItems, setDefectuososItems] = useState([]);

  // Modal de incidencias
  const [modalIncidenciaVisible, setModalIncidenciaVisible] = useState(false);
  const [incidenciaData, setIncidenciaData] = useState({
    batch_id: null,
    plan_id: null,
    tipo: '',
    cantidad: '',
    ingrediente_id: '',
    descripcion: ''
  });
  const [ingredientes, setIngredientes] = useState([]);

  // ========== Carga de datos ==========
  const cargarTablero = async () => {
    setCargando(true);
    try {
      const response = await api.get('/produccion/tablero');
      setBatches(response.data);
      setError(null);
      await cargarStockMasaRecuperada();
      await cargarProductos();
    } catch (err) {
      console.error(err);
      setError('Error al cargar el tablero');
    } finally {
      setCargando(false);
    }
  };

  const cargarStockMasaRecuperada = async () => {
    try {
      const res = await api.get('/ingredientes');
      const masaRec = res.data.find(i => i.nombre === 'Masa recuperada');
      if (masaRec) {
        const invRes = await api.get(`/inventario?ingrediente_id=${masaRec.id}`);
        setStockMasaRecuperada(invRes.data?.stock_actual || 0);
      }
    } catch (err) {
      console.error('Error al cargar stock masa recuperada', err);
    }
  };

  const cargarProductos = async () => {
    try {
      const res = await api.get('/productos');
      setProductos(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const cargarIngredientes = async () => {
    try {
      const res = await api.get('/ingredientes');
      setIngredientes(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    cargarTablero();
    cargarIngredientes();
  }, []);

  // ========== Avance genérico de etapa ==========
  const avanzarEtapa = async (batch) => {
    try {
      await api.post('/produccion/batch/avanzar-etapa', { batch_id: batch.batch_id });
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al avanzar etapa');
    }
  };

  // ========== Modal de bandejas (formando) ==========
  const abrirModalBandejas = (batch) => {
    if (batch.etapa !== 'formando') {
      alert('Esta etapa no permite registrar bandejas');
      return;
    }
    const filtrados = productos.filter(p => p.formula_id === batch.formula_id);
    setProductosFiltrados(filtrados);
    setBatchSeleccionado(batch);
    setMasaTotalBatch(batch.masa_total_kg);
    if (batch.planes && batch.planes.length > 0) {
      const items = batch.planes.map(plan => ({
        plan_id: plan.plan_id,
        producto_id: plan.producto_id,
        producto_nombre: plan.producto,
        bandejas: plan.bandejas || '',
        unidades_por_bandeja: plan.unidades_por_bandeja,
        peso_unitario_g: plan.peso_unitario_g,
        presentacion: plan.presentacion
      }));
      setItemsBandejas(items);
    } else {
      setItemsBandejas([]);
    }
    setModalBandejasVisible(true);
  };

  const calcularMasaItem = (item) => {
    const bandejas = parseFloat(item.bandejas) || 0;
    const unidadesBandeja = item.unidades_por_bandeja || 1;
    const pesoUnitario = item.peso_unitario_g || 0;
    return (bandejas * unidadesBandeja * pesoUnitario) / 1000;
  };

  useEffect(() => {
    let total = 0;
    itemsBandejas.forEach(item => {
      total += calcularMasaItem(item);
    });
    setSumaMasas(total);
    setRestante(masaTotalBatch - total);
  }, [itemsBandejas, masaTotalBatch]);

  const agregarItemBandeja = () => {
    setItemsBandejas([...itemsBandejas, {
      producto_id: '',
      producto_nombre: '',
      bandejas: '',
      unidades_por_bandeja: '',
      peso_unitario_g: '',
      presentacion: ''
    }]);
  };

  const eliminarItemBandeja = (idx) => {
    const nuevos = [...itemsBandejas];
    nuevos.splice(idx, 1);
    setItemsBandejas(nuevos);
  };

  const cambiarItemBandeja = (idx, campo, valor) => {
    const nuevos = [...itemsBandejas];
    if (campo === 'producto_id') {
      const producto = productosFiltrados.find(p => p.id == valor);
      if (producto) {
        nuevos[idx].producto_id = producto.id;
        nuevos[idx].producto_nombre = producto.nombre;
        nuevos[idx].unidades_por_bandeja = producto.unidades_por_bandeja;
        nuevos[idx].peso_unitario_g = producto.peso_unitario_g;
        nuevos[idx].presentacion = producto.presentacion;
      } else {
        nuevos[idx].producto_id = '';
        nuevos[idx].producto_nombre = '';
        nuevos[idx].unidades_por_bandeja = '';
        nuevos[idx].peso_unitario_g = '';
        nuevos[idx].presentacion = '';
      }
    } else {
      nuevos[idx][campo] = valor;
    }
    setItemsBandejas(nuevos);
  };

  const guardarBandejas = async () => {
    for (let item of itemsBandejas) {
      if (!item.producto_id) {
        alert('Todos los productos deben estar seleccionados o elimine la línea vacía');
        return;
      }
      if (!item.bandejas || parseFloat(item.bandejas) <= 0) {
        alert(`Ingrese bandejas válidas para ${item.producto_nombre}`);
        return;
      }
    }
    if (restante < -0.01) {
      alert(`La suma de masas consumidas (${sumaMasas.toFixed(2)} kg) supera la masa total. Ajuste las bandejas.`);
      return;
    }
    const registros = itemsBandejas.map(item => ({
      producto_id: parseInt(item.producto_id),
      bandejas: parseInt(item.bandejas)
    }));
    try {
      await api.post('/produccion/batch/avanzar-etapa', {
        batch_id: batchSeleccionado.batch_id,
        registros_bandejas: registros,
        solo_guardar: true
      });
      setModalBandejasVisible(false);
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al registrar bandejas');
    }
  };

  // ========== Modal de defectuosos (empacando) ==========
  const abrirModalDefectuosos = (batch) => {
    if (batch.etapa !== 'empacando') {
      alert('Esta etapa no permite registrar defectuosos');
      return;
    }
    if (!batch.planes || batch.planes.length === 0) {
      alert('Este batch no tiene productos asignados aún');
      return;
    }
    setBatchEmpacando(batch);
    const items = batch.planes.map(plan => ({
      plan_id: plan.plan_id,
      producto_nombre: plan.producto,
      unidades_formadas: plan.unidades_formadas || 0,
      defectuosos: plan.defectuosos || 0
    }));
    setDefectuososItems(items);
    setModalDefectuososVisible(true);
  };

  const cambiarDefectuoso = (idx, valor) => {
    const nuevos = [...defectuososItems];
    nuevos[idx].defectuosos = parseInt(valor) || 0;
    setDefectuososItems(nuevos);
  };

  const guardarDefectuosos = async () => {
    const defectuososMap = {};
    defectuososItems.forEach(item => {
      defectuososMap[item.plan_id] = item.defectuosos;
    });
    try {
      await api.post('/produccion/batch/avanzar-etapa', {
        batch_id: batchEmpacando.batch_id,
        unidades_defectuosas_plan: defectuososMap
      });
      setModalDefectuososVisible(false);
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al registrar defectuosos');
    }
  };

  // ========== Incidencias ==========
  const abrirModalIncidencia = (batch, plan = null, tipo = 'ajuste_ingrediente') => {
    setBatchSeleccionado(batch);
    setIncidenciaData({
      batch_id: batch.batch_id,
      plan_id: plan ? plan.plan_id : null,
      tipo: tipo,
      cantidad: '',
      ingrediente_id: '',
      descripcion: ''
    });
    setModalIncidenciaVisible(true);
  };

  const registrarIncidencia = async () => {
    // Para recuperación de masa con plan_id, la cantidad son bandejas (entero)
    if (incidenciaData.tipo === 'recuperacion_masa' && incidenciaData.plan_id) {
      if (!incidenciaData.cantidad || parseInt(incidenciaData.cantidad) <= 0) {
        alert('Ingrese un número válido de bandejas');
        return;
      }
    } else {
      if (!incidenciaData.cantidad || parseFloat(incidenciaData.cantidad) <= 0) {
        alert('Ingrese una cantidad válida');
        return;
      }
    }
    if (incidenciaData.tipo === 'ajuste_ingrediente' && !incidenciaData.ingrediente_id) {
      alert('Seleccione un ingrediente');
      return;
    }
    const payload = {
      batch_id: incidenciaData.batch_id,
      plan_id: incidenciaData.plan_id,
      tipo: incidenciaData.tipo,
      etapa: batchSeleccionado?.etapa || 'mezclando',
      cantidad: incidenciaData.tipo === 'recuperacion_masa' && incidenciaData.plan_id
        ? parseInt(incidenciaData.cantidad)
        : parseFloat(incidenciaData.cantidad),
      descripcion: incidenciaData.descripcion
    };
    if (incidenciaData.tipo === 'ajuste_ingrediente') {
      payload.ingrediente_id = parseInt(incidenciaData.ingrediente_id);
    }
    try {
      await api.post('/produccion/batch/registrar-evento', payload);
      setModalIncidenciaVisible(false);
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al registrar incidencia');
    }
  };

  const etapas = [
    { nombre: "mezclando", titulo: "🥣 Mezclando", color: "#e3f2fd" },
    { nombre: "formando", titulo: "🍞 Formando", color: "#e8f5e9" },
    { nombre: "fermentando", titulo: "⏳ Fermentando", color: "#fce4ec" },
    { nombre: "horneando", titulo: "🔥 Horneando", color: "#ffebee" },
    { nombre: "enfriando", titulo: "❄️ Enfriando", color: "#e0f7fa" },
    { nombre: "empacando", titulo: "📦 Empacando", color: "#f1f8e9" },
    { nombre: "completado", titulo: "✅ Completado", color: "#e8f5e9" }
  ];

  if (cargando) return <div>Cargando tablero...</div>;
  if (error) return <div style={{ color: 'red' }}>{error}</div>;

  return (
    <div style={{ padding: '20px', overflowX: 'auto' }}>
      <h2>📌 Tablero Kanban - Batches</h2>
      <div style={{ marginBottom: '10px', padding: '8px', backgroundColor: '#f0f0f0', borderRadius: '8px' }}>
        <strong>📦 Stock de masa recuperada disponible:</strong> {stockMasaRecuperada} kg
      </div>
      <div style={{ display: 'flex', gap: '16px', minWidth: '1200px' }}>
        {etapas.map(etapa => (
          <div key={etapa.nombre} style={{ flex: 1, backgroundColor: etapa.color, borderRadius: '8px', padding: '12px' }}>
            <h3 style={{ textAlign: 'center' }}>{etapa.titulo}</h3>
            {(batches[etapa.nombre] || []).map(batch => (
              <div key={batch.batch_id} style={{ backgroundColor: 'white', borderRadius: '6px', padding: '10px', marginBottom: '8px', borderLeft: '4px solid #2196f3' }}>
                <div><strong>Orden #{batch.numero_orden}</strong> - Batch {batch.numero_batch}</div>
                <div>Masa total: {batch.masa_total_kg} kg</div>
                <div>Etapa: {batch.etapa}</div>
                {batch.planes && batch.planes.length > 0 && (
                  <div style={{ marginTop: '6px', fontSize: '0.9em' }}>
                    {batch.planes.map(plan => (
                      <div key={plan.plan_id} style={{ borderTop: '1px solid #eee', marginTop: '4px', paddingTop: '4px' }}>
                        <strong>{plan.producto}</strong>
                        <div>Masa asignada: {plan.masa_asignada} kg | Peso: {plan.peso_unitario_g}g | Unid/bandeja: {plan.unidades_por_bandeja}</div>
                        {plan.bandejas !== undefined && <div>Bandejas: {plan.bandejas}</div>}
                        {plan.unidades_formadas !== undefined && <div>Unidades formadas: {plan.unidades_formadas}</div>}
                        {plan.defectuosos !== undefined && <div>Defectuosos: {plan.defectuosos}</div>}
                        {plan.paquetes_buenos !== undefined && <div>Paquetes buenos: {plan.paquetes_buenos}</div>}
                        {plan.lote && <div><small>Lote: {plan.lote}</small></div>}
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {batch.etapa !== 'completado' && batch.etapa !== 'formando' && batch.etapa !== 'empacando' && (
                    <button onClick={() => avanzarEtapa(batch)} style={{ backgroundColor: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                      ⏩ Avanzar
                    </button>
                  )}
                  {batch.etapa === 'formando' && (
                    <>
                      <button onClick={() => abrirModalBandejas(batch)} style={{ backgroundColor: '#ff9800', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                        📋 Registrar bandejas
                      </button>
                      <button onClick={() => avanzarEtapa(batch)} style={{ backgroundColor: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                        ⏩ Avanzar a fermentando
                      </button>
                    </>
                  )}
                  {batch.etapa === 'empacando' && (
                    <>
                      <button onClick={() => abrirModalDefectuosos(batch)} style={{ backgroundColor: '#ff9800', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                        📝 Registrar defectuosos
                      </button>
                      <button onClick={() => avanzarEtapa(batch)} style={{ backgroundColor: '#4caf50', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                        ⏩ Avanzar a completado
                      </button>
                    </>
                  )}
                  {batch.etapa === 'mezclando' && (
                    <button onClick={() => abrirModalIncidencia(batch, null, 'ajuste_ingrediente')} style={{ backgroundColor: '#3f51b5', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                      ⚙️ Ajuste
                    </button>
                  )}
                  {(batch.etapa === 'formando' || batch.etapa === 'fermentando') && (
                    <button onClick={() => abrirModalIncidencia(batch, null, 'recuperacion_masa')} style={{ backgroundColor: '#2196f3', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                      ↩️ Recuperar masa
                    </button>
                  )}
                  {batch.etapa === 'mezclando' && (
                    <button onClick={() => abrirModalIncidencia(batch, null, 'uso_masa_recuperada')} style={{ backgroundColor: '#9c27b0', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 8px' }}>
                      🍞 Usar masa recuperada
                    </button>
                  )}
                </div>
              </div>
            ))}
            {(!batches[etapa.nombre] || batches[etapa.nombre].length === 0) && (
              <div style={{ textAlign: 'center', color: '#999', padding: '20px' }}>— Sin batches —</div>
            )}
          </div>
        ))}
      </div>

      {/* Modal para bandejas (formando) - igual que antes */}
      {modalBandejasVisible && batchSeleccionado && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', minWidth: '650px', maxHeight: '80%', overflow: 'auto' }}>
            <h3>Registrar bandejas producidas (formando)</h3>
            <p>Batch #{batchSeleccionado.numero_batch} - Masa total del batch: <strong>{batchSeleccionado.masa_total_kg} kg</strong></p>
            {itemsBandejas.map((item, idx) => (
              <div key={idx} style={{ border: '1px solid #eee', padding: '10px', marginBottom: '10px' }}>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <select value={item.producto_id} onChange={e => cambiarItemBandeja(idx, 'producto_id', e.target.value)} required style={{ minWidth: '180px' }}>
                    <option value="">Seleccione producto</option>
                    {productosFiltrados.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                  </select>
                  <input type="number" step="1" min="0" placeholder="Bandejas" value={item.bandejas} onChange={e => cambiarItemBandeja(idx, 'bandejas', e.target.value)} required style={{ width: '120px' }} />
                  <span style={{ fontSize: '12px' }}>
                    {item.unidades_por_bandeja && item.peso_unitario_g && (
                      <> (unid/bandeja: {item.unidades_por_bandeja}, peso: {item.peso_unitario_g}g)</>
                    )}
                  </span>
                  <button type="button" onClick={() => eliminarItemBandeja(idx)} style={{ backgroundColor: '#f44336', color: 'white' }}>X</button>
                </div>
                {item.producto_id && (
                  <div style={{ fontSize: '12px', marginTop: '5px' }}>
                    Presentación: {item.presentacion || 'N/A'} | Masa consumida por este producto: <strong>{calcularMasaItem(item).toFixed(2)} kg</strong>
                  </div>
                )}
              </div>
            ))}
            <button type="button" onClick={agregarItemBandeja} style={{ marginRight: '10px' }}>+ Agregar otro producto</button>
            <div style={{ margin: '10px 0', padding: '12px', backgroundColor: '#e3f2fd', borderRadius: '6px' }}>
              <div><strong>📊 Resumen de consumo del batch:</strong></div>
              <div>✅ Masa total del batch: <strong>{masaTotalBatch.toFixed(2)} kg</strong></div>
              <div>⚙️ Suma de masas consumidas: <strong>{sumaMasas.toFixed(2)} kg</strong></div>
              <div>📦 Masa restante del batch: <span style={{ fontSize: '18px', fontWeight: 'bold', color: restante < 0 ? 'red' : 'green' }}>{restante.toFixed(2)} kg</span></div>
              {restante < -0.01 && <div style={{ color: 'red' }}>⚠️ La suma excede la masa total. Ajuste las bandejas.</div>}
            </div>
            <button onClick={guardarBandejas} disabled={restante < -0.01} style={{ backgroundColor: '#4caf50', color: 'white', padding: '8px 16px' }}>
              Guardar bandejas (sin avanzar)
            </button>
            <button onClick={() => setModalBandejasVisible(false)} style={{ marginLeft: '10px' }}>Cancelar</button>
          </div>
        </div>
      )}

      {/* Modal para defectuosos (empacando) - igual que antes */}
      {modalDefectuososVisible && batchEmpacando && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', minWidth: '500px', maxHeight: '80%', overflow: 'auto' }}>
            <h3>Registrar unidades defectuosas</h3>
            <p>Batch #{batchEmpacando.numero_batch}</p>
            {defectuososItems.map((item, idx) => (
              <div key={item.plan_id} style={{ marginBottom: '10px', borderBottom: '1px solid #eee', paddingBottom: '5px' }}>
                <strong>{item.producto_nombre}</strong> - Unidades formadas: {item.unidades_formadas}
                <div>
                  <label>Defectuosos: </label>
                  <input type="number" min="0" max={item.unidades_formadas} value={item.defectuosos} onChange={e => cambiarDefectuoso(idx, e.target.value)} style={{ width: '80px', marginLeft: '10px' }} />
                </div>
              </div>
            ))}
            <div style={{ marginTop: '16px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setModalDefectuososVisible(false)}>Cancelar</button>
              <button onClick={guardarDefectuosos}>Guardar defectuosos</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para incidencias (corregido: sin duplicado de cantidad en recuperación de masa) */}
      {modalIncidenciaVisible && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', minWidth: '400px' }}>
            <h3>Registrar incidencia</h3>
            <p>Tipo: <strong>
              {incidenciaData.tipo === 'ajuste_ingrediente' ? 'Ajuste de ingrediente' :
                incidenciaData.tipo === 'recuperacion_masa' ? 'Recuperación de masa' :
                  incidenciaData.tipo === 'uso_masa_recuperada' ? 'Uso de masa recuperada' :
                    'Merma de pan'}
            </strong></p>
            
            {/* Sección para recuperación de masa (con selector de producto y bandejas) */}
            {incidenciaData.tipo === 'recuperacion_masa' && batchSeleccionado && batchSeleccionado.planes && batchSeleccionado.planes.length > 0 && (
              <>
                <label>Producto afectado:</label>
                <select
                  value={incidenciaData.plan_id || ''}
                  onChange={e => {
                    const planId = e.target.value ? parseInt(e.target.value) : null;
                    setIncidenciaData({...incidenciaData, plan_id: planId});
                  }}
                  style={{ width: '100%', marginBottom: '10px' }}
                >
                  <option value="">-- Seleccione un producto --</option>
                  {batchSeleccionado.planes.filter(p => p.bandejas && p.bandejas > 0).map(plan => (
                    <option key={plan.plan_id} value={plan.plan_id}>
                      {plan.producto} - {plan.bandejas} bandejas (masa asignada: {plan.masa_asignada} kg)
                    </option>
                  ))}
                </select>
                
                {incidenciaData.plan_id && (
                  <>
                    <label>Número de bandejas dañadas (solo números enteros):</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max={batchSeleccionado.planes.find(p => p.plan_id === incidenciaData.plan_id)?.bandejas || 0}
                      value={incidenciaData.cantidad}
                      onChange={e => setIncidenciaData({...incidenciaData, cantidad: e.target.value})}
                      style={{ width: '100%', marginBottom: '10px' }}
                      required
                    />
                    <div style={{ fontSize: '12px', color: '#666' }}>
                      Cada bandeja equivale a {
                        batchSeleccionado.planes.find(p => p.plan_id === incidenciaData.plan_id)?.unidades_por_bandeja
                      } unidades.<br />
                      Masa por bandeja: {
                        (
                          (batchSeleccionado.planes.find(p => p.plan_id === incidenciaData.plan_id)?.unidades_por_bandeja *
                          batchSeleccionado.planes.find(p => p.plan_id === incidenciaData.plan_id)?.peso_unitario_g) / 1000
                        ).toFixed(2)
                      } kg.
                    </div>
                  </>
                )}
              </>
            )}
            
            {/* Ajuste de ingrediente */}
            {incidenciaData.tipo === 'ajuste_ingrediente' && (
              <>
                <label>Ingrediente:</label>
                <select value={incidenciaData.ingrediente_id} onChange={e => setIncidenciaData({ ...incidenciaData, ingrediente_id: e.target.value })} style={{ width: '100%', marginBottom: '10px' }}>
                  <option value="">Seleccione</option>
                  {ingredientes.filter(i => i.nombre !== 'Masa recuperada').map(ing => (
                    <option key={ing.id} value={ing.id}>{ing.nombre}</option>
                  ))}
                </select>
                <label>Cantidad (kg):</label>
                <input type="number" step="0.1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({ ...incidenciaData, cantidad: e.target.value })} />
              </>
            )}
            
            {/* Uso de masa recuperada */}
            {incidenciaData.tipo === 'uso_masa_recuperada' && (
              <>
                <label>Cantidad (kg):</label>
                <input type="number" step="0.1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({ ...incidenciaData, cantidad: e.target.value })} />
                <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>Stock disponible: {stockMasaRecuperada} kg</div>
              </>
            )}
            
            {/* Merma de pan */}
            {incidenciaData.tipo === 'merma_pan' && (
              <>
                <label>Cantidad (unidades):</label>
                <input type="number" step="1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({ ...incidenciaData, cantidad: e.target.value })} />
              </>
            )}
            
            <label>Descripción (opcional):</label>
            <textarea value={incidenciaData.descripcion} onChange={e => setIncidenciaData({ ...incidenciaData, descripcion: e.target.value })} rows="2" style={{ width: '100%' }} />
            <div style={{ marginTop: '16px', display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setModalIncidenciaVisible(false)}>Cancelar</button>
              <button onClick={registrarIncidencia}>Registrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TableroKanban;