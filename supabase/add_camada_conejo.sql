-- Enlaza cada conejo con la cruza (camada) de la que nació,
-- para mostrar su padre y su madre en el catálogo.
-- Ejecuta este SQL en el SQL Editor de Supabase ANTES de desplegar el código.

ALTER TABLE conejos
ADD COLUMN IF NOT EXISTS id_cruza TEXT REFERENCES cruzas(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_conejos_cruza ON conejos(id_cruza);
