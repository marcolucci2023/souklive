-- ============================================================================
-- SOUKLIVE.ma — ÉTAPE 1 : Row Level Security (RLS) et garde-fous de colonnes
-- À exécuter APRÈS 01_schema.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. FONCTIONS HELPER SECURITY DEFINER (évitent toute récursion RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_seller_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.sellers
  WHERE user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- 2. GARDE-FOUS DE COLONNES SENSIBLES (empêche l'élévation de privilèges via API)
-- ----------------------------------------------------------------------------

-- Empêcher un non-admin de modifier son propre rôle ou d'usurper 'admin'
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Action interdite : seul un administrateur peut modifier le rôle.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();

-- Empêcher un vendeur de s'auto-vérifier, se dé-suspendre ou falsifier ses compteurs
CREATE OR REPLACE FUNCTION public.protect_seller_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.verified IS DISTINCT FROM OLD.verified
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.followers_count IS DISTINCT FROM OLD.followers_count
       OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg
       OR NEW.reviews_count IS DISTINCT FROM OLD.reviews_count THEN
      RAISE EXCEPTION 'Action interdite : champs réservés à l''administrateur ou au système.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_seller_columns
  BEFORE UPDATE ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION public.protect_seller_columns();

-- Empêcher un vendeur de démasquer un live modéré ou de falsifier les compteurs
CREATE OR REPLACE FUNCTION public.protect_live_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.is_hidden IS DISTINCT FROM OLD.is_hidden
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id
       OR NEW.interests_count IS DISTINCT FROM OLD.interests_count
       OR NEW.clicks_count IS DISTINCT FROM OLD.clicks_count THEN
      RAISE EXCEPTION 'Action interdite : champs réservés à la modération ou au système.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_live_columns
  BEFORE UPDATE ON public.lives
  FOR EACH ROW EXECUTE FUNCTION public.protect_live_columns();

-- Empêcher un acheteur de démasquer un avis modéré par l'admin
CREATE OR REPLACE FUNCTION public.protect_review_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.is_hidden IS DISTINCT FROM OLD.is_hidden
       OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.seller_id IS DISTINCT FROM OLD.seller_id THEN
      RAISE EXCEPTION 'Action interdite : seul un administrateur peut modérer un avis.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_review_columns
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.protect_review_columns();

-- Empêcher l'altération du contenu d'une notification par l'utilisateur (seul is_read est modifiable)
CREATE OR REPLACE FUNCTION public.protect_notification_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR current_user = 'postgres' THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_admin() THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.body IS DISTINCT FROM OLD.body
       OR NEW.link_url IS DISTINCT FROM OLD.link_url THEN
      RAISE EXCEPTION 'Action interdite : seul le statut de lecture peut être modifié.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_notification_columns
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.protect_notification_columns();

-- ----------------------------------------------------------------------------
-- 3. ACTIVATION DE RLS SUR TOUTES LES TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.click_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. POLITIQUES RLS PAR TABLE
-- ----------------------------------------------------------------------------

-- === PROFILES ===
-- Les numéros WhatsApp des acheteurs ne sont JAMAIS lisibles par les autres
CREATE POLICY "profiles_select_own_or_admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND role = 'buyer');

CREATE POLICY "profiles_update_own_or_admin"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = id AND role = public.current_user_role())
  );

CREATE POLICY "profiles_delete_admin_only"
  ON public.profiles FOR DELETE
  USING (public.is_admin());

-- === SELLERS ===
CREATE POLICY "sellers_select_public_verified_or_owner_or_admin"
  ON public.sellers FOR SELECT
  USING (
    (verified = true AND is_suspended = false)
    OR user_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "sellers_insert_own_unverified"
  ON public.sellers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND verified = false
    AND verified_at IS NULL
    AND verified_by IS NULL
    AND is_suspended = false
  );

CREATE POLICY "sellers_update_owner_or_admin"
  ON public.sellers FOR UPDATE
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "sellers_delete_owner_or_admin"
  ON public.sellers FOR DELETE
  USING (user_id = auth.uid() OR public.is_admin());

