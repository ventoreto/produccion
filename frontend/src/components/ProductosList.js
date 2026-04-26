import React, { useState, useEffect } from 'react';
import { productosAPI, formulasAPI } from '../services/api';

const ProductosList = () => {
  const [productos, setProductos] = useState([]);
  const [formulas, setFormulas] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    presentacion: '',
    peso_unitario_g: '',
    formula_id: '',
    unidades_por_bandeja: 1
  });

  useEffect(() => {
    fetchProductos();
    fetchFormulas();
  }, []);

  const fetchProductos = async () => {
    try {
      const response = await productosAPI.getAll();
      setProductos(response.data);
    } catch (error) {
      console.error('Error fetching productos:', error);
    }
  };

  const fetchFormulas = async () => {
    try {
      const response = await formulasAPI.getAll();
      setFormulas(response.data);
    } catch (error) {
      console.error('Error fetching formulas:', error);
    }
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await productosAPI.update(editingId, formData);
      } else {
        await productosAPI.create(formData);
      }
      resetForm();
      fetchProductos();
    } catch (error) {
      console.error('Error saving producto:', error);
    }
  };

  const handleEdit = (producto) => {
    setEditingId(producto.id);
    setFormData({
      nombre: producto.nombre,
      presentacion: producto.presentacion,
      peso_unitario_g: producto.peso_unitario_g,
      formula_id: producto.formula_id,
      unidades_por_bandeja: producto.unidades_por_bandeja || 1
    });
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Eliminar este producto?')) {
      try {
        await productosAPI.delete(id);
        fetchProductos();
      } catch (error) {
        console.error('Error deleting producto:', error);
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      nombre: '',
      presentacion: '',
      peso_unitario_g: '',
      formula_id: '',
      unidades_por_bandeja: 1
    });
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Productos</h2>
      <form onSubmit={handleSubmit} style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <input
          type="text"
          name="nombre"
          placeholder="Nombre"
          value={formData.nombre}
          onChange={handleInputChange}
          required
        />
        <input
          type="text"
          name="presentacion"
          placeholder="Presentación (ej: 12 unidades)"
          value={formData.presentacion}
          onChange={handleInputChange}
          required
        />
        <input
          type="number"
          name="peso_unitario_g"
          placeholder="Peso unitario (g)"
          value={formData.peso_unitario_g}
          onChange={handleInputChange}
          required
        />
        <input
          type="number"
          name="unidades_por_bandeja"
          placeholder="Unidades por bandeja"
          value={formData.unidades_por_bandeja}
          onChange={handleInputChange}
          required
        />
        <select name="formula_id" value={formData.formula_id} onChange={handleInputChange} required>
          <option value="">Seleccione fórmula</option>
          {formulas.map(f => (
            <option key={f.id} value={f.id}>{f.nombre}</option>
          ))}
        </select>
        <button type="submit">{editingId ? 'Actualizar' : 'Crear'}</button>
        {editingId && <button type="button" onClick={resetForm}>Cancelar</button>}
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#f2f2f2' }}>
            <th style={{ padding: '8px', textAlign: 'left' }}>ID</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Nombre</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Presentación</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Peso (g)</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Unid./bandeja</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Fórmula</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productos.map(p => (
            <tr key={p.id} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: '8px' }}>{p.id}</td>
              <td style={{ padding: '8px' }}>{p.nombre}</td>
              <td style={{ padding: '8px' }}>{p.presentacion}</td>
              <td style={{ padding: '8px' }}>{p.peso_unitario_g}</td>
              <td style={{ padding: '8px' }}>{p.unidades_por_bandeja || 1}</td>
              <td style={{ padding: '8px' }}>{p.formula?.nombre || '-'}</td>
              <td style={{ padding: '8px' }}>
                <button onClick={() => handleEdit(p)} style={{ marginRight: '5px' }}>Editar</button>
                <button onClick={() => handleDelete(p.id)}>Eliminar</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ProductosList;