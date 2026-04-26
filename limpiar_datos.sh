#!/bin/bash

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}⚠️  Este script limpiará TODOS los datos de la base de datos${NC}"
echo -e "${YELLOW}   - Ingredientes${NC}"
echo -e "${YELLOW}   - Fórmulas${NC}"
echo -e "${YELLOW}   - Productos${NC}"
echo -e "${YELLOW}   - Historial de costos${NC}"
echo -e "${RED}   - El usuario ADMIN se mantiene${NC}"
echo ""
read -p "¿Estás seguro? (escribe 'si' para continuar): " confirmacion

if [ "$confirmacion" != "si" ]; then
    echo -e "${GREEN}Operación cancelada. No se eliminaron datos.${NC}"
    exit 0
fi

echo -e "${YELLOW}Limpiando base de datos...${NC}"

sudo -u postgres psql -d panificadora_costos << 'SQL'
-- Limpiar todas las tablas
TRUNCATE TABLE formulas_ingredientes CASCADE;
TRUNCATE TABLE registros_costos CASCADE;
TRUNCATE TABLE productos CASCADE;
TRUNCATE TABLE formulas CASCADE;
TRUNCATE TABLE ingredientes CASCADE;

-- Reiniciar contadores
ALTER SEQUENCE ingredientes_id_seq RESTART WITH 1;
ALTER SEQUENCE formulas_id_seq RESTART WITH 1;
ALTER SEQUENCE productos_id_seq RESTART WITH 1;
ALTER SEQUENCE registros_costos_id_seq RESTART WITH 1;
ALTER SEQUENCE formulas_ingredientes_id_seq RESTART WITH 1;

-- Verificar limpieza
DO $$
DECLARE
    ing_count INTEGER;
    form_count INTEGER;
    prod_count INTEGER;
    user_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO ing_count FROM ingredientes;
    SELECT COUNT(*) INTO form_count FROM formulas;
    SELECT COUNT(*) INTO prod_count FROM productos;
    SELECT COUNT(*) INTO user_count FROM usuarios;
    
    RAISE NOTICE '=====================================';
    RAISE NOTICE 'RESUMEN DE LIMPIEZA:';
    RAISE NOTICE '=====================================';
    RAISE NOTICE 'Ingredientes: % registros (debe ser 0)', ing_count;
    RAISE NOTICE 'Fórmulas: % registros (debe ser 0)', form_count;
    RAISE NOTICE 'Productos: % registros (debe ser 0)', prod_count;
    RAISE NOTICE 'Usuarios: % registros (admin debe estar)', user_count;
    RAISE NOTICE '=====================================';
END $$;

-- Mostrar usuarios activos
SELECT 'Usuarios activos:' as mensaje;
SELECT id, nombre, email, rol FROM usuarios WHERE activo = true;
SQL

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Base de datos limpiada exitosamente!${NC}"
    echo -e "${GREEN}   Los datos están listos para cargar nueva información.${NC}"
else
    echo -e "${RED}❌ Error al limpiar la base de datos${NC}"
fi