-- === LIVES ===
CREATE POLICY "lives_select_public_or_owner_or_admin"
  ON public.lives FOR SELECT
  USING (
    (
      status IN ('scheduled', 'live', 'ended')
      AND is_hidden = false
      AND EXISTS (
        SELECT 1 FROM public.sellers s
        WHERE s.id = lives.seller_id AND s.verified = true AND s.is_suspended = false
      )
    )
    OR seller_id = public.current_seller_id()
    OR public.is_admin()
  );

CREATE POLICY "lives_insert_own_seller"
  ON public.lives FOR INSERT
  WITH CHECK (
    seller_id = public.current_seller_id()
    AND is_hidden = false
    AND stream_provider = 'external'
  );

CREATE POLICY "lives_update_own_seller_or_admin"
  ON public.lives FOR UPDATE
  USING (seller_id = public.current_seller_id() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (seller_id = public.current_seller_id() AND stream_provider = 'external')
  );

CREATE POLICY "lives_delete_own_seller_or_admin"
  ON public.lives FOR DELETE
  USING (seller_id = public.current_seller_id() OR public.is_admin());

-- === PRODUCTS ===
CREATE POLICY "products_select_public_or_owner_or_admin"
  ON public.products FOR SELECT
  USING (
    (
      status <> 'hidden'
      AND EXISTS (
        SELECT 1
        FROM public.lives l
        JOIN public.sellers s ON s.id = l.seller_id
        WHERE l.id = products.live_id
          AND l.status IN ('scheduled', 'live', 'ended')
          AND l.is_hidden = false
          AND s.verified = true
          AND s.is_suspended = false
      )
    )
    OR seller_id = public.current_seller_id()
    OR public.is_admin()
  );

CREATE POLICY "products_insert_own_seller"
  ON public.products FOR INSERT
  WITH CHECK (
    seller_id = public.current_seller_id()
    AND EXISTS (
      SELECT 1 FROM public.lives l
      WHERE l.id = products.live_id AND l.seller_id = public.current_seller_id()
    )
  );

CREATE POLICY "products_update_own_seller_or_admin"
  ON public.products FOR UPDATE
  USING (seller_id = public.current_seller_id() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      seller_id = public.current_seller_id()
      AND EXISTS (
        SELECT 1 FROM public.lives l
        WHERE l.id = products.live_id AND l.seller_id = public.current_seller_id()
      )
    )
  );

CREATE POLICY "products_delete_own_seller_or_admin"
  ON public.products FOR DELETE
  USING (seller_id = public.current_seller_id() OR public.is_admin());

-- === FOLLOWS ===
CREATE POLICY "follows_select_own_or_admin"
  ON public.follows FOR SELECT
  USING (buyer_id = auth.uid() OR public.is_admin());

CREATE POLICY "follows_insert_own"
  ON public.follows FOR INSERT
  WITH CHECK (buyer_id = auth.uid());

CREATE POLICY "follows_delete_own_or_admin"
  ON public.follows FOR DELETE
  USING (buyer_id = auth.uid() OR public.is_admin());

-- === INTERESTS ===
CREATE POLICY "interests_select_own_or_admin"
  ON public.interests FOR SELECT
  USING (buyer_id = auth.uid() OR public.is_admin());

CREATE POLICY "interests_insert_own"
  ON public.interests FOR INSERT
  WITH CHECK (buyer_id = auth.uid());

CREATE POLICY "interests_delete_own_or_admin"
  ON public.interests FOR DELETE
  USING (buyer_id = auth.uid() OR public.is_admin());

-- === REMINDERS ===
CREATE POLICY "reminders_select_own_or_admin"
  ON public.reminders FOR SELECT
  USING (buyer_id = auth.uid() OR public.is_admin());

CREATE POLICY "reminders_insert_own"
  ON public.reminders FOR INSERT
  WITH CHECK (buyer_id = auth.uid() AND sent_at IS NULL);

