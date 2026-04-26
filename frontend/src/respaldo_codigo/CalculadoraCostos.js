import React, { useState, useEffect } from 'react';
import { productosAPI, costosAPI } from '../services/api';

function CalculadoraCostos() {
  const [productos, setProductos] = useState([]);
  const [selectedProducto, setSelectedProducto] = useState('');
  const [cantidadPaquetes, setCantidadPaquetes] = useState('');
  const [margenGanancia, setMargenGanancia] = useState(30);
  const [calculando, setCalculando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    loadProductos();
  }, []);

  const loadProductos = async () => {
    try {
      const response = await productosAPI.getAll();
      setProductos(response.data);
    } catch (error) {
      console.error('Error:', error);
      alert('Error al cargar los productos');
    }
  };

  const getUnidadesPorPaquete = (presentacion) => {
    const match = presentacion.match(/(\d+)\s*unidades?/i);
    return match ? parseInt(match[1]) : 1;
  };

  const handleCalcular = async () => {
    if (!selectedProducto || !cantidadPaquetes) {
      alert('Seleccione un producto y especifique la cantidad de paquetes');
      return;
    }

    if (cantidadPaquetes <= 0) {
      alert('La cantidad debe ser mayor a 0');
      return;
    }

    if (margenGanancia >= 100) {
      alert('El margen de ganancia debe ser menor a 100%');
      return;
    }

    const producto = productos.find(p => p.id === parseInt(selectedProducto));
    const unidadesPorPaquete = getUnidadesPorPaquete(producto.presentacion);
    const cantidadTotalUnidades = cantidadPaquetes * unidadesPorPaquete;

    setCalculando(true);
    try {
      const response = await costosAPI.calcular(selectedProducto, cantidadTotalUnidades);
      const data = response.data;
      
      const costoPorPaquete = data.costo_por_unidad * unidadesPorPaquete;
      const margenDecimal = margenGanancia / 100;
      
      // CORRECCIÓN: Precio de venta basado en margen sobre VENTA
      // Fórmula: Precio = Costo / (1 - Margen)
      const precioVentaPaquete = costoPorPaquete / (1 - margenDecimal);
      const precioVentaUnidad = data.costo_por_unidad / (1 - margenDecimal);
      const gananciaPorPaquete = precioVentaPaquete - costoPorPaquete;
      const gananciaTotal = gananciaPorPaquete * cantidadPaquetes;
      
      setResultado({
        ...data,
        unidades_por_paquete: unidadesPorPaquete,
        cantidad_paquetes: cantidadPaquetes,
        costo_por_paquete: costoPorPaquete,
        precio_venta_paquete: precioVentaPaquete,
        precio_venta_unidad: precioVentaUnidad,
        ganancia_por_paquete: gananciaPorPaquete,
        ganancia_total: gananciaTotal,
        margen_ganancia: margenGanancia
      });
    } catch (error) {
      console.error('Error:', error);
      alert('Error al calcular el costo');
      setResultado(null);
    } finally {
      setCalculando(false);
    }
  };

  const handleGuardar = async () => {
    if (!resultado) return;
    
    setGuardando(true);
    try {
      await costosAPI.guardar(selectedProducto, resultado.cantidad_producida);
      alert('Costo guardado en el historial');
    } catch (error) {
      console.error('Error:', error);
      alert('Error al guardar el costo');
    } finally {
      setGuardando(false);
    }
  };

  const limpiar = () => {
    setSelectedProducto('');
    setCantidadPaquetes('');
    setMargenGanancia(30);
    setResultado(null);
  };

  const productoSeleccionado = productos.find(p => p.id === parseInt(selectedProducto));
  const unidadesPorPaquete = productoSeleccionado ? getUnidadesPorPaquete(productoSeleccionado.presentacion) : 0;

  return (
    <div style={{ padding: '20px' }}>
      <h2>💰 Calculadora de Costos</h2>
      <p style={{ color: '#666', marginBottom: '20px' }}>
        Calcula el costo de producción por paquete y sugiere precio de venta
      </p>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '20px',
        marginBottom: '20px'
      }}>
        <div>
          <label>Producto: </label>
          <select
            value={selectedProducto}
            onChange={(e) => setSelectedProducto(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              marginTop: '5px',
              border: '1px solid #ddd',
              borderRadius: '5px'
            }}
          >
            <option value="">Seleccionar producto...</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>
                {p.nombre} - {p.presentacion} ({p.peso_unitario_g}g c/u)
              </option>
            ))}
          </select>
          {productoSeleccionado && (
            <small style={{ color: '#666', display: 'block', marginTop: '5px' }}>
              📦 Cada paquete contiene {unidadesPorPaquete} unidades
            </small>
          )}
        </div>

        <div>
          <label>Cantidad de paquetes a producir: </label>
          <input
            type="number"
            value={cantidadPaquetes}
            onChange={(e) => setCantidadPaquetes(e.target.value)}
            placeholder="Ej: 100"
            style={{
              width: '100%',
              padding: '10px',
              marginTop: '5px',
              border: '1px solid #ddd',
              borderRadius: '5px'
            }}
          />
          {cantidadPaquetes && productoSeleccionado && (
            <small style={{ color: '#666', display: 'block', marginTop: '5px' }}>
              🔢 Total unidades: {cantidadPaquetes * unidadesPorPaquete} unidades
            </small>
          )}
        </div>

        <div>
          <label>Margen de ganancia sobre venta (%): </label>
          <input
            type="number"
            value={margenGanancia}
            onChange={(e) => setMargenGanancia(parseFloat(e.target.value))}
            step="5"
            min="0"
            max="95"
            style={{
              width: '100%',
              padding: '10px',
              marginTop: '5px',
              border: '1px solid #ddd',
              borderRadius: '5px'
            }}
          />
          <small style={{ color: '#666', display: 'block', marginTop: '5px' }}>
            Ej: 30% significa que el 30% del precio final es ganancia
          </small>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          onClick={handleCalcular}
          disabled={calculando}
          style={{
            padding: '12px 24px',
            backgroundColor: '#9C27B0',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: calculando ? 'not-allowed' : 'pointer',
            opacity: calculando ? 0.7 : 1
          }}
        >
          {calculando ? 'Calculando...' : 'Calcular Costo'}
        </button>
        
        <button
          onClick={limpiar}
          style={{
            padding: '12px 24px',
            backgroundColor: '#666',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Limpiar
        </button>
      </div>

      {resultado && (
        <div style={{
          marginTop: '30px',
          padding: '20px',
          border: '2px solid #9C27B0',
          borderRadius: '10px',
          backgroundColor: '#f9f9f9'
        }}>
          <h3 style={{ color: '#9C27B0', marginBottom: '20px' }}>📊 Resultado del Cálculo</h3>
          
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '15px',
            marginBottom: '20px',
            padding: '15px',
            backgroundColor: '#e3f2fd',
            borderRadius: '8px'
          }}>
            <div><strong>📦 Paquetes:</strong> {resultado.cantidad_paquetes}</div>
            <div><strong>🍞 Unidades por paquete:</strong> {resultado.unidades_por_paquete}</div>
            <div><strong>🔢 Total unidades:</strong> {resultado.cantidad_producida}</div>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '15px',
            marginBottom: '20px',
            padding: '15px',
            backgroundColor: 'white',
            borderRadius: '8px'
          }}>
            <div><strong>💰 Costo por unidad:</strong> <span style={{ color: '#FF9800' }}>${resultado.costo_por_unidad.toFixed(2)}</span></div>
            <div><strong>💰 Costo por paquete:</strong> <span style={{ color: '#FF9800' }}>${resultado.costo_por_paquete.toFixed(2)}</span></div>
            <div><strong>💵 Precio venta por unidad:</strong> <span style={{ color: '#4CAF50', fontSize: '1.1em' }}>${resultado.precio_venta_unidad.toFixed(2)}</span></div>
            <div><strong>💵 Precio venta por paquete:</strong> <span style={{ color: '#4CAF50', fontSize: '1.1em' }}>${resultado.precio_venta_paquete.toFixed(2)}</span></div>
            <div><strong>📈 Ganancia por paquete:</strong> <span style={{ color: '#2196F3' }}>${resultado.ganancia_por_paquete.toFixed(2)}</span></div>
            <div><strong>📈 Ganancia total:</strong> <span style={{ color: '#2196F3', fontSize: '1.1em' }}>${resultado.ganancia_total.toFixed(2)}</span></div>
            <div><strong>🎯 Margen sobre venta:</strong> {resultado.margen_ganancia}%</div>
            <div><strong>🏭 Costo total producción:</strong> ${resultado.costo_total_masa}</div>
          </div>

          <div style={{
            marginBottom: '20px',
            padding: '15px',
            backgroundColor: '#fff3e0',
            borderRadius: '8px',
            borderLeft: '4px solid #FF9800'
          }}>
            <strong>📐 Fórmula aplicada:</strong>
            <ul style={{ marginTop: '10px', marginLeft: '20px' }}>
              <li>Precio de venta = Costo / (1 - Margen%)</li>
              <li>Ejemplo: ${resultado.costo_por_paquete.toFixed(2)} / (1 - {resultado.margen_ganancia/100}) = ${resultado.precio_venta_paquete.toFixed(2)}</li>
              <li>Del precio final, el {resultado.margen_ganancia}% es ganancia = ${(resultado.precio_venta_paquete * resultado.margen_ganancia/100).toFixed(2)}</li>
            </ul>
          </div>

          <button
            onClick={handleGuardar}
            disabled={guardando}
            style={{
              padding: '10px 20px',
              backgroundColor: '#4CAF50',
              color: 'white',
              border: 'none',
              borderRadius: '5px',
              cursor: guardando ? 'not-allowed' : 'pointer',
              marginBottom: '20px'
            }}
          >
            {guardando ? 'Guardando...' : '💾 Guardar en Historial'}
          </button>

          <h4>📋 Detalle de Ingredientes:</h4>
          <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '10px' }}>
            <thead>
              <tr style={{ backgroundColor: '#e0e0e0' }}>
                <th style={{ padding: '10px', textAlign: 'left' }}>Ingrediente</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Cantidad</th>
                <th style={{ padding: '10px', textAlign: 'right' }}>Costo</th>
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
            <tfoot>
              <tr style={{ backgroundColor: '#f0f0f0', fontWeight: 'bold' }}>
                <td style={{ padding: '10px' }}>TOTAL</td>
                <td style={{ padding: '10px', textAlign: 'right' }}></td>
                <td style={{ padding: '10px', textAlign: 'right' }}>${resultado.costo_total_masa}</td>
              </tr>
            </tfoot>
          </table>

          <div style={{
            marginTop: '20px',
            padding: '15px',
            backgroundColor: '#e8f5e9',
            borderRadius: '8px',
            borderLeft: '4px solid #4CAF50'
          }}>
            <strong>💡 Recomendación de precio de venta:</strong>
            <ul style={{ marginTop: '10px', marginLeft: '20px' }}>
              <li>💰 Precio por unidad: <strong>${resultado.precio_venta_unidad.toFixed(2)}</strong></li>
              <li>📦 Precio por paquete ({resultado.unidades_por_paquete} unidades): <strong>${resultado.precio_venta_paquete.toFixed(2)}</strong></li>
              <li>📈 Ganancia total estimada: <strong>${resultado.ganancia_total.toFixed(2)}</strong></li>
              <li>🎯 Margen sobre venta: <strong>{resultado.margen_ganancia}%</strong> (del precio final)</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default CalculadoraCostos;
