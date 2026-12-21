-- ============================================================================
-- SOUKLIVE.ma — ÉTAPE 1 : Authentification automatique & Storage (1 Mo max)
-- À exécuter APRÈS 02_rls_policies.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CRÉATION AUTOMATIQUE DU PROFIL (Email + Google OAuth)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_avatar_url text;
BEGIN
  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'utilisateur'), '@', 1)
  );

  v_avatar_url := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'avatar_url'), ''),
    NULLIF(trim(NEW.raw_user_meta_data ->> 'picture'), '')
  );

  INSERT INTO public.profiles (id, role, full_name, avatar_url)
  VALUES (
    NEW.id,
    'buyer', -- Toujours 'buyer' par défaut (jamais d'auto-promotion admin)
    left(v_full_name, 100),
    left(v_avatar_url, 500)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. BUCKET STORAGE PUBLIC POUR LES IMAGES (limite stricte : 1 Mo = 1048576 o)
-- Les images sont compressées côté navigateur (WebP, 800 px max, < 200 Ko) ;
-- Supabase bloque tout fichier > 1 Mo et tout type MIME non image.
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'souklive-media',
  'souklive-media',
  true,
  1048576, -- 1 Mo exact
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Convention de chemin obligatoire : {auth.uid()}/{categorie}/{fichier}.webp
-- Exemple : 550e8400-e29b-41d4-a716-446655440000/lives/live-123.webp

DROP POLICY IF EXISTS "souklive_media_public_read" ON storage.objects;
CREATE POLICY "souklive_media_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'souklive-media');

DROP POLICY IF EXISTS "souklive_media_auth_upload_own_folder" ON storage.objects;
CREATE POLICY "souklive_media_auth_upload_own_folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "souklive_media_auth_update_own_folder" ON storage.objects;
CREATE POLICY "souklive_media_auth_update_own_folder"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'souklive-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "souklive_media_auth_delete_own_or_admin" ON storage.objects;
CREATE POLICY "souklive_media_auth_delete_own_or_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'souklive-media'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_admin()
    )
  );
