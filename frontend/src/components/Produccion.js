import React, { useState, useEffect } from 'react';
import { produccionAPI, productosAPI } from '../services/api';

const Produccion = () => {
  const [productos, setProductos] = useState([]);
  const [selectedProducto, setSelectedProducto] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [necesidades, setNecesidades] = useState(null);
  const [ordenActual, setOrdenActual] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const fetchProductos = async () => {
      try {
        const response = await productosAPI.getAll();
        setProductos(response.data);
      } catch (err) {
        setMensaje('Error al cargar productos');
      }
    };
    fetchProductos();
  }, []);

  // Función mejorada para extraer el mensaje de error del backend
  const getErrorMessage = (err) => {
    if (err.response?.data?.detail) {
      // El detail puede ser string o array de errores
      const detail = err.response.data.detail;
      if (typeof detail === 'string') return detail;
      if (Array.isArray(detail)) return detail.map(e => e.msg).join(', ');
      return JSON.stringify(detail);
    }
    if (err.message) return err.message;
    return 'Error desconocido';
  };

  const handleCalcular = async () => {
    if (!selectedProducto || cantidad < 1) {
      setMensaje('Seleccione producto y cantidad válida');
      return;
    }
    setCargando(true);
    try {
      const response = await produccionAPI.calcularNecesidades(selectedProducto, cantidad);
      setNecesidades(response.data);
      setMensaje('Necesidades calculadas');
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      setMensaje(`Error al calcular: ${errorMsg}`);
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  const handleCrearOrden = async () => {
    if (!selectedProducto || cantidad < 1) {
      setMensaje('Complete los datos');
      return;
    }
    setCargando(true);
    try {
      const response = await produccionAPI.crearOrden(selectedProducto, cantidad);
      setOrdenActual(response.data);
      setNecesidades(null);
      setMensaje(`Orden ${response.data.numero_orden} creada (${response.data.estado})`);
    } catch (err) {
      const errorMsg = getErrorMessage(err);
      setMensaje(`Error al crear orden: ${errorMsg}`);
      console.error(err);
    } finally {
      setCargando(false);
    }
  };

  const handleIniciar = async () => {
    if (!ordenActual) return setMensaje('No hay orden activa');
    setCargando(true);
    try {
      const response = await produccionAPI.iniciarProduccion(ordenActual.id);
      setOrdenActual({ ...ordenActual, estado: response.data.estado });
      setMensaje(`Orden ${ordenActual.numero_orden} → ${response.data.estado}`);
    } catch (err) {
      setMensaje(`Error: ${getErrorMessage(err)}`);
    } finally {
      setCargando(false);
    }
  };

  const handleConsumir = async () => {
    if (!ordenActual) return setMensaje('No hay orden activa');
    setCargando(true);
    try {
      await produccionAPI.consumirInventario(ordenActual.id);
      setMensaje(`Inventario consumido para orden ${ordenActual.numero_orden}`);
    } catch (err) {
      setMensaje(`Error: ${getErrorMessage(err)}`);
    } finally {
      setCargando(false);
    }
  };

  const handleCompletar = async () => {
    if (!ordenActual) return setMensaje('No hay orden activa');
    setCargando(true);
    try {
      const response = await produccionAPI.completarProduccion(ordenActual.id);
      setOrdenActual({ ...ordenActual, estado: response.data.estado });
      setMensaje(`Orden ${ordenActual.numero_orden} completada ✅`);
    } catch (err) {
      setMensaje(`Error: ${getErrorMessage(err)}`);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <h2>Producción</h2>
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div>
          <label>Producto: </label>
          <select value={selectedProducto} onChange={(e) => setSelectedProducto(e.target.value)}>
            <option value="">Seleccione...</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label>Cantidad (paquetes): </label>
          <input type="number" min="1" value={cantidad} onChange={(e) => setCantidad(parseInt(e.target.value) || 0)} />
        </div>
        <button onClick={handleCalcular} disabled={cargando}>Calcular necesidades</button>
        <button onClick={handleCrearOrden} disabled={cargando}>Crear orden</button>
      </div>

      {necesidades && (
        <div style={{ border: '1px solid #ccc', padding: '15px', marginBottom: '20px' }}>
          <h3>Necesidades</h3>
          <ul>
            {necesidades.ingredientes?.map(ing => (
              <li key={ing.ingrediente_id}>
                {ing.ingrediente_nombre}: {ing.cantidad_requerida} {ing.unidad_medida}
                {!ing.suficiente && <span style={{ color: 'red' }}> ❌ Stock: {ing.stock_actual}</span>}
              </li>
            ))}
          </ul>
          <p><strong>¿Puede producir?</strong> {necesidades.puede_producir ? '✅ Sí' : '❌ No'}</p>
          <p><strong>{necesidades.mensaje}</strong></p>
        </div>
      )}

      {ordenActual && (
        <div style={{ border: '1px solid green', padding: '15px', marginTop: '20px' }}>
          <h3>Orden: {ordenActual.numero_orden}</h3>
          <p>Estado: <strong>{ordenActual.estado}</strong></p>
          <p>Costo estimado: ${ordenActual.costo_estimado}</p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={handleIniciar} disabled={ordenActual.estado !== 'pendiente' || cargando}>Iniciar</button>
            <button onClick={handleConsumir} disabled={ordenActual.estado !== 'en_produccion' || cargando}>Consumir inventario</button>
            <button onClick={handleCompletar} disabled={ordenActual.estado !== 'en_produccion' || cargando}>Completar</button>
          </div>
        </div>
      )}

      {mensaje && (
        <p style={{ marginTop: '20px', padding: '10px', backgroundColor: '#e3f2fd', borderRadius: '4px' }}>
          {mensaje}
        </p>
      )}
    </div>
  );
};

export default Produccion;