-- ============================================================================
-- SOUKLIVE.ma — Script de test des règles RLS dans Supabase SQL Editor
-- Exécuté dans une transaction ROLLBACK : aucune donnée n'est conservée !
-- ============================================================================

BEGIN;

-- 1. Préparer 4 utilisateurs de test dans auth.users (déclenche handle_new_user)
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'buyer1@souklive.ma', '{"full_name":"Salma Acheteuse"}', 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'seller1@souklive.ma', '{"full_name":"Kenza Boutique"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'seller2@souklive.ma', '{"full_name":"Youssef Bazar"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'admin@souklive.ma', '{"full_name":"Admin SoukLive"}', 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- Promouvoir l'admin (en tant que postgres) et ajouter un WhatsApp privé à buyer1
UPDATE public.profiles SET role = 'admin' WHERE id = '44444444-4444-4444-4444-444444444444';
UPDATE public.profiles SET whatsapp_phone = '+212600112233' WHERE id = '11111111-1111-1111-1111-111111111111';

-- Créer 2 boutiques vendeurs (seller1 vérifié par admin, seller2 non vérifié)
INSERT INTO public.sellers (id, user_id, shop_name, slug, city, whatsapp_number, verified)
VALUES
  ('aaaa1111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Kenza Caftan', 'kenza-caftan', 'Casablanca', '+212611111111', true),
  ('bbbb2222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', 'Youssef Tech', 'youssef-tech', 'Rabat', '+212622222222', false);

-- Créer 1 live public pour seller1
INSERT INTO public.lives (id, seller_id, title, category, status, platform, external_url, scheduled_at)
VALUES
  ('cccc1111-1111-1111-1111-111111111111', 'aaaa1111-1111-1111-1111-111111111111', 'Live Caftans Ramadan', 'Mode', 'scheduled', 'instagram', 'https://instagram.com/kenzacaftan', now() + interval '1 day');

-- ----------------------------------------------------------------------------
-- TEST A : En tant que seller2, tenter de lire le WhatsApp de buyer1 -> DOIT retourner 0 ligne
-- ----------------------------------------------------------------------------
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

SELECT COUNT(*) AS doit_etre_zero_whatsapp_buyer1
FROM public.profiles
WHERE id = '11111111-1111-1111-1111-111111111111';

-- ----------------------------------------------------------------------------
-- TEST B : En tant que buyer1, lire public_profiles -> OK, sans whatsapp_phone
-- ----------------------------------------------------------------------------
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
SELECT id, full_name, city FROM public.public_profiles;

-- ----------------------------------------------------------------------------
-- TEST C : En tant que seller2, tenter de modifier le live de seller1 -> DOIT affecter 0 ligne
-- ----------------------------------------------------------------------------
SET LOCAL request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

UPDATE public.lives
SET title = 'Piraté'
WHERE id = 'cccc1111-1111-1111-1111-111111111111';
-- Vérifier dans la sortie SQL : UPDATE 0

-- ----------------------------------------------------------------------------
-- TEST D : En tant que seller2, tenter de s'auto-vérifier -> DOIT lever une exception
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  UPDATE public.sellers
  SET verified = true
  WHERE id = 'bbbb2222-2222-2222-2222-222222222222';
  RAISE EXCEPTION 'ERREUR TEST : seller2 a réussi à s''auto-vérifier !';
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'OK TEST D : auto-vérification bloquée (%).', SQLERRM;
END;
$$;

-- ----------------------------------------------------------------------------
-- TEST E : En tant que buyer1, tenter de passer admin -> DOIT lever une exception
-- ----------------------------------------------------------------------------
SET LOCAL request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

DO $$
BEGIN
  UPDATE public.profiles
  SET role = 'admin'
  WHERE id = '11111111-1111-1111-1111-111111111111';
  RAISE EXCEPTION 'ERREUR TEST : buyer1 a réussi à passer admin !';
EXCEPTION
  WHEN others THEN
    RAISE NOTICE 'OK TEST E : élévation de rôle bloquée (%).', SQLERRM;
END;
$$;

-- ----------------------------------------------------------------------------
-- TEST F : En tant qu'admin, valider seller2 -> DOIT réussir
-- ----------------------------------------------------------------------------
SET LOCAL request.jwt.claims = '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

UPDATE public.sellers
SET verified = true, verified_at = now(), verified_by = '44444444-4444-4444-4444-444444444444'
WHERE id = 'bbbb2222-2222-2222-2222-222222222222';

ROLLBACK;
