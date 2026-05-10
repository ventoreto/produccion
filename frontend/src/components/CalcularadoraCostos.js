import React, { useState, useEffect } from 'react';
import { productosAPI, costosAPI } from '../services/api';

const CalculadoraCostos = () => {
  const [productos, setProductos] = useState([]);
  const [selectedProducto, setSelectedProducto] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensajeGuardado, setMensajeGuardado] = useState('');

  useEffect(() => {
    const fetchProductos = async () => {
      try {
        const response = await productosAPI.getAll();
        setProductos(response.data);
      } catch (err) {
        console.error(err);
        setError('Error al cargar productos');
      }
    };
    fetchProductos();
  }, []);

  const handleCalcular = async () => {
    if (!selectedProducto) {
      setError('Seleccione un producto');
      return;
    }
    if (cantidad < 1) {
      setError('La cantidad debe ser mayor a 0');
      return;
    }
    setCargando(true);
    setError(null);
    setResultado(null);
    setMensajeGuardado('');
    try {
      const response = await costosAPI.calcular(selectedProducto, cantidad);
      setResultado(response.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Error al calcular el costo');
    } finally {
      setCargando(false);
    }
  };

  const handleGuardar = async () => {
    if (!resultado) {
      setError('Primero calcule el costo');
      return;
    }
    setGuardando(true);
    try {
      await costosAPI.guardar(resultado.producto_id, resultado.cantidad_producida);
      setMensajeGuardado('✅ Costo guardado en el historial');
      // Opcional: recargar historial si es necesario
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.detail || 'Error al guardar el costo');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h2>💰 Calcular Costos de Producción</h2>
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label>Producto:</label>
          <select value={selectedProducto} onChange={(e) => setSelectedProducto(e.target.value)} style={{ marginLeft: '5px' }}>
            <option value="">Seleccione...</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label>Cantidad (paquetes):</label>
          <input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(parseInt(e.target.value) || 0)} style={{ marginLeft: '5px', width: '80px' }} />
        </div>
        <button onClick={handleCalcular} disabled={cargando}>
          {cargando ? 'Calculando...' : 'Calcular Costo'}
        </button>
        {resultado && (
          <button onClick={handleGuardar} disabled={guardando} style={{ backgroundColor: '#4caf50', color: 'white' }}>
            {guardando ? 'Guardando...' : '💾 Guardar en Historial'}
          </button>
        )}
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {mensajeGuardado && <p style={{ color: 'green' }}>{mensajeGuardado}</p>}

      {resultado && (
        <div style={{ border: '1px solid #4caf50', padding: '15px', borderRadius: '5px', backgroundColor: '#f9fff9' }}>
          <h3>📊 Resumen de Costos</h3>
          <p><strong>Producto:</strong> {resultado.producto_nombre} ({resultado.presentacion})</p>
          <p><strong>Cantidad producida:</strong> {resultado.cantidad_producida} paquetes</p>
          <p><strong>💰 Costo total de masa:</strong> ${resultado.costo_total_masa}</p>
          <p><strong>💵 Costo por unidad (paquete):</strong> ${resultado.costo_por_unidad}</p>
          <p><strong>⚖️ Costo por kg de masa:</strong> ${resultado.costo_por_kg}</p>
          <p><strong>📦 Total kg de masa:</strong> {resultado.total_kg_masa} kg</p>

          <h4>🧾 Desglose por ingrediente</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ padding: '8px', textAlign: 'left' }}>Ingrediente</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Cantidad</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Costo</th>
              </tr>
            </thead>
            <tbody>
              {resultado.ingredientes_detalle.map((ing, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '8px' }}>{ing.ingrediente}</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>{ing.cantidad_necesaria} {ing.unidad}</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>${ing.costo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default CalculadoraCostos;