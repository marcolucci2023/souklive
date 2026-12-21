-- ============================================================================
-- SOUKLIVE.ma — Script additif 07 : Anti-abus clics, auto-masquage des liens
-- cassés (>= 3 signalements distincts) et file prioritaire Admin
-- À exécuter dans Supabase SQL Editor après les scripts 01 à 06
-- (Ne modifie pas les tables orders / order_items prévues pour la V2)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. INDEX LÉGERS (coût quasi nul sur l'offre gratuite Supabase)
-- ----------------------------------------------------------------------------
-- Index partiel pour compter rapidement les signalements "lien cassé" actifs par live
CREATE INDEX IF NOT EXISTS idx_reports_live_broken_pending
  ON public.reports (target_id, created_at DESC)
  WHERE target_type = 'live' AND reason = 'broken_link' AND status = 'pending';

-- Index pour accélérer la vérification anti-doublon légère sur click_events
CREATE INDEX IF NOT EXISTS idx_click_events_dedupe_lookup
  ON public.click_events (user_id, live_id, event_type, created_at DESC)
  WHERE user_id IS NOT NULL AND live_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 2. VÉRIFICATION ANTI-ABUS LÉGÈRE DANS track_click (60s par utilisateur connecté)
-- ----------------------------------------------------------------------------
-- Complète le garde-fou sessionStorage côté client pour les utilisateurs authentifiés.
-- Pour les visiteurs anonymes, le garde-fou sessionStorage 60s s'applique côté navigateur.
CREATE OR REPLACE FUNCTION public.track_click(
  p_seller_id uuid,
  p_live_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL,
  p_event_type text DEFAULT 'whatsapp_click'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_event_type NOT IN ('live_link_click', 'whatsapp_click', 'share_click') THEN
    RAISE EXCEPTION 'Type de clic invalide.';
  END IF;

  -- Vérifier que la boutique est bien vérifiée et non suspendue
  IF NOT EXISTS (
    SELECT 1 FROM public.sellers
    WHERE id = p_seller_id AND verified = true AND is_suspended = false
  ) THEN
    RETURN;
  END IF;

  IF p_live_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.lives
    WHERE id = p_live_id AND seller_id = p_seller_id AND is_hidden = false
  ) THEN
    RETURN;
  END IF;

  -- Anti-abus serveur : ignorer un doublon identique dans les 60 dernières secondes
  IF auth.uid() IS NOT NULL AND p_live_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.click_events
    WHERE user_id = auth.uid()
      AND live_id = p_live_id
      AND event_type = p_event_type
      AND created_at > now() - interval '60 seconds'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.click_events (user_id, seller_id, live_id, product_id, event_type)
  VALUES (auth.uid(), p_seller_id, p_live_id, p_product_id, p_event_type);
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_click(uuid, uuid, uuid, text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. AUTO-MODÉRATION : >= 3 signalements distincts "broken_link" -> live en draft
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_broken_link_report_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_distinct_reporters integer;
BEGIN
  IF NEW.target_type <> 'live' OR NEW.reason <> 'broken_link' OR NEW.status <> 'pending' THEN
    RETURN NEW;
  END IF;

  -- Compter les utilisateurs distincts ayant signalé ce live comme lien cassé (en attente)
  SELECT COUNT(DISTINCT reporter_id)
  INTO v_distinct_reporters
  FROM public.reports
  WHERE target_type = 'live'
    AND target_id = NEW.target_id
    AND reason = 'broken_link'
    AND status = 'pending';

  -- À partir de 3 signalements distincts : repasser automatiquement le live en brouillon
  -- pour le retirer immédiatement des flux publics jusqu'à vérification du vendeur/admin.
  IF v_distinct_reporters >= 3 THEN
    UPDATE public.lives
    SET status = 'draft'
    WHERE id = NEW.target_id
      AND status IN ('scheduled', 'live');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_broken_link_auto_draft ON public.reports;
CREATE TRIGGER trg_reports_broken_link_auto_draft
  AFTER INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_broken_link_report_threshold();

-- ----------------------------------------------------------------------------
-- 4. RPC ADMIN : remonter en priorité les lives ayant des signalements "broken_link"
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_priority_broken_link_lives()
RETURNS TABLE (
  live_id uuid,
  live_title text,
  live_status text,
  seller_id uuid,
  shop_name text,
  broken_reports_count bigint,
  distinct_reporters_count bigint,
  latest_reported_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Accès réservé aux administrateurs.';
  END IF;

  RETURN QUERY
  SELECT
    l.id AS live_id,
    l.title AS live_title,
    l.status AS live_status,
    s.id AS seller_id,
    s.shop_name AS shop_name,
    COUNT(r.id) AS broken_reports_count,
    COUNT(DISTINCT r.reporter_id) AS distinct_reporters_count,
    MAX(r.created_at) AS latest_reported_at
  FROM public.reports r
  JOIN public.lives l ON l.id = r.target_id
  JOIN public.sellers s ON s.id = l.seller_id
  WHERE r.target_type = 'live'
    AND r.reason = 'broken_link'
    AND r.status = 'pending'
  GROUP BY l.id, l.title, l.status, s.id, s.shop_name
  ORDER BY COUNT(DISTINCT r.reporter_id) DESC, MAX(r.created_at) DESC
  LIMIT 50;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_priority_broken_link_lives() TO authenticated;
