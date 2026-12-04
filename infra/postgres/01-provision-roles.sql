-- FinanZ Fase 06-C: Aprovisionamiento de roles de minimo privilegio (Escenario A - base vacia)
-- Ejecutar conectado como rol administrativo (finanz_dba / POSTGRES_USER) mediante psql:
--   psql -v migration_password="<STRONG_MIGRATION_PASS>" -v app_password="<STRONG_APP_PASS>" -f 01-provision-roles.sql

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

ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO finanz_app;

ALTER DEFAULT PRIVILEGES FOR ROLE finanz_migration IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO finanz_app;
