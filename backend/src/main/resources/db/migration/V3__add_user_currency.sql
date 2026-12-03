-- Add currency column to users for multi-currency support (default COP)
ALTER TABLE users
    ADD COLUMN currency VARCHAR(10) NOT NULL DEFAULT 'COP';

