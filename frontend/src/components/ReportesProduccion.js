import React, { useState } from 'react';
import api from '../services/api';

const ReportesProduccion = () => {
  const [fechaDesde, setFechaDesde] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() - 30);
    return date.toISOString().split('T')[0];
  });
  const [fechaHasta, setFechaHasta] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [reporte, setReporte] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const handleConsultar = async () => {
    setCargando(true);
    setError(null);
    try {
      const response = await api.get('/reportes/produccion', {
        params: {
          fecha_desde: fechaDesde,
          fecha_hasta: fechaHasta,
          formato: 'json'
        }
      });
      setReporte(response.data);
    } catch (err) {
      console.error(err);
      setError('Error al cargar el reporte');
    } finally {
      setCargando(false);
    }
  };

  const handleExportarCSV = async () => {
    try {
      const response = await api.get('/reportes/produccion', {
        params: {
          fecha_desde: fechaDesde,
          fecha_hasta: fechaHasta,
          formato: 'csv'
        },
        responseType: 'blob' // Para manejar descarga de archivo
      });
      // Crear enlace de descarga
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `reporte_produccion_${fechaDesde}_a_${fechaHasta}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setError('Error al exportar CSV');
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>📈 Reportes de Producción</h2>
      
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label>Fecha desde: </label>
          <input 
            type="date" 
            value={fechaDesde} 
            onChange={(e) => setFechaDesde(e.target.value)}
            style={{ padding: '5px' }}
          />
        </div>
        <div>
          <label>Fecha hasta: </label>
          <input 
            type="date" 
            value={fechaHasta} 
            onChange={(e) => setFechaHasta(e.target.value)}
            style={{ padding: '5px' }}
          />
        </div>
        <button onClick={handleConsultar} disabled={cargando}>
          Consultar
        </button>
        <button onClick={handleExportarCSV} disabled={cargando || !reporte}>
          Exportar CSV
        </button>
      </div>

      {cargando && <p>Cargando...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {reporte && (
        <>
          <div style={{ backgroundColor: '#f5f5f5', padding: '15px', borderRadius: '5px', marginBottom: '20px' }}>
            <h3>Resumen</h3>
            <p><strong>Período:</strong> {reporte.resumen.desde} al {reporte.resumen.hasta}</p>
            <p><strong>Total órdenes:</strong> {reporte.resumen.total_ordenes}</p>
            <p><strong>Total paquetes producidos:</strong> {reporte.resumen.total_paquetes}</p>
            <p><strong>Costo total:</strong> ${reporte.resumen.total_costo}</p>
          </div>

          {reporte.detalle.length === 0 ? (
            <p>No hay órdenes completadas en este período.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ backgroundColor: '#f2f2f2' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>N° Orden</th>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Producto</th>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Fecha fin</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Planificado</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Producido</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Costo</th>
                 </tr>
              </thead>
              <tbody>
                {reporte.detalle.map((orden, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                    <td style={{ padding: '8px' }}>{orden.numero_orden}</td>
                    <td style={{ padding: '8px' }}>{orden.producto}</td>
                    <td style={{ padding: '8px' }}>{orden.fecha_fin?.split('T')[0]}</td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>{orden.cantidad_planificada}</td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>{orden.cantidad_producida}</td>
                    <td style={{ padding: '8px', textAlign: 'right' }}>${orden.costo_total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  );
};

export default ReportesProduccion;