CREATE POLICY "reminders_update_own"
  ON public.reminders FOR UPDATE
  USING (buyer_id = auth.uid() OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (buyer_id = auth.uid() AND sent_at IS NULL)
  );

CREATE POLICY "reminders_delete_own_or_admin"
  ON public.reminders FOR DELETE
  USING (buyer_id = auth.uid() OR public.is_admin());

-- === REVIEWS ===
CREATE POLICY "reviews_select_visible_or_own_or_admin"
  ON public.reviews FOR SELECT
  USING (is_hidden = false OR buyer_id = auth.uid() OR public.is_admin());

CREATE POLICY "reviews_insert_buyer_not_self"
  ON public.reviews FOR INSERT
  WITH CHECK (
    buyer_id = auth.uid()
    AND is_hidden = false
    AND NOT EXISTS (
      SELECT 1 FROM public.sellers s
      WHERE s.id = reviews.seller_id AND s.user_id = auth.uid()
    )
  );

CREATE POLICY "reviews_update_own_or_admin"
  ON public.reviews FOR UPDATE
  USING (buyer_id = auth.uid() OR public.is_admin())
  WITH CHECK (buyer_id = auth.uid() OR public.is_admin());

CREATE POLICY "reviews_delete_own_or_admin"
  ON public.reviews FOR DELETE
  USING (buyer_id = auth.uid() OR public.is_admin());

-- === REPORTS ===
CREATE POLICY "reports_select_own_or_admin"
  ON public.reports FOR SELECT
  USING (reporter_id = auth.uid() OR public.is_admin());

CREATE POLICY "reports_insert_authenticated"
  ON public.reports FOR INSERT
  WITH CHECK (
    reporter_id = auth.uid()
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

CREATE POLICY "reports_update_admin_only"
  ON public.reports FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "reports_delete_admin_only"
  ON public.reports FOR DELETE
  USING (public.is_admin());

-- === CLICK_EVENTS ===
CREATE POLICY "click_events_select_own_seller_or_admin"
  ON public.click_events FOR SELECT
  USING (seller_id = public.current_seller_id() OR public.is_admin());

CREATE POLICY "click_events_insert_anon_or_self"
  ON public.click_events FOR INSERT
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "click_events_delete_admin_only"
  ON public.click_events FOR DELETE
  USING (public.is_admin());

-- === NOTIFICATIONS ===
CREATE POLICY "notifications_select_own_or_admin"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_insert_admin_only"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "notifications_update_own_or_admin"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_delete_own_or_admin"
  ON public.notifications FOR DELETE
  USING (user_id = auth.uid() OR public.is_admin());

-- === ORDERS (table préparée pour plus tard) ===
CREATE POLICY "orders_select_buyer_seller_or_admin"
  ON public.orders FOR SELECT
  USING (
    buyer_id = auth.uid()
    OR seller_id = public.current_seller_id()
    OR public.is_admin()
  );

CREATE POLICY "orders_insert_buyer_only"
  ON public.orders FOR INSERT
  WITH CHECK (
    buyer_id = auth.uid()
    AND status = 'pending'
    AND payment_method IN ('cod', 'whatsapp_agreed')
  );

CREATE POLICY "orders_update_seller_or_admin"
  ON public.orders FOR UPDATE
  USING (seller_id = public.current_seller_id() OR public.is_admin())
  WITH CHECK (seller_id = public.current_seller_id() OR public.is_admin());

CREATE POLICY "orders_delete_admin_only"
  ON public.orders FOR DELETE
  USING (public.is_admin());

-- === ORDER_ITEMS (table préparée pour plus tard) ===
CREATE POLICY "order_items_select_related_or_admin"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.buyer_id = auth.uid() OR o.seller_id = public.current_seller_id() OR public.is_admin())
    )
  );

CREATE POLICY "order_items_insert_buyer_pending_order"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.buyer_id = auth.uid()
        AND o.status = 'pending'
    )
  );

CREATE POLICY "order_items_update_admin_only"
  ON public.order_items FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "order_items_delete_admin_only"
  ON public.order_items FOR DELETE
  USING (public.is_admin());
