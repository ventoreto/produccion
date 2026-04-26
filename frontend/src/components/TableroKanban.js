import React, { useState, useEffect } from 'react';
import api from '../services/api';

const TableroKanban = () => {
  const [batches, setBatches] = useState({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalIncidenciaVisible, setModalIncidenciaVisible] = useState(false);
  const [batchSeleccionado, setBatchSeleccionado] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [tipoModal, setTipoModal] = useState(''); // 'bandejas', 'defectuosos'
  const [incidenciaData, setIncidenciaData] = useState({
    tipo: '',
    cantidad: '',
    ingrediente_id: '',
    descripcion: ''
  });
  const [ingredientes, setIngredientes] = useState([]);
  const [stockMasaRecuperada, setStockMasaRecuperada] = useState(0);

  const cargarTablero = async () => {
    setCargando(true);
    try {
      const response = await api.get('/produccion/tablero');
      setBatches(response.data);
      setError(null);
      await cargarStockMasaRecuperada();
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

  const avanzarEtapa = async (batch, etapaActual) => {
    if (etapaActual === 'formando') {
      setBatchSeleccionado(batch);
      setTipoModal('bandejas');
      setInputValue('');
      setModalVisible(true);
      return;
    }
    if (etapaActual === 'empacando') {
      setBatchSeleccionado(batch);
      setTipoModal('defectuosos');
      setInputValue('');
      setModalVisible(true);
      return;
    }
    try {
      await api.post('/produccion/batch/avanzar-etapa', { batch_id: batch.batch_id });
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error');
    }
  };

  const enviarDatosAvance = async () => {
    if (!inputValue || parseInt(inputValue) < 0) {
      alert(`Ingrese valor válido para ${tipoModal === 'bandejas' ? 'bandejas' : 'defectuosos'}`);
      return;
    }
    const payload = { batch_id: batchSeleccionado.batch_id };
    if (tipoModal === 'bandejas') payload.bandejas = parseInt(inputValue);
    else payload.unidades_defectuosas = parseInt(inputValue);
    try {
      await api.post('/produccion/batch/avanzar-etapa', payload);
      setModalVisible(false);
      cargarTablero();
    } catch (err) {
      alert(err.response?.data?.detail || 'Error');
    }
  };

  const abrirModalIncidencia = (batch, tipo) => {
    setBatchSeleccionado(batch);
    setIncidenciaData({
      tipo: tipo,
      cantidad: '',
      ingrediente_id: '',
      descripcion: ''
    });
    setModalIncidenciaVisible(true);
  };

  const registrarIncidencia = async () => {
    if (!incidenciaData.cantidad || parseFloat(incidenciaData.cantidad) <= 0) {
      alert('Ingrese una cantidad válida');
      return;
    }
    if (incidenciaData.tipo === 'ajuste_ingrediente' && !incidenciaData.ingrediente_id) {
      alert('Seleccione un ingrediente para el ajuste');
      return;
    }
    const payload = {
      batch_id: batchSeleccionado.batch_id,
      tipo: incidenciaData.tipo,
      etapa: batchSeleccionado.etapa,
      cantidad: parseFloat(incidenciaData.cantidad),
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
    { nombre: "pesando_miscelaneos", titulo: "⚖️ Pesando misceláneos", color: "#fff3e0" },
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
            {(batches[etapa.nombre] || []).map(b => (
              <div key={b.batch_id} style={{ backgroundColor: 'white', borderRadius: '6px', padding: '10px', marginBottom: '8px', borderLeft: '4px solid #2196f3' }}>
                <div><strong>Orden #{b.numero_orden}</strong> - Batch {b.numero_batch}</div>
                <div>{b.producto}</div>
                <div>Plan: {b.cantidad_planificada} paq</div>
                {b.bandejas && <div>Bandejas: {b.bandejas}</div>}
                {b.unidades_formadas && <div>Unidades formadas: {b.unidades_formadas}</div>}
                {b.defectuosos !== undefined && <div>Defectuosos: {b.defectuosos}</div>}
                {b.merma_unidades > 0 && <div style={{ color: 'red' }}>Merma acumulada: {b.merma_unidades} und</div>}
                {b.paquetes_buenos && <div>Paquetes buenos: {b.paquetes_buenos}</div>}
                {b.lote && <div><small>Lote: {b.lote}</small></div>}
                <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {etapa.nombre !== 'completado' && (
                    <>
                      <button onClick={() => avanzarEtapa(b, etapa.nombre)} style={{ padding: '4px 8px', backgroundColor: '#4caf50', color: 'white', border: 'none', borderRadius: '4px' }}>
                        Avanzar →
                      </button>
                      {etapa.nombre === 'pesando_miscelaneos' && (
                        <button onClick={() => abrirModalIncidencia(b, 'uso_masa_recuperada')} style={{ padding: '4px 8px', backgroundColor: '#ff9800', color: 'white', border: 'none', borderRadius: '4px' }}>
                          🍞 Usar masa recuperada
                        </button>
                      )}
                      {(etapa.nombre === 'formando' || etapa.nombre === 'fermentando') && (
                        <button onClick={() => abrirModalIncidencia(b, 'recuperacion_masa')} style={{ padding: '4px 8px', backgroundColor: '#ff9800', color: 'white', border: 'none', borderRadius: '4px' }}>
                          ↩️ Recuperar masa
                        </button>
                      )}
                      <button onClick={() => abrirModalIncidencia(b, 'ajuste_ingrediente')} style={{ padding: '4px 8px', backgroundColor: '#9c27b0', color: 'white', border: 'none', borderRadius: '4px' }}>
                        ⚙️ Ajuste
                      </button>
                      {etapa.nombre === 'horneando' && (
                        <button onClick={() => abrirModalIncidencia(b, 'merma_pan')} style={{ padding: '4px 8px', backgroundColor: '#f44336', color: 'white', border: 'none', borderRadius: '4px' }}>
                          🗑️ Merma pan
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Modal para avanzar (bandejas o defectuosos) */}
      {modalVisible && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', minWidth: '300px' }}>
            <h3>{tipoModal === 'bandejas' ? 'Registrar bandejas' : 'Registrar defectuosos'}</h3>
            <p>Orden #{batchSeleccionado?.numero_orden} - Batch {batchSeleccionado?.numero_batch}</p>
            {tipoModal === 'bandejas' && (
              <>
                <p>Unidades por bandeja: {batchSeleccionado?.unidades_por_bandeja}</p>
                <label>Número de bandejas:</label>
                <input type="number" value={inputValue} onChange={e => setInputValue(e.target.value)} autoFocus />
              </>
            )}
            {tipoModal === 'defectuosos' && (
              <>
                <p>Unidades formadas: {batchSeleccionado?.unidades_formadas}</p>
                <label>Unidades defectuosas (en empaque):</label>
                <input type="number" value={inputValue} onChange={e => setInputValue(e.target.value)} autoFocus />
              </>
            )}
            <div style={{ marginTop: '16px', display: 'flex', gap: '8px' }}>
              <button onClick={() => setModalVisible(false)}>Cancelar</button>
              <button onClick={enviarDatosAvance}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para incidencias (general) */}
      {modalIncidenciaVisible && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', minWidth: '400px' }}>
            <h3>Registrar incidencia</h3>
            <p>Orden #{batchSeleccionado?.numero_orden} - Batch {batchSeleccionado?.numero_batch}</p>
            <p>Etapa actual: <strong>{batchSeleccionado?.etapa}</strong></p>
            <p>Tipo: <strong>
              {incidenciaData.tipo === 'recuperacion_masa' ? 'Recuperación de masa' :
               incidenciaData.tipo === 'uso_masa_recuperada' ? 'Uso de masa recuperada' :
               incidenciaData.tipo === 'ajuste_ingrediente' ? 'Ajuste de ingrediente' : 'Merma de pan'}
            </strong></p>
            
            {incidenciaData.tipo === 'uso_masa_recuperada' && (
              <>
                <label>Cantidad (kg):</label>
                <input type="number" step="0.1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({...incidenciaData, cantidad: e.target.value})} />
                <div style={{ fontSize: '12px', color: '#666' }}>Stock disponible: {stockMasaRecuperada} kg</div>
              </>
            )}
            
            {incidenciaData.tipo === 'recuperacion_masa' && (
              <>
                <label>Cantidad (kg):</label>
                <input type="number" step="0.1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({...incidenciaData, cantidad: e.target.value})} />
              </>
            )}
            
            {incidenciaData.tipo === 'ajuste_ingrediente' && (
              <>
                <label>Ingrediente:</label>
                <select value={incidenciaData.ingrediente_id} onChange={e => setIncidenciaData({...incidenciaData, ingrediente_id: e.target.value})}>
                  <option value="">Seleccionar</option>
                  {ingredientes.filter(i => i.nombre !== 'Masa recuperada').map(ing => (
                    <option key={ing.id} value={ing.id}>{ing.nombre}</option>
                  ))}
                </select>
                <label>Cantidad (kg):</label>
                <input type="number" step="0.1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({...incidenciaData, cantidad: e.target.value})} />
              </>
            )}
            
            {incidenciaData.tipo === 'merma_pan' && (
              <>
                <label>Cantidad (unidades):</label>
                <input type="number" step="1" value={incidenciaData.cantidad} onChange={e => setIncidenciaData({...incidenciaData, cantidad: e.target.value})} />
              </>
            )}
            
            <label>Descripción (opcional):</label>
            <textarea value={incidenciaData.descripcion} onChange={e => setIncidenciaData({...incidenciaData, descripcion: e.target.value})} rows="2" />
            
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