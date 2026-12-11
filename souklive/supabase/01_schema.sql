-- ============================================================================
-- SOUKLIVE.ma — ÉTAPE 1 : Schéma SQL complet pour Supabase (PostgreSQL)
-- Optimisé pour l'offre gratuite Supabase (500 Mo DB, 1 Go Storage, 5 Go Egress)
-- ============================================================================

-- Extension pour UUID (déjà activée sur Supabase, par sécurité)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. FONCTION UTILITAIRE : mise à jour automatique de updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLE : profiles (liée 1:1 à auth.users)
-- Contient le rôle et les infos privées (dont le WhatsApp de l'acheteur)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'buyer' CHECK (role IN ('buyer', 'seller', 'admin')),
  full_name text CHECK (char_length(full_name) <= 100),
  avatar_url text CHECK (char_length(avatar_url) <= 500),
  city text CHECK (char_length(city) <= 60),
  whatsapp_phone text CHECK (whatsapp_phone IS NULL OR whatsapp_phone ~ '^\+?[0-9]{8,15}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_role ON public.profiles(role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Vue publique sans aucune donnée sensible (jamais de whatsapp_phone ni de role)
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  id,
  full_name,
  avatar_url,
  city,
  created_at
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. TABLE : sellers (boutiques vendeurs)
-- Note : whatsapp_number ici est le numéro professionnel PUBLIC de la boutique
-- ----------------------------------------------------------------------------
CREATE TABLE public.sellers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  shop_name text NOT NULL CHECK (char_length(trim(shop_name)) BETWEEN 2 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text CHECK (char_length(description) <= 600),
  city text NOT NULL CHECK (char_length(trim(city)) BETWEEN 2 AND 60),
  categories text[] NOT NULL DEFAULT '{}' CHECK (cardinality(categories) <= 10),
  whatsapp_number text NOT NULL CHECK (whatsapp_number ~ '^\+?[0-9]{8,15}$'),
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  logo_url text CHECK (char_length(logo_url) <= 500),
  cover_url text CHECK (char_length(cover_url) <= 500),
  verified boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_suspended boolean NOT NULL DEFAULT false,
  followers_count integer NOT NULL DEFAULT 0 CHECK (followers_count >= 0),
  rating_avg numeric(3,2) NOT NULL DEFAULT 0.00 CHECK (rating_avg BETWEEN 0 AND 5),
  reviews_count integer NOT NULL DEFAULT 0 CHECK (reviews_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sellers_verified_active ON public.sellers(verified, is_suspended, city);
CREATE INDEX idx_sellers_categories_gin ON public.sellers USING gin(categories);
CREATE INDEX idx_sellers_user_id ON public.sellers(user_id);

CREATE TRIGGER trg_sellers_updated_at
  BEFORE UPDATE ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Promouvoir automatiquement un buyer -> seller lors de la création de sa boutique
CREATE OR REPLACE FUNCTION public.promote_profile_to_seller()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET role = 'seller'
  WHERE id = NEW.user_id AND role = 'buyer';
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sellers_promote_profile
  AFTER INSERT ON public.sellers
  FOR EACH ROW EXECUTE FUNCTION public.promote_profile_to_seller();

-- ----------------------------------------------------------------------------
-- 4. TABLE : lives (programme des lives externes)
-- ----------------------------------------------------------------------------
CREATE TABLE public.lives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 120),
  description text CHECK (char_length(description) <= 1000),
  category text NOT NULL CHECK (char_length(trim(category)) BETWEEN 2 AND 60),
  city text CHECK (char_length(city) <= 60),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'live', 'ended')),
  platform text NOT NULL CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'youtube')),
  external_url text NOT NULL CHECK (external_url ~* '^https?://'),
  stream_provider text NOT NULL DEFAULT 'external' CHECK (stream_provider = 'external'),
  thumbnail_url text CHECK (char_length(thumbnail_url) <= 500),
  scheduled_at timestamptz NOT NULL,
  started_at timestamptz,
  ended_at timestamptz,
  interests_count integer NOT NULL DEFAULT 0 CHECK (interests_count >= 0),
  clicks_count integer NOT NULL DEFAULT 0 CHECK (clicks_count >= 0),
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_live_dates CHECK (ended_at IS NULL OR started_at IS NULL OR ended_at >= started_at)
);

