import React, { useState, useEffect } from 'react';
import { productosAPI, costosAPI } from '../services/api';

function HistorialCostos() {
  const [productos, setProductos] = useState([]);
  const [selectedProducto, setSelectedProducto] = useState('');
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadProductos();
  }, []);

  const loadProductos = async () => {
    try {
      const response = await productosAPI.getAll();
      setProductos(response.data);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const loadHistorial = async () => {
    if (!selectedProducto) return;
    
    setLoading(true);
    try {
      const response = await costosAPI.getHistorial(selectedProducto);
      setHistorial(response.data);
    } catch (error) {
      console.error('Error:', error);
      alert('Error al cargar el historial');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedProducto) {
      loadHistorial();
    }
  }, [selectedProducto]);

  return (
    <div style={{ padding: '20px' }}>
      <h2>📊 Historial de Costos</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <label>Seleccionar Producto: </label>
        <select
          value={selectedProducto}
          onChange={(e) => setSelectedProducto(e.target.value)}
          style={{
            width: '300px',
            padding: '10px',
            marginLeft: '10px',
            border: '1px solid #ddd',
            borderRadius: '5px'
          }}
        >
          <option value="">Seleccionar...</option>
          {productos.map(p => (
            <option key={p.id} value={p.id}>
              {p.nombre} - {p.presentacion}
            </option>
          ))}
        </select>
      </div>

      {loading && <div>Cargando historial...</div>}

      {!loading && historial.length === 0 && selectedProducto && (
        <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
          No hay registros de costos para este producto
        </div>
      )}

      {historial.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f2f2f2' }}>
              <th style={{ padding: '12px', textAlign: 'left' }}>Fecha</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Cantidad</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Costo Total</th>
              <th style={{ padding: '12px', textAlign: 'left' }}>Costo por Unidad</th>
            </tr>
          </thead>
          <tbody>
            {historial.map((item) => (
              <tr key={item.id}>
                <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>
                  {new Date(item.fecha).toLocaleDateString()}
                </td>
                <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>
                  {item.cantidad_producida} unidades
                </td>
                <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>
                  ${item.costo_total_masa}
                </td>
                <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>
                  ${item.costo_por_unidad}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default HistorialCostos;
