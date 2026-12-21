-- =============================================================================
-- SOCOTRA MARKET - Migration 012
-- Local Yemen / Socotra Payment Methods & Transfer Receipt Proof
-- Supports: Cash on Delivery, Al-Kuraimi, Al-Omqi, Al-Najm, Bank Transfer
-- Idempotent & safe to re-run
-- =============================================================================

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery',
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_receipt_url TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'orders_payment_method_check'
      AND conrelid = 'public.orders'::regclass
  ) THEN
    ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
  END IF;

  ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_method_check
    CHECK (payment_method IN ('cash_on_delivery', 'kuraimi', 'omqi', 'najm', 'bank_transfer'));
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_payment_method
  ON public.orders (payment_method, created_at DESC);