CREATE INDEX idx_lives_feed ON public.lives(status, scheduled_at ASC) WHERE is_hidden = false;
CREATE INDEX idx_lives_seller_status ON public.lives(seller_id, status, scheduled_at DESC);
CREATE INDEX idx_lives_platform_category ON public.lives(platform, category) WHERE is_hidden = false;

CREATE TRIGGER trg_lives_updated_at
  BEFORE UPDATE ON public.lives
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. TABLE : products (articles présentés pendant un live)
-- ----------------------------------------------------------------------------
CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  live_id uuid NOT NULL REFERENCES public.lives(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  price_mad numeric(10,2) NOT NULL CHECK (price_mad >= 0),
  size text CHECK (char_length(size) <= 40),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold_out', 'hidden')),
  image_url text CHECK (char_length(image_url) <= 500),
  sort_order smallint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_products_live_id ON public.products(live_id, sort_order ASC);
CREATE INDEX idx_products_seller_id ON public.products(seller_id);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Garantir que product.seller_id correspond toujours au seller_id du live
CREATE OR REPLACE FUNCTION public.sync_product_seller_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_live_seller_id uuid;
BEGIN
  SELECT seller_id INTO v_live_seller_id
  FROM public.lives
  WHERE id = NEW.live_id;

  IF v_live_seller_id IS NULL THEN
    RAISE EXCEPTION 'Live introuvable (%)', NEW.live_id;
  END IF;

  IF NEW.seller_id IS DISTINCT FROM v_live_seller_id THEN
    RAISE EXCEPTION 'Incohérence: le produit doit appartenir au vendeur du live';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_check_seller
  BEFORE INSERT OR UPDATE OF live_id, seller_id ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.sync_product_seller_id();

-- ----------------------------------------------------------------------------
-- 6. TABLE : follows (abonnements aux boutiques)
-- ----------------------------------------------------------------------------
CREATE TABLE public.follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, seller_id)
);

CREATE INDEX idx_follows_buyer_id ON public.follows(buyer_id);
CREATE INDEX idx_follows_seller_id ON public.follows(seller_id);

-- Compteur dénormalisé followers_count (économise les COUNT(*) et le transfert)
CREATE OR REPLACE FUNCTION public.update_seller_followers_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.sellers SET followers_count = followers_count + 1 WHERE id = NEW.seller_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.sellers SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = OLD.seller_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_follows_count
  AFTER INSERT OR DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.update_seller_followers_count();

-- ----------------------------------------------------------------------------
-- 7. TABLE : interests (intérêt d'un acheteur pour un live)
-- ----------------------------------------------------------------------------
CREATE TABLE public.interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  live_id uuid NOT NULL REFERENCES public.lives(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, live_id)
);

CREATE INDEX idx_interests_buyer_id ON public.interests(buyer_id);
CREATE INDEX idx_interests_live_id ON public.interests(live_id);

CREATE OR REPLACE FUNCTION public.update_live_interests_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.lives SET interests_count = interests_count + 1 WHERE id = NEW.live_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.lives SET interests_count = GREATEST(interests_count - 1, 0) WHERE id = OLD.live_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_interests_count
  AFTER INSERT OR DELETE ON public.interests
  FOR EACH ROW EXECUTE FUNCTION public.update_live_interests_count();

-- ----------------------------------------------------------------------------
-- 8. TABLE : reminders (rappels avant le début d'un live)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  live_id uuid NOT NULL REFERENCES public.lives(id) ON DELETE CASCADE,
  remind_before_minutes smallint NOT NULL DEFAULT 15 CHECK (remind_before_minutes IN (5, 15, 30, 60)),
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'web_push', 'email')),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, live_id)
);

