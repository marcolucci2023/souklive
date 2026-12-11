-- ============================================================================
-- SOUKLIVE.ma — ÉTAPE 2 : Champs complémentaires sur lives + garde-fou vendeur non vérifié
-- À exécuter dans Supabase SQL Editor après les 4 scripts de l'Étape 1
-- ============================================================================

-- 1. Ajouter villes de livraison et numéro WhatsApp dédié aux commandes du live
ALTER TABLE public.lives
  ADD COLUMN IF NOT EXISTS delivery_cities text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS whatsapp_order_phone text;

ALTER TABLE public.lives
  DROP CONSTRAINT IF EXISTS chk_lives_whatsapp_order_phone;

ALTER TABLE public.lives
  ADD CONSTRAINT chk_lives_whatsapp_order_phone
  CHECK (whatsapp_order_phone IS NULL OR whatsapp_order_phone ~ '^\+212[67][0-9]{8}$');

ALTER TABLE public.lives
  DROP CONSTRAINT IF EXISTS chk_lives_delivery_cities_max;

ALTER TABLE public.lives
  ADD CONSTRAINT chk_lives_delivery_cities_max
  CHECK (cardinality(delivery_cities) <= 25);

-- 2. Garde-fou : un vendeur non vérifié ne peut créer/modifier des lives qu'en statut 'draft'
CREATE OR REPLACE FUNCTION public.enforce_verified_seller_for_public_live()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_verified boolean;
  v_suspended boolean;
BEGIN
  IF public.is_admin() OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  SELECT verified, is_suspended
  INTO v_verified, v_suspended
  FROM public.sellers
  WHERE id = NEW.seller_id;

  IF v_suspended IS TRUE THEN
    RAISE EXCEPTION 'Votre boutique est suspendue : création ou publication de live impossible.';
  END IF;

  IF (v_verified IS DISTINCT FROM TRUE) AND NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'Boutique en attente de vérification : vos lives doivent rester en brouillon.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lives_enforce_verified_seller ON public.lives;

CREATE TRIGGER trg_lives_enforce_verified_seller
  BEFORE INSERT OR UPDATE OF status, seller_id ON public.lives
  FOR EACH ROW EXECUTE FUNCTION public.enforce_verified_seller_for_public_live();
