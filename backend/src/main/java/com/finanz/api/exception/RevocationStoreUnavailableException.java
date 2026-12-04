package com.finanz.api.exception;

public class RevocationStoreUnavailableException extends RuntimeException {
    public RevocationStoreUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}

