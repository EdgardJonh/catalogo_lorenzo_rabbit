-- Reservas en línea + catálogo en tiempo real
-- Ejecuta este SQL completo en el SQL Editor de Supabase ANTES de publicar el código.

-- 1) Hasta cuándo dura el apartado de un conejito "Reservado".
--    NULL con disponibilidad 'Reservado' = reserva manual hecha desde el admin (no vence).
ALTER TABLE conejos ADD COLUMN IF NOT EXISTS reservado_hasta TIMESTAMPTZ;

-- 2) Registro de reservas. Guarda el nombre del cliente, así que NO es de lectura pública:
--    solo la lee el admin con sesión iniciada; las escrituras van por la service role.
CREATE TABLE IF NOT EXISTS reservas (
  id BIGSERIAL PRIMARY KEY,
  conejo_id TEXT NOT NULL REFERENCES conejos(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  nombre TEXT NOT NULL,
  ip_hash TEXT,
  expira TIMESTAMPTZ NOT NULL,
  estado TEXT NOT NULL DEFAULT 'activa'
    CHECK (estado IN ('activa', 'confirmada', 'liberada', 'vencida')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reservas_conejo ON reservas(conejo_id, estado);
CREATE INDEX IF NOT EXISTS idx_reservas_ip ON reservas(ip_hash, estado, expira);

ALTER TABLE reservas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins leen reservas" ON reservas;
CREATE POLICY "Admins leen reservas"
ON reservas FOR SELECT
TO authenticated
USING (true);

-- 3) Reservar de forma atómica. El UPDATE con condición bloquea la fila: si dos
--    personas reservan al mismo tiempo, la segunda espera a la primera, vuelve a
--    evaluar la condición y ya no la cumple. Solo una gana.
CREATE OR REPLACE FUNCTION reservar_conejo(
  p_conejo TEXT,
  p_nombre TEXT,
  p_ip_hash TEXT,
  p_minutos INT,
  p_max_por_ip INT
)
RETURNS TABLE (r_codigo TEXT, r_expira TIMESTAMPTZ)
LANGUAGE plpgsql
AS $$
DECLARE
  v_expira TIMESTAMPTZ := NOW() + make_interval(mins => p_minutos);
  v_codigo TEXT := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
BEGIN
  -- Límite de apartados vigentes por conexión, para que nadie bloquee todo el catálogo
  IF p_ip_hash IS NOT NULL AND (
    SELECT COUNT(*) FROM reservas r
    WHERE r.ip_hash = p_ip_hash AND r.estado = 'activa' AND r.expira > NOW()
  ) >= p_max_por_ip THEN
    RAISE EXCEPTION 'LIMITE_RESERVAS';
  END IF;

  UPDATE conejos c
     SET disponibilidad = 'Reservado', reservado_hasta = v_expira
   WHERE c.id = p_conejo
     AND c.visible IS NOT FALSE
     AND (
       c.disponibilidad = 'Disponible'
       OR (c.disponibilidad = 'Reservado' AND c.reservado_hasta IS NOT NULL AND c.reservado_hasta < NOW())
     );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NO_DISPONIBLE';
  END IF;

  -- Un apartado anterior que ya venció queda registrado como vencido
  UPDATE reservas r SET estado = 'vencida' WHERE r.conejo_id = p_conejo AND r.estado = 'activa';

  INSERT INTO reservas (conejo_id, codigo, nombre, ip_hash, expira)
  VALUES (p_conejo, v_codigo, p_nombre, p_ip_hash, v_expira);

  RETURN QUERY SELECT v_codigo, v_expira;
END;
$$;

-- Solo el servidor (service role) puede llamarla
REVOKE ALL ON FUNCTION reservar_conejo(TEXT, TEXT, TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION reservar_conejo(TEXT, TEXT, TEXT, INT, INT) TO service_role;

-- 4) Tiempo real: el catálogo escucha los cambios de la tabla conejos
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE conejos;
EXCEPTION WHEN duplicate_object THEN
  NULL; -- ya estaba agregada
END $$;
