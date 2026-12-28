-- Etapas de la venta: apartado → abonado → entregado (o cancelado)
-- Requiere haber ejecutado antes supabase/add_reservas.sql.
-- Ejecuta este SQL completo en el SQL Editor de Supabase ANTES de publicar el código.

-- Datos del abono, del saldo y de la entrega
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS telefono TEXT;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS precio INTEGER;          -- precio acordado del conejito
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS monto_abono INTEGER;     -- lo que pagó para reservar
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS fecha_abono DATE;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS fecha_entrega DATE;      -- fecha acordada con el cliente
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS monto_saldo_pagado INTEGER;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS entregado_en TIMESTAMPTZ;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS cancelado_en TIMESTAMPTZ;
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS abono_destino TEXT;      -- al cancelar: devuelto, crédito, no se devuelve
ALTER TABLE reservas ADD COLUMN IF NOT EXISTS notas TEXT;

-- Estados:
--   activa     = apartado desde el catálogo, vence en 2 horas
--   abonada    = pagó el abono; espera la entrega en la fecha acordada (no vence sola)
--   entregada  = pagó el total y se llevó el conejito
--   cancelada  = no pagó o se arrepintió; el conejito vuelve a estar disponible
--   liberada / vencida / confirmada = estados anteriores que se mantienen por historial
ALTER TABLE reservas DROP CONSTRAINT IF EXISTS reservas_estado_check;
ALTER TABLE reservas ADD CONSTRAINT reservas_estado_check
  CHECK (estado IN ('activa', 'abonada', 'entregada', 'cancelada', 'liberada', 'vencida', 'confirmada'));

-- Una reserva hecha a mano desde el admin (venta por WhatsApp o en persona) no tiene vencimiento
ALTER TABLE reservas ALTER COLUMN expira DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reservas_entrega ON reservas(estado, fecha_entrega);
