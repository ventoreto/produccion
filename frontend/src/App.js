import React, { useState, useEffect } from 'react';
import { useCookies } from 'react-cookie';
import Login from './components/Login';
import IngredientesList from './components/IngredientesList';
import FormulasList from './components/FormulasList';
import ProductosList from './components/ProductosList';
import CalculadoraCostos from './components/CalculadoraCostos';
import HistorialCostos from './components/HistorialCostos';
import Produccion from './components/Produccion';
import Dashboard from './components/Dashboard';
import TableroKanban from './components/TableroKanban';
import GestionOrdenes from './components/GentionOrdenes';
import ReportesProduccion from './components/ReportesProduccion';
import './App.css';

function App() {
  const [cookies, setCookie, removeCookie] = useCookies(['token', 'usuario']);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usuario, setUsuario] = useState(null);
  const [activeTab, setActiveTab] = useState('ingredientes');

  useEffect(() => {
    if (cookies.token && cookies.usuario) {
      try {
        const usuarioData = typeof cookies.usuario === 'string' 
          ? JSON.parse(cookies.usuario) 
          : cookies.usuario;
        setUsuario(usuarioData);
        setIsAuthenticated(true);
      } catch (error) {
        console.error('Error parsing usuario:', error);
        removeCookie('token', { path: '/' });
        removeCookie('usuario', { path: '/' });
      }
    }
  }, [cookies, removeCookie]);

  const handleLogin = (userData) => {
    setUsuario(userData);
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    removeCookie('token', { path: '/' });
    removeCookie('usuario', { path: '/' });
    setIsAuthenticated(false);
    setUsuario(null);
  };

  if (!isAuthenticated) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="App">
      <header style={{
        backgroundColor: '#282c34',
        padding: '20px',
        color: 'white',
        textAlign: 'center'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <div>
            <h1>🍞 Panificadora - Sistema de Costos</h1>
            <p>Gestión de Ingredientes, Fórmulas y Productos</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ margin: 0 }}>
              👋 Hola, <strong>{usuario?.nombre}</strong> ({usuario?.rol})
            </p>
            <button
              onClick={handleLogout}
              style={{
                marginTop: '5px',
                padding: '5px 15px',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer'
              }}
            >
              Cerrar Sesión
            </button>
          </div>
        </div>
      </header>
      
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '20px', flexWrap: 'wrap' }}>
        <button onClick={() => setActiveTab('tablero')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'tablero' ? '#00BCD4' : '#ddd', color: activeTab === 'tablero' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>🎯 Tablero</button>
        <button onClick={() => setActiveTab('dashboard')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'dashboard' ? '#673AB7' : '#ddd', color: activeTab === 'dashboard' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📊 Dashboard</button>
        <button onClick={() => setActiveTab('ingredientes')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'ingredientes' ? '#4CAF50' : '#ddd', color: activeTab === 'ingredientes' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📦 Ingredientes</button>
        <button onClick={() => setActiveTab('formulas')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'formulas' ? '#2196F3' : '#ddd', color: activeTab === 'formulas' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📋 Fórmulas</button>
        <button onClick={() => setActiveTab('productos')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'productos' ? '#FF9800' : '#ddd', color: activeTab === 'productos' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>🍞 Productos</button>
        <button onClick={() => setActiveTab('costos')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'costos' ? '#9C27B0' : '#ddd', color: activeTab === 'costos' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>💰 Calcular Costos</button>
        <button onClick={() => setActiveTab('historial')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'historial' ? '#795548' : '#ddd', color: activeTab === 'historial' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📜 Historial</button>
        <button onClick={() => setActiveTab('produccion')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'produccion' ? '#E91E63' : '#ddd', color: activeTab === 'produccion' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>🏭 Producción</button>
        <button onClick={() => setActiveTab('reportes')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'reportes' ? '#009688' : '#ddd', color: activeTab === 'reportes' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📄 Reportes</button>
        <button onClick={() => setActiveTab('ordenes')} style={{ padding: '10px 20px', backgroundColor: activeTab === 'ordenes' ? '#3F51B5' : '#ddd', color: activeTab === 'ordenes' ? 'white' : '#333', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>📋 Órdenes</button>
      </div>
      
      <main>
        {activeTab === 'tablero' && <TableroKanban />}
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'ingredientes' && <IngredientesList />}
        {activeTab === 'formulas' && <FormulasList />}
        {activeTab === 'productos' && <ProductosList />}
        {activeTab === 'costos' && <CalculadoraCostos />}
        {activeTab === 'historial' && <HistorialCostos />}
        {activeTab === 'produccion' && <Produccion />}
        {activeTab === 'reportes' && <ReportesProduccion />}
        {activeTab === 'ordenes' && <GestionOrdenes />}
      </main>
    </div>
  );
}

export default App;