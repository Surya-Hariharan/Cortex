CREATE SCHEMA rag_catalog;
REVOKE ALL ON SCHEMA rag_catalog FROM PUBLIC;
GRANT USAGE ON SCHEMA rag_catalog TO authenticated;

CREATE TABLE rag_catalog.libraries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rag_catalog.library_members (
    library_id uuid NOT NULL REFERENCES rag_catalog.libraries (id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    PRIMARY KEY (library_id, user_id)
);
CREATE INDEX rag_library_members_user ON rag_catalog.library_members (user_id, library_id);
CREATE INDEX rag_libraries_owner ON rag_catalog.libraries (owner_id);

CREATE TABLE rag_catalog.streams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    library_id uuid NOT NULL REFERENCES rag_catalog.libraries (id) ON DELETE CASCADE,
    slug text NOT NULL CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{0,62}[a-z0-9])?$'),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    UNIQUE (library_id, slug),
    UNIQUE (library_id, id)
);

ALTER TABLE rag_catalog.libraries ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_catalog.library_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_catalog.streams ENABLE ROW LEVEL SECURITY;

CREATE POLICY rag_members_read_self ON rag_catalog.library_members FOR SELECT TO authenticated
    USING (user_id = (SELECT auth.uid()));

CREATE POLICY rag_libraries_read_member ON rag_catalog.libraries FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM rag_catalog.library_members m WHERE m.library_id = libraries.id
    ));

CREATE POLICY rag_streams_read_member ON rag_catalog.streams FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM rag_catalog.library_members m WHERE m.library_id = streams.library_id
    ));

CREATE POLICY rag_streams_insert_owner ON rag_catalog.streams FOR INSERT TO authenticated
    WITH CHECK (EXISTS (
        SELECT 1 FROM rag_catalog.libraries l
        WHERE l.id = streams.library_id AND l.owner_id = (SELECT auth.uid())
    ));

REVOKE ALL ON ALL TABLES IN SCHEMA rag_catalog FROM PUBLIC, anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA rag_catalog TO authenticated;
GRANT INSERT (library_id, name, slug) ON rag_catalog.streams TO authenticated;

CREATE FUNCTION public.rag_create_library(library_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    caller_id uuid := auth.uid();
    new_id uuid;
BEGIN
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
    END IF;
    INSERT INTO rag_catalog.libraries (owner_id, name)
    VALUES (caller_id, btrim(library_name)) RETURNING id INTO new_id;
    INSERT INTO rag_catalog.library_members (library_id, user_id) VALUES (new_id, caller_id);
    RETURN new_id;
END;
$$;

CREATE FUNCTION public.rag_list_libraries()
RETURNS TABLE (id uuid, name text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT l.id, l.name, l.created_at FROM rag_catalog.libraries l ORDER BY l.created_at, l.id;
$$;

CREATE FUNCTION public.rag_create_stream(target_library uuid, stream_slug text, stream_name text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
    INSERT INTO rag_catalog.streams (library_id, slug, name)
    VALUES (target_library, stream_slug, btrim(stream_name)) RETURNING id;
$$;

CREATE FUNCTION public.rag_list_streams(target_library uuid)
RETURNS TABLE (id uuid, slug text, name text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT s.id, s.slug, s.name FROM rag_catalog.streams s
    WHERE s.library_id = target_library ORDER BY s.slug;
$$;

REVOKE ALL ON FUNCTION public.rag_create_library(text), public.rag_list_libraries(),
    public.rag_create_stream(uuid, text, text), public.rag_list_streams(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rag_create_library(text), public.rag_list_libraries(),
    public.rag_create_stream(uuid, text, text), public.rag_list_streams(uuid) TO authenticated;
