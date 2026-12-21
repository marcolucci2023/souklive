-- ============================================================================
-- SOUKLIVE.ma — ÉTAPE 3 : Rôles, blocage global, avis 30j + réponse vendeur,
-- comptage clics WhatsApp côté serveur et modération Admin
-- À exécuter dans Supabase SQL Editor après les scripts 01 à 05
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. BLOCAGE GLOBAL UTILISATEUR (un utilisateur bloqué perd tout accès en écriture)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS blocked_at timestamptz,
  ADD COLUMN IF NOT EXISTS blocked_reason text CHECK (char_length(blocked_reason) <= 300);

CREATE INDEX IF NOT EXISTS idx_profiles_is_blocked ON public.profiles(is_blocked) WHERE is_blocked = true;

CREATE OR REPLACE FUNCTION public.is_not_blocked()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT NOT is_blocked FROM public.profiles WHERE id = auth.uid()),
    false
  );
$$;

-- Mettre à jour protect_profile_columns pour bloquer toute modification de is_blocked par un non-admin
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_blocked IS DISTINCT FROM OLD.is_blocked
       OR NEW.blocked_at IS DISTINCT FROM OLD.blocked_at
       OR NEW.blocked_reason IS DISTINCT FROM OLD.blocked_reason THEN
      RAISE EXCEPTION 'Action interdite : seul un administrateur peut modifier le rôle ou le blocage.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Mettre à jour les politiques d'écriture pour exiger public.is_not_blocked()
DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  USING ((auth.uid() = id AND public.is_not_blocked()) OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = id AND public.is_not_blocked() AND role = public.current_user_role() AND is_blocked = false)
  );

DROP POLICY IF EXISTS "sellers_insert_own_unverified" ON public.sellers;
CREATE POLICY "sellers_insert_own_unverified"
  ON public.sellers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND public.is_not_blocked()
    AND verified = false
    AND verified_at IS NULL
    AND verified_by IS NULL
    AND is_suspended = false
  );

