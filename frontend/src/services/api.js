// frontend/src/services/api.js
import axios from 'axios';
import Cookies from 'js-cookie';

const API_URL = 'http://localhost:8001/api';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar el token a todas las peticiones
api.interceptors.request.use(
  (config) => {
    const token = Cookies.get('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores de autenticación
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expirado o inválido
      Cookies.remove('token');
      Cookies.remove('usuario');
      window.location.href = '/';
    }
    return Promise.reject(error);
  }
);

// ==================== SERVICIOS ====================

// Servicio de Ingredientes
export const ingredientesAPI = {
  getAll: () => api.get('/ingredientes'),
  getById: (id) => api.get(`/ingredientes/${id}`),
  create: (data) => api.post('/ingredientes', data),
  update: (id, data) => api.put(`/ingredientes/${id}`, data),
  delete: (id) => api.delete(`/ingredientes/${id}`),
};

// Servicio de Fórmulas
export const formulasAPI = {
  getAll: () => api.get('/formulas'),
  getById: (id) => api.get(`/formulas/${id}`),
  create: (data) => api.post('/formulas', data),
  update: (id, data) => api.put(`/formulas/${id}`, data),
  delete: (id) => api.delete(`/formulas/${id}`),
};

// Servicio de Productos
export const productosAPI = {
  getAll: () => api.get('/productos'),
  getById: (id) => api.get(`/productos/${id}`),
  create: (data) => api.post('/productos', data),
  update: (id, data) => api.put(`/productos/${id}`, data),
  delete: (id) => api.delete(`/productos/${id}`),
};

// Servicio de Costos
export const costosAPI = {
  calcular: (productoId, cantidad) =>
    api.post('/costos/calcular', null, { params: { producto_id: productoId, cantidad } }),
  guardar: (productoId, cantidad, fecha) =>
    api.post('/costos/guardar', null, { params: { producto_id: productoId, cantidad_producida: cantidad, fecha } }),
  getHistorial: (productoId) =>
    api.get(`/costos/historial/${productoId}`),
};

// Servicio de Producción
export const produccionAPI = {
  calcularNecesidades: (productoId, cantidad) =>
    api.post('/produccion/calcular-necesidades', null, {
      params: { producto_id: productoId, cantidad: cantidad }
    }),
  crearOrden: (productoId, cantidad, fechaPlanificada = null, observaciones = '') => {
    const fecha = fechaPlanificada || new Date().toISOString().split('T')[0];
    return api.post('/produccion/crear-orden', {
      producto_id: productoId,
      cantidad: cantidad,
      fecha_planificada: fecha,
      observaciones: observaciones
    });
  },
  iniciarProduccion: (ordenId) =>
    api.post('/produccion/iniciar-produccion', { orden_id: ordenId }),
  consumirInventario: (ordenId) =>
    api.post('/produccion/consumir-inventario', { orden_id: ordenId }),
  completarProduccion: (ordenId, cantidadProducida = null, cantidadDefectuosa = 0, observaciones = '') =>
    api.post('/produccion/completar-produccion', {
      orden_id: ordenId,
      cantidad_producida: cantidadProducida,
      cantidad_defectuosa: cantidadDefectuosa,
      observaciones: observaciones
    }),
};

// Servicio de Dashboard
export const dashboardAPI = {
  getIndicadores: () => api.get('/dashboard/indicadores'),
};

// Servicio de Reportes (opcional pero consistente)
export const reportesAPI = {
  getProduccion: (fechaDesde, fechaHasta, productoId = null) => {
    let url = `/reportes/produccion?fecha_desde=${fechaDesde}&fecha_hasta=${fechaHasta}`;
    if (productoId) url += `&producto_id=${productoId}`;
    return api.get(url);
  },
};

export default api;