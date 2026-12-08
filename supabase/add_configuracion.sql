-- Tabla de configuración general del sitio (clave / valor)
-- Ejecuta este SQL en el SQL Editor de Supabase

CREATE TABLE IF NOT EXISTS configuracion (
  clave TEXT PRIMARY KEY,
  valor TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE configuracion ENABLE ROW LEVEL SECURITY;

-- Lectura pública (el catálogo necesita leer la fecha de la próxima camada)
DROP POLICY IF EXISTS "Cualquiera puede leer configuracion" ON configuracion;
CREATE POLICY "Cualquiera puede leer configuracion"
ON configuracion FOR SELECT
USING (true);

-- Las escrituras se hacen desde /api/configuracion con la service role key.

-- Valor inicial: fecha de la próxima camada (formato YYYY-MM-DD)
INSERT INTO configuracion (clave, valor)
VALUES ('fecha_proxima_camada', '2026-12-15')
ON CONFLICT (clave) DO NOTHING;