DROP POLICY IF EXISTS "sellers_update_owner_or_admin" ON public.sellers;
CREATE POLICY "sellers_update_owner_or_admin"
  ON public.sellers FOR UPDATE
  USING ((user_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin())
  WITH CHECK ((user_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "sellers_delete_owner_or_admin" ON public.sellers;
CREATE POLICY "sellers_delete_owner_or_admin"
  ON public.sellers FOR DELETE
  USING ((user_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "lives_insert_own_seller" ON public.lives;
CREATE POLICY "lives_insert_own_seller"
  ON public.lives FOR INSERT
  WITH CHECK (
    seller_id = public.current_seller_id()
    AND public.is_not_blocked()
    AND is_hidden = false
    AND stream_provider = 'external'
  );

DROP POLICY IF EXISTS "lives_update_own_seller_or_admin" ON public.lives;
CREATE POLICY "lives_update_own_seller_or_admin"
  ON public.lives FOR UPDATE
  USING ((seller_id = public.current_seller_id() AND public.is_not_blocked()) OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (seller_id = public.current_seller_id() AND public.is_not_blocked() AND stream_provider = 'external')
  );

DROP POLICY IF EXISTS "lives_delete_own_seller_or_admin" ON public.lives;
CREATE POLICY "lives_delete_own_seller_or_admin"
  ON public.lives FOR DELETE
  USING ((seller_id = public.current_seller_id() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "products_insert_own_seller" ON public.products;
CREATE POLICY "products_insert_own_seller"
  ON public.products FOR INSERT
  WITH CHECK (
    seller_id = public.current_seller_id()
    AND public.is_not_blocked()
    AND EXISTS (
      SELECT 1 FROM public.lives l
      WHERE l.id = products.live_id AND l.seller_id = public.current_seller_id()
    )
  );

DROP POLICY IF EXISTS "products_update_own_seller_or_admin" ON public.products;
CREATE POLICY "products_update_own_seller_or_admin"
  ON public.products FOR UPDATE
  USING ((seller_id = public.current_seller_id() AND public.is_not_blocked()) OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      seller_id = public.current_seller_id()
      AND public.is_not_blocked()
      AND EXISTS (
        SELECT 1 FROM public.lives l
        WHERE l.id = products.live_id AND l.seller_id = public.current_seller_id()
      )
    )
  );

DROP POLICY IF EXISTS "products_delete_own_seller_or_admin" ON public.products;
CREATE POLICY "products_delete_own_seller_or_admin"
  ON public.products FOR DELETE
  USING ((seller_id = public.current_seller_id() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "follows_insert_own" ON public.follows;
CREATE POLICY "follows_insert_own"
  ON public.follows FOR INSERT
  WITH CHECK (buyer_id = auth.uid() AND public.is_not_blocked());

DROP POLICY IF EXISTS "follows_delete_own_or_admin" ON public.follows;
CREATE POLICY "follows_delete_own_or_admin"
  ON public.follows FOR DELETE
  USING ((buyer_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "interests_insert_own" ON public.interests;
CREATE POLICY "interests_insert_own"
  ON public.interests FOR INSERT
  WITH CHECK (buyer_id = auth.uid() AND public.is_not_blocked());

DROP POLICY IF EXISTS "interests_delete_own_or_admin" ON public.interests;
CREATE POLICY "interests_delete_own_or_admin"
  ON public.interests FOR DELETE
  USING ((buyer_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "reminders_insert_own" ON public.reminders;
CREATE POLICY "reminders_insert_own"
  ON public.reminders FOR INSERT
  WITH CHECK (buyer_id = auth.uid() AND public.is_not_blocked() AND sent_at IS NULL);

DROP POLICY IF EXISTS "reminders_update_own" ON public.reminders;
CREATE POLICY "reminders_update_own"
  ON public.reminders FOR UPDATE
  USING ((buyer_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (buyer_id = auth.uid() AND public.is_not_blocked() AND sent_at IS NULL)
  );

DROP POLICY IF EXISTS "reminders_delete_own_or_admin" ON public.reminders;
CREATE POLICY "reminders_delete_own_or_admin"
  ON public.reminders FOR DELETE
  USING ((buyer_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

DROP POLICY IF EXISTS "reports_insert_authenticated" ON public.reports;
CREATE POLICY "reports_insert_authenticated"
  ON public.reports FOR INSERT
  WITH CHECK (
    reporter_id = auth.uid()
    AND public.is_not_blocked()
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

-- Storage : bloquer aussi les uploads/modifications pour un utilisateur bloqué
DROP POLICY IF EXISTS "souklive_media_auth_upload_own_folder" ON storage.objects;
CREATE POLICY "souklive_media_auth_upload_own_folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_not_blocked()
  );

DROP POLICY IF EXISTS "souklive_media_auth_update_own_folder" ON storage.objects;
CREATE POLICY "souklive_media_auth_update_own_folder"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_not_blocked()
  )
  WITH CHECK (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_not_blocked()
  );

DROP POLICY IF EXISTS "souklive_media_auth_delete_own_or_admin" ON storage.objects;
CREATE POLICY "souklive_media_auth_delete_own_or_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'souklive-media'
    AND (
      ((storage.foldername(name))[1] = auth.uid()::text AND public.is_not_blocked())
      OR public.is_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- 2. AVIS : 1 par vendeur et par 30 jours, case "J'ai commandé" obligatoire, réponse vendeur
-- ----------------------------------------------------------------------------
ALTER TABLE public.reviews
  DROP CONSTRAINT IF EXISTS reviews_buyer_id_seller_id_key;

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS ordered_confirmed boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS seller_reply text CHECK (char_length(seller_reply) <= 500),
  ADD COLUMN IF NOT EXISTS seller_replied_at timestamptz;

ALTER TABLE public.reviews
  DROP CONSTRAINT IF EXISTS chk_reviews_ordered_confirmed;

ALTER TABLE public.reviews
  ADD CONSTRAINT chk_reviews_ordered_confirmed CHECK (ordered_confirmed = true);

-- Bloquer plus d'un avis par (acheteur, vendeur) dans une fenêtre de 30 jours
CREATE OR REPLACE FUNCTION public.enforce_review_30d_cooldown()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.reviews
    WHERE buyer_id = NEW.buyer_id
      AND seller_id = NEW.seller_id
      AND created_at > now() - interval '30 days'
  ) THEN
    RAISE EXCEPTION 'Un seul avis par boutique est autorisé tous les 30 jours.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reviews_30d_cooldown ON public.reviews;
CREATE TRIGGER trg_reviews_30d_cooldown
  BEFORE INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.enforce_review_30d_cooldown();

-- Protéger les colonnes d'un avis selon le rôle (acheteur vs vendeur vs admin)
CREATE OR REPLACE FUNCTION public.protect_review_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- L'acheteur auteur peut modifier sa note et son commentaire uniquement
  IF auth.uid() = OLD.buyer_id THEN
    IF NEW.is_hidden IS DISTINCT FROM OLD.is_hidden
       OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.ordered_confirmed IS DISTINCT FROM OLD.ordered_confirmed
       OR NEW.seller_reply IS DISTINCT FROM OLD.seller_reply
       OR NEW.seller_replied_at IS DISTINCT FROM OLD.seller_replied_at THEN
      RAISE EXCEPTION 'Action interdite sur ces champs de l''avis.';
    END IF;
    RETURN NEW;
  END IF;

  -- Le vendeur de la boutique peut modifier UNIQUEMENT sa réponse
  IF OLD.seller_id = public.current_seller_id() THEN
    IF NEW.rating IS DISTINCT FROM OLD.rating
       OR NEW.comment IS DISTINCT FROM OLD.comment
       OR NEW.is_hidden IS DISTINCT FROM OLD.is_hidden
       OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.live_id IS DISTINCT FROM OLD.live_id
       OR NEW.ordered_confirmed IS DISTINCT FROM OLD.ordered_confirmed THEN
      RAISE EXCEPTION 'Le vendeur ne peut modifier que sa réponse à l''avis.';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Action non autorisée sur cet avis.';
END;
$$;

DROP POLICY IF EXISTS "reviews_insert_buyer_not_self" ON public.reviews;
CREATE POLICY "reviews_insert_buyer_not_self"
  ON public.reviews FOR INSERT
  WITH CHECK (
    buyer_id = auth.uid()
    AND public.is_not_blocked()
    AND ordered_confirmed = true
    AND is_hidden = false
    AND seller_reply IS NULL
    AND seller_replied_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.sellers s
      WHERE s.id = reviews.seller_id AND s.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "reviews_update_own_or_admin" ON public.reviews;
CREATE POLICY "reviews_update_own_seller_or_admin"
  ON public.reviews FOR UPDATE
  USING (
    (buyer_id = auth.uid() AND public.is_not_blocked())
    OR (seller_id = public.current_seller_id() AND public.is_not_blocked())
    OR public.is_admin()
  )
  WITH CHECK (
    (buyer_id = auth.uid() AND public.is_not_blocked())
    OR (seller_id = public.current_seller_id() AND public.is_not_blocked())
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "reviews_delete_own_or_admin" ON public.reviews;
CREATE POLICY "reviews_delete_own_or_admin"
  ON public.reviews FOR DELETE
  USING ((buyer_id = auth.uid() AND public.is_not_blocked()) OR public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. COMPTAGE DES CLICS WHATSAPP & LIVE CÔTÉ SERVEUR (visiteurs + connectés)
-- ----------------------------------------------------------------------------
ALTER TABLE public.lives
  ADD COLUMN IF NOT EXISTS whatsapp_clicks_count integer NOT NULL DEFAULT 0 CHECK (whatsapp_clicks_count >= 0);

ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS whatsapp_clicks_count integer NOT NULL DEFAULT 0 CHECK (whatsapp_clicks_count >= 0);

CREATE OR REPLACE FUNCTION public.update_live_clicks_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.event_type = 'live_link_click' AND NEW.live_id IS NOT NULL THEN
    UPDATE public.lives
    SET clicks_count = clicks_count + 1
    WHERE id = NEW.live_id;
  ELSIF NEW.event_type = 'whatsapp_click' THEN
    IF NEW.live_id IS NOT NULL THEN
      UPDATE public.lives
      SET whatsapp_clicks_count = whatsapp_clicks_count + 1
      WHERE id = NEW.live_id;
    END IF;
    UPDATE public.sellers
    SET whatsapp_clicks_count = whatsapp_clicks_count + 1
    WHERE id = NEW.seller_id;
  END IF;
  RETURN NULL;
END;
$$;

-- Fonction RPC serveur sécurisée pour enregistrer un clic visiteur ou acheteur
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

  INSERT INTO public.click_events (user_id, seller_id, live_id, product_id, event_type)
  VALUES (auth.uid(), p_seller_id, p_live_id, p_product_id, p_event_type);
END;
$$;

GRANT EXECUTE ON FUNCTION public.track_click(uuid, uuid, uuid, text) TO anon, authenticated;
