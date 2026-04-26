import React, { useState, useEffect } from 'react';
import { formulasAPI, ingredientesAPI } from '../services/api';

const FormulasList = () => {
  const [formulas, setFormulas] = useState([]);
  const [ingredientes, setIngredientes] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    rendimiento_masa_kg: '',
    capacidad_kg_por_batch: 70,
    ingredientes: []
  });
  const [selectedIngrediente, setSelectedIngrediente] = useState('');
  const [cantidadIngrediente, setCantidadIngrediente] = useState('');

  useEffect(() => {
    fetchFormulas();
    fetchIngredientes();
  }, []);

  const fetchFormulas = async () => {
    try {
      const response = await formulasAPI.getAll();
      setFormulas(response.data);
    } catch (error) {
      console.error('Error fetching formulas:', error);
    }
  };

  const fetchIngredientes = async () => {
    try {
      const response = await ingredientesAPI.getAll();
      setIngredientes(response.data);
    } catch (error) {
      console.error('Error fetching ingredientes:', error);
    }
  };

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const addIngrediente = () => {
    if (!selectedIngrediente || !cantidadIngrediente) return;
    const ingrediente = ingredientes.find(i => i.id === parseInt(selectedIngrediente));
    if (!ingrediente) return;
    const nuevoIngrediente = {
      ingrediente_id: ingrediente.id,
      ingrediente_nombre: ingrediente.nombre,
      cantidad: parseFloat(cantidadIngrediente)
    };
    setFormData({
      ...formData,
      ingredientes: [...formData.ingredientes, nuevoIngrediente]
    });
    setSelectedIngrediente('');
    setCantidadIngrediente('');
  };

  const removeIngrediente = (index) => {
    const newIngredientes = [...formData.ingredientes];
    newIngredientes.splice(index, 1);
    setFormData({ ...formData, ingredientes: newIngredientes });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        await formulasAPI.update(editingId, formData);
      } else {
        await formulasAPI.create(formData);
      }
      resetForm();
      fetchFormulas();
    } catch (error) {
      console.error('Error saving formula:', error);
    }
  };

  const handleEdit = (formula) => {
    setEditingId(formula.id);
    setFormData({
      nombre: formula.nombre,
      descripcion: formula.descripcion || '',
      rendimiento_masa_kg: formula.rendimiento_masa_kg,
      capacidad_kg_por_batch: formula.capacidad_kg_por_batch || 70,
      ingredientes: formula.ingredientes.map(i => ({
        ingrediente_id: i.ingrediente_id,
        ingrediente_nombre: i.ingrediente.nombre,
        cantidad: i.cantidad
      }))
    });
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Eliminar esta fórmula?')) {
      try {
        await formulasAPI.delete(id);
        fetchFormulas();
      } catch (error) {
        console.error('Error deleting formula:', error);
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      nombre: '',
      descripcion: '',
      rendimiento_masa_kg: '',
      capacidad_kg_por_batch: 70,
      ingredientes: []
    });
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Fórmulas</h2>
      <form onSubmit={handleSubmit} style={{ marginBottom: '20px', border: '1px solid #ccc', padding: '15px', borderRadius: '5px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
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
            name="descripcion"
            placeholder="Descripción"
            value={formData.descripcion}
            onChange={handleInputChange}
          />
          <input
            type="number"
            name="rendimiento_masa_kg"
            placeholder="Rendimiento masa (kg)"
            value={formData.rendimiento_masa_kg}
            onChange={handleInputChange}
            step="0.01"
            required
          />
          <input
            type="number"
            name="capacidad_kg_por_batch"
            placeholder="Capacidad kg por batch"
            value={formData.capacidad_kg_por_batch}
            onChange={handleInputChange}
            step="0.1"
            required
          />
        </div>
        <div style={{ marginBottom: '10px' }}>
          <h4>Ingredientes</h4>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
            <select value={selectedIngrediente} onChange={(e) => setSelectedIngrediente(e.target.value)}>
              <option value="">Seleccione ingrediente</option>
              {ingredientes.map(i => (
                <option key={i.id} value={i.id}>{i.nombre}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Cantidad (kg)"
              value={cantidadIngrediente}
              onChange={(e) => setCantidadIngrediente(e.target.value)}
              step="0.01"
            />
            <button type="button" onClick={addIngrediente}>Agregar</button>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#f2f2f2' }}>
                <th style={{ padding: '8px', textAlign: 'left' }}>Ingrediente</th>
                <th style={{ padding: '8px', textAlign: 'right' }}>Cantidad (kg)</th>
                <th style={{ padding: '8px', textAlign: 'center' }}>Acciones</th>
               </tr>
            </thead>
            <tbody>
              {formData.ingredientes.map((ing, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '8px' }}>{ing.ingrediente_nombre}</td>
                  <td style={{ padding: '8px', textAlign: 'right' }}>{ing.cantidad}</td>
                  <td style={{ padding: '8px', textAlign: 'center' }}>
                    <button type="button" onClick={() => removeIngrediente(idx)}>Eliminar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="submit">{editingId ? 'Actualizar' : 'Crear'}</button>
        {editingId && <button type="button" onClick={resetForm} style={{ marginLeft: '10px' }}>Cancelar</button>}
      </form>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ backgroundColor: '#f2f2f2' }}>
            <th style={{ padding: '8px', textAlign: 'left' }}>ID</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Nombre</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Descripción</th>
            <th style={{ padding: '8px', textAlign: 'right' }}>Rend. masa (kg)</th>
            <th style={{ padding: '8px', textAlign: 'right' }}>Capacidad batch (kg)</th>
            <th style={{ padding: '8px', textAlign: 'left' }}>Ingredientes</th>
            <th style={{ padding: '8px', textAlign: 'center' }}>Acciones</th>
           </tr>
        </thead>
        <tbody>
          {formulas.map(f => (
            <tr key={f.id} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: '8px' }}>{f.id}</td>
              <td style={{ padding: '8px' }}>{f.nombre}</td>
              <td style={{ padding: '8px' }}>{f.descripcion || '-'}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{f.rendimiento_masa_kg}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{f.capacidad_kg_por_batch || 70}</td>
              <td style={{ padding: '8px' }}>
                {f.ingredientes?.map(i => `${i.ingrediente.nombre}: ${i.cantidad} kg`).join(', ')}
               </td>
              <td style={{ padding: '8px', textAlign: 'center' }}>
                <button onClick={() => handleEdit(f)} style={{ marginRight: '5px' }}>Editar</button>
                <button onClick={() => handleDelete(f.id)}>Eliminar</button>
               </td>
             </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default FormulasList;  