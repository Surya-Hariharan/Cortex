CREATE FUNCTION public.rag_catalog_available()
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
    SELECT count(*) = 3
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'rag_catalog' AND c.relkind = 'r'
        AND c.relname IN ('libraries', 'library_members', 'streams');
$$;

REVOKE ALL ON FUNCTION public.rag_catalog_available() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rag_catalog_available() TO anon, authenticated;