CREATE INDEX idx_reminders_pending ON public.reminders(live_id) WHERE sent_at IS NULL;
CREATE INDEX idx_reminders_buyer_id ON public.reminders(buyer_id);

-- ----------------------------------------------------------------------------
-- 9. TABLE : reviews (avis sur les vendeurs)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  live_id uuid REFERENCES public.lives(id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text CHECK (char_length(comment) <= 500),
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (buyer_id, seller_id)
);

CREATE INDEX idx_reviews_seller_visible ON public.reviews(seller_id, created_at DESC) WHERE is_hidden = false;
CREATE INDEX idx_reviews_buyer_id ON public.reviews(buyer_id);

CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.recompute_seller_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_seller_id uuid;
BEGIN
  v_seller_id := COALESCE(NEW.seller_id, OLD.seller_id);
  UPDATE public.sellers
  SET
    rating_avg = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 2)
      FROM public.reviews
      WHERE seller_id = v_seller_id AND is_hidden = false
    ), 0.00),
    reviews_count = (
      SELECT COUNT(*)
      FROM public.reviews
      WHERE seller_id = v_seller_id AND is_hidden = false
    )
  WHERE id = v_seller_id;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_reviews_recompute_seller
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recompute_seller_rating();

-- ----------------------------------------------------------------------------
-- 10. TABLE : reports (signalements pour modération admin)
-- ----------------------------------------------------------------------------
CREATE TABLE public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('seller', 'live', 'product', 'review')),
  target_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('scam', 'fake_products', 'broken_link', 'inappropriate', 'wrong_info', 'other')),
  details text CHECK (char_length(details) <= 500),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_reports_status_created ON public.reports(status, created_at DESC);
CREATE INDEX idx_reports_reporter ON public.reports(reporter_id);

-- ----------------------------------------------------------------------------
-- 11. TABLE : click_events (tracking léger WhatsApp / lien live externe)
-- bigint IDENTITY pour limiter la taille en base (plan gratuit 500 Mo)
-- ----------------------------------------------------------------------------
CREATE TABLE public.click_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  live_id uuid REFERENCES public.lives(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('live_link_click', 'whatsapp_click', 'share_click')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_click_events_seller_created ON public.click_events(seller_id, created_at DESC);
CREATE INDEX idx_click_events_live_id ON public.click_events(live_id) WHERE live_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.update_live_clicks_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.live_id IS NOT NULL AND NEW.event_type = 'live_link_click' THEN
    UPDATE public.lives SET clicks_count = clicks_count + 1 WHERE id = NEW.live_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_click_events_live_count
  AFTER INSERT ON public.click_events
  FOR EACH ROW EXECUTE FUNCTION public.update_live_clicks_count();

-- ----------------------------------------------------------------------------
-- 12. TABLE : notifications (notifications in-app)
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('live_starting', 'new_live', 'seller_verified', 'report_update', 'system')),
  title text NOT NULL CHECK (char_length(title) <= 120),
  body text CHECK (char_length(body) <= 300),
  link_url text CHECK (char_length(link_url) <= 500),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 13. TABLES PRÉPARÉES POUR PLUS TARD (non utilisées en V1) : orders & order_items
-- ----------------------------------------------------------------------------
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE RESTRICT,
  live_id uuid REFERENCES public.lives(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method text NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'whatsapp_agreed')),
  total_mad numeric(10,2) NOT NULL DEFAULT 0 CHECK (total_mad >= 0),
  delivery_city text CHECK (char_length(delivery_city) <= 60),
  delivery_address text CHECK (char_length(delivery_address) <= 300),
  notes text CHECK (char_length(notes) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_orders_buyer_id ON public.orders(buyer_id, created_at DESC);
CREATE INDEX idx_orders_seller_id ON public.orders(seller_id, created_at DESC);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL CHECK (char_length(product_name) <= 120),
  unit_price_mad numeric(10,2) NOT NULL CHECK (unit_price_mad >= 0),
  quantity integer NOT NULL CHECK (quantity > 0),
  size text CHECK (char_length(size) <= 40),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_order_items_order_id ON public.order_items(order_id);
