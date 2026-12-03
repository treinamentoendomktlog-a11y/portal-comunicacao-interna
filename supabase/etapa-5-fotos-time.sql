-- FOTOS DO TIME | Armazenamento PRIVADO no Supabase V2
-- Execute no SQL Editor do projeto V2.
-- O arquivo sera enviado manualmente via Storage, NAO para o GitHub publico.
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('portal-equipe','portal-equipe',false,5242880,ARRAY['image/webp','image/jpeg','image/png'])
ON CONFLICT (id) DO UPDATE SET
  public=false,
  file_size_limit=5242880,
  allowed_mime_types=ARRAY['image/webp','image/jpeg','image/png'];

DROP POLICY IF EXISTS portal_team_photo_read ON storage.objects;
CREATE POLICY portal_team_photo_read ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id='portal-equipe' AND name='time-endomarketing-12.webp');

-- A administracao faz upload pelo dashboard do Supabase (sem liberar upload pelo navegador).
-- Conferir se o bucket e privado:
SELECT id,public FROM storage.buckets WHERE id='portal-equipe';
