
from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
print(f"📡 Conectando a: {DATABASE_URL}")

try:
    engine = create_engine(DATABASE_URL)
    with engine.connect() as conn:
        result = conn.execute(text("SELECT version()"))
        version = result.fetchone()
        print(f"✅ Conexión exitosa!")
        print(f"📦 PostgreSQL: {version[0][:50]}...")
        
        # Verificar tablas
        result = conn.execute(text("""
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        """))
        tablas = result.fetchall()
        print(f"\n📋 Tablas encontradas:")
        for tabla in tablas:
            print(f"   - {tabla[0]}")
            
except Exception as e:
    print(f"❌ Error: {e}")


