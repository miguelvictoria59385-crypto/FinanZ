CREATE TABLE revoked_tokens (
    id BIGSERIAL PRIMARY KEY,
    token_jti VARCHAR(64) NOT NULL,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    reason VARCHAR(64) NOT NULL DEFAULT 'LOGOUT'
);

CREATE UNIQUE INDEX ux_revoked_tokens_jti ON revoked_tokens(token_jti);
CREATE INDEX ix_revoked_tokens_expires_at ON revoked_tokens(expires_at);
CREATE INDEX ix_revoked_tokens_user_id ON revoked_tokens(user_id);

