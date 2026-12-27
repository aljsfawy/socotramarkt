-- ============================================================================
-- SOCOTRA MARKET – 3D STORE SHELF SLOTS & CLOTHING DISPLAY STYLES (021)
-- Allows every shop owner to choose the exact 3D shelf/rack/window where
-- each product is displayed inside their 3D WebGL store showroom.
-- ============================================================================

ALTER TABLE public.store_products
  ADD COLUMN IF NOT EXISTS shelf_slot TEXT DEFAULT 'right_lower'
    CHECK (
      shelf_slot IS NULL OR shelf_slot IN (
        'window_display',
        'center_island',
        'right_lower',
        'right_upper',
        'left_lower',
        'left_upper'
      )
    );

ALTER TABLE public.store_products
  ADD COLUMN IF NOT EXISTS display_style TEXT DEFAULT 'auto'
    CHECK (
      display_style IS NULL OR display_style IN (
        'auto',
        'clothing_hanger',
        'mannequin_stand',
        'glass_case',
        'shelf_box'
      )
    );
