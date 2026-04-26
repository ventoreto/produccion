import React, { useState, useEffect } from 'react';
import { ingredientesAPI } from '../services/api';

function IngredientesList() {
  const [ingredientes, setIngredientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    costo_por_unidad: '',
    unidad_medida: 'kg'
  });

  useEffect(() => {
    loadIngredientes();
  }, []);

  const loadIngredientes = async () => {
    try {
      setLoading(true);
      const response = await ingredientesAPI.getAll();
      setIngredientes(response.data);
    } catch (error) {
      console.error('Error:', error);
      alert('Error al cargar los ingredientes');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = {
        nombre: formData.nombre,
        costo_por_unidad: parseFloat(formData.costo_por_unidad),
        unidad_medida: formData.unidad_medida
      };
      
      if (editingId) {
        await ingredientesAPI.update(editingId, data);
        alert('Ingrediente actualizado exitosamente');
      } else {
        await ingredientesAPI.create(data);
        alert('Ingrediente creado exitosamente');
      }
      
      resetForm();
      loadIngredientes();
    } catch (error) {
      console.error('Error:', error);
      alert(editingId ? 'Error al actualizar' : 'Error al crear');
    }
  };

  const handleEdit = (ingrediente) => {
    setEditingId(ingrediente.id);
    setFormData({
      nombre: ingrediente.nombre,
      costo_por_unidad: ingrediente.costo_por_unidad,
      unidad_medida: ingrediente.unidad_medida
    });
    setShowForm(true);
  };

  const handleDelete = async (id, nombre) => {
    if (window.confirm(`¿Eliminar ingrediente "${nombre}"?`)) {
      try {
        await ingredientesAPI.delete(id);
        alert('Ingrediente eliminado');
        loadIngredientes();
      } catch (error) {
        console.error('Error:', error);
        alert('Error al eliminar (puede estar en uso)');
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({ nombre: '', costo_por_unidad: '', unidad_medida: 'kg' });
    setShowForm(false);
  };

  if (loading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Cargando ingredientes...</div>;
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h2>📦 Ingredientes</h2>
        <button 
          onClick={() => setShowForm(!showForm)}
          style={{
            padding: '10px 20px',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          {showForm ? 'Cancelar' : '+ Nuevo Ingrediente'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} style={{
          marginBottom: '20px',
          padding: '20px',
          border: '1px solid #ddd',
          borderRadius: '5px',
          backgroundColor: '#f9f9f9'
        }}>
          <h3>{editingId ? 'Editar Ingrediente' : 'Nuevo Ingrediente'}</h3>
          <div style={{ marginBottom: '10px' }}>
            <label>Nombre: </label>
            <input
              type="text"
              value={formData.nombre}
              onChange={(e) => setFormData({...formData, nombre: e.target.value})}
              required
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            />
          </div>
          <div style={{ marginBottom: '10px' }}>
            <label>Costo por unidad: </label>
            <input
              type="number"
              step="0.01"
              value={formData.costo_por_unidad}
              onChange={(e) => setFormData({...formData, costo_por_unidad: e.target.value})}
              required
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            />
          </div>
          <div style={{ marginBottom: '10px' }}>
            <label>Unidad de medida: </label>
            <select
              value={formData.unidad_medida}
              onChange={(e) => setFormData({...formData, unidad_medida: e.target.value})}
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
            >
              <option value="kg">Kilogramos (kg)</option>
              <option value="g">Gramos (g)</option>
              <option value="litro">Litros (L)</option>
              <option value="unidad">Unidades</option>
            </select>
          </div>
          <button type="submit" style={{
            padding: '10px 20px',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}>
            {editingId ? 'Actualizar' : 'Guardar'}
          </button>
        </form>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px' }}>
        <thead>
          <tr style={{ backgroundColor: '#f2f2f2' }}>
            <th style={{ padding: '12px', textAlign: 'left' }}>ID</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Nombre</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Costo</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Unidad</th>
            <th style={{ padding: '12px', textAlign: 'left' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {ingredientes.map((ing) => (
            <tr key={ing.id}>
              <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>{ing.id}</td>
              <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>{ing.nombre}</td>
              <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>${ing.costo_por_unidad}</td>
              <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>{ing.unidad_medida}</td>
              <td style={{ padding: '12px', borderBottom: '1px solid #ddd' }}>
                <button onClick={() => handleEdit(ing)} style={{ marginRight: '5px', padding: '5px 10px', cursor: 'pointer' }}>✏️</button>
                <button onClick={() => handleDelete(ing.id, ing.nombre)} style={{ padding: '5px 10px', backgroundColor: '#f44336', color: 'white', border: 'none', borderRadius: '3px', cursor: 'pointer' }}>🗑️</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default IngredientesList;
