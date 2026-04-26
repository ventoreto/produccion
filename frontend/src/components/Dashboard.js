import React, { useState, useEffect } from 'react';
import api from '../services/api';

const Dashboard = () => {
  const [indicadores, setIndicadores] = useState({
    stock_bajo: [],
    ordenes_activas: [],
    costos_recientes: [],
    resumen_estados: {}
  });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get('/dashboard/indicadores');
        setIndicadores(response.data);
        setError(null);
      } catch (err) {
        console.error(err);
        setError('Error al cargar el dashboard');
      } finally {
        setCargando(false);
      }
    };
    fetchDashboard();
  }, []);

  if (cargando) return <div style={{ padding: '20px' }}>Cargando dashboard...</div>;
  if (error) return <div style={{ padding: '20px', color: 'red' }}>{error}</div>;

  return (
    <div style={{ padding: '20px' }}>
      <h2>📊 Panel de Control</h2>

      {/* Resumen de estados */}
      <div style={{ display: 'flex', gap: '20px', marginBottom: '30px', flexWrap: 'wrap' }}>
        <div style={{ backgroundColor: '#2196F3', color: 'white', padding: '20px', borderRadius: '8px', minWidth: '150px' }}>
          <h3>Pendientes</h3>
          <p style={{ fontSize: '32px', margin: 0 }}>{indicadores.resumen_estados.pendiente || 0}</p>
        </div>
        <div style={{ backgroundColor: '#FF9800', color: 'white', padding: '20px', borderRadius: '8px', minWidth: '150px' }}>
          <h3>En producción</h3>
          <p style={{ fontSize: '32px', margin: 0 }}>{indicadores.resumen_estados.en_produccion || 0}</p>
        </div>
        <div style={{ backgroundColor: '#4CAF50', color: 'white', padding: '20px', borderRadius: '8px', minWidth: '150px' }}>
          <h3>Completadas</h3>
          <p style={{ fontSize: '32px', margin: 0 }}>{indicadores.resumen_estados.completada || 0}</p>
        </div>
      </div>

      {/* Stock bajo */}
      <div style={{ marginBottom: '30px' }}>
        <h3>⚠️ Stock bajo de ingredientes</h3>
        {indicadores.stock_bajo.length === 0 ? (
          <p>✅ Todos los ingredientes tienen stock suficiente.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ padding: '8px', textAlign: 'left' }}>Ingrediente</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Stock actual</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Stock mínimo</th>
              </tr>
            </thead>
            <tbody>
              {indicadores.stock_bajo.map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '8px' }}>{item.nombre}</td>
                  <td style={{ padding: '8px', color: 'red' }}>{item.stock_actual} {item.unidad}</td>
                  <td style={{ padding: '8px' }}>{item.stock_minimo} {item.unidad}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Órdenes activas */}
      <div style={{ marginBottom: '30px' }}>
        <h3>🏭 Órdenes activas (pendientes + en producción)</h3>
        {indicadores.ordenes_activas.length === 0 ? (
          <p>No hay órdenes activas.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ padding: '8px', textAlign: 'left' }}>N° Orden</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Producto</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Cantidad</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Estado</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Fecha planificada</th>
              </tr>
            </thead>
            <tbody>
              {indicadores.ordenes_activas.map(orden => (
                <tr key={orden.id} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '8px' }}>{orden.numero_orden}</td>
                  <td style={{ padding: '8px' }}>{orden.producto}</td>
                  <td style={{ padding: '8px' }}>{orden.cantidad}</td>
                  <td style={{ padding: '8px' }}>
                    <span style={{
                      backgroundColor: orden.estado === 'pendiente' ? '#FF9800' : '#2196F3',
                      color: 'white',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {orden.estado}
                    </span>
                  </td>
                  <td style={{ padding: '8px' }}>{orden.fecha_planificada?.split('T')[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Costos recientes */}
      <div>
        <h3>💰 Últimos costos de producción</h3>
        {indicadores.costos_recientes.length === 0 ? (
          <p>No hay órdenes completadas con costo registrado.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ padding: '8px', textAlign: 'left' }}>N° Orden</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Producto</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Fecha</th>
                <th style={{ padding: '8px', textAlign: 'left' }}>Costo total</th>
              </tr>
            </thead>
            <tbody>
              {indicadores.costos_recientes.map(costo => (
                <tr key={costo.numero_orden} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '8px' }}>{costo.numero_orden}</td>
                  <td style={{ padding: '8px' }}>{costo.producto}</td>
                  <td style={{ padding: '8px' }}>{costo.fecha?.split('T')[0]}</td>
                  <td style={{ padding: '8px' }}>${costo.costo_total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
