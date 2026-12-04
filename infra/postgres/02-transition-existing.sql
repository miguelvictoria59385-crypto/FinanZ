-- FinanZ Fase 06-C: Transicion controlada de base existente V1..V4 (Escenario B)
-- Requiere respaldo previo verificado (pg_dump -Fc) y aprobacion expresa del propietario.
-- Ejecutar conectado como superusuario actual mediante psql:
--   psql -v migration_password="<STRONG_MIGRATION_PASS>" -v app_password="<STRONG_APP_PASS>" -f 02-transition-existing.sql

SELECT set_config('finanz.migration_password', :'migration_password', false);
SELECT set_config('finanz.app_password', :'app_password', false);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'finanz_migration') THEN
        EXECUTE format(
            'CREATE ROLE finanz_migration WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            current_setting('finanz.migration_password')
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'finanz_app') THEN
        EXECUTE format(
            'CREATE ROLE finanz_app WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
            current_setting('finanz.app_password')
        );
    END IF;
END $$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO finanz_migration;
GRANT USAGE ON SCHEMA public TO finanz_app;

ALTER TABLE IF EXISTS public.flyway_schema_history OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.users OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.categories OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.transactions OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.budgets OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.saving_goals OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.goal_contributions OWNER TO finanz_migration;
ALTER TABLE IF EXISTS public.revoked_tokens OWNER TO finanz_migration;

ALTER SEQUENCE IF EXISTS public.users_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.categories_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.transactions_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.budgets_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.saving_goals_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.goal_contributions_id_seq OWNER TO finanz_migration;
ALTER SEQUENCE IF EXISTS public.revoked_tokens_id_seq OWNER TO finanz_migration;

REVOKE ALL ON public.flyway_schema_history FROM PUBLIC, finanz_app;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.users,
    public.categories,
    public.transactions,
    public.budgets,
    public.saving_goals,
    public.goal_contributions,
    public.revoked_tokens
TO finanz_app;

GRANT USAGE, SELECT ON
    public.users_id_seq,
    public.categories_id_seq,
    public.transactions_id_seq,
    public.budgets_id_seq,
    public.saving_goals_id_seq,
    public.goal_contributions_id_seq,
    public.revoked_tokens_id_seq
TO finanz_app;

ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO finanz_app;

ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO finanz_app;
