package com.finanz.api.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

@Component
public class ClientIpResolver {

    private static final long DNS_CACHE_TTL_MS = 10_000L;

    private final List<ProxyMatcher> trustedProxyMatchers;

    public ClientIpResolver() {
        this("127.0.0.1/32,::1/128,frontend");
    }

    public ClientIpResolver(@Value("${app.security.trusted-proxies:127.0.0.1/32,::1/128,frontend}") String trustedProxiesRaw) {
        this.trustedProxyMatchers = Arrays.stream(trustedProxiesRaw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(ClientIpResolver::parseMatcher)
                .toList();
    }

    public String resolveClientIp(HttpServletRequest request) {
        String remoteAddr = request.getRemoteAddr();
        if (isTrustedProxy(remoteAddr)) {
            String realIp = request.getHeader("X-Real-IP");
            if (isValidIpLiteral(realIp)) {
                return realIp.trim();
            }
            String forwardedFor = request.getHeader("X-Forwarded-For");
            if (forwardedFor != null && !forwardedFor.isBlank()) {
                String[] parts = forwardedFor.split(",");
                for (int i = parts.length - 1; i >= 0; i--) {
                    String candidate = parts[i].trim();
                    if (isValidIpLiteral(candidate) && !isTrustedProxy(candidate)) {
                        return candidate;
                    }
                }
                String first = parts[0].trim();
                if (isValidIpLiteral(first)) {
                    return first;
                }
            }
        }
        return remoteAddr != null ? remoteAddr : "unknown";
    }

    private boolean isTrustedProxy(String ip) {
        if (ip == null || ip.isBlank()) {
            return false;
        }
        try {
            InetAddress address = InetAddress.getByName(ip.trim());
            for (ProxyMatcher matcher : trustedProxyMatchers) {
                if (matcher.matches(address)) {
                    return true;
                }
            }
            return false;
        } catch (UnknownHostException ex) {
            return false;
        }
    }

    private boolean isValidIpLiteral(String candidate) {
        if (candidate == null || candidate.isBlank() || candidate.length() > 64) {
            return false;
        }
        return candidate.trim().matches("^[0-9a-fA-F:.]+$");
    }

    private static ProxyMatcher parseMatcher(String entry) {
        if (entry.contains("/") || entry.matches("^[0-9.]+$") || entry.contains(":")) {
            return CidrRule.parse(entry);
        }
        return new HostnameMatcher(entry);
    }

    private interface ProxyMatcher {
        boolean matches(InetAddress candidate);
    }

    private static final class HostnameMatcher implements ProxyMatcher {
        private final String hostname;
        private final AtomicReference<CachedResolution> cache = new AtomicReference<>();

        private HostnameMatcher(String hostname) {
            this.hostname = hostname;
        }

        @Override
        public boolean matches(InetAddress candidate) {
            long now = System.currentTimeMillis();
            CachedResolution cached = cache.get();
            if (cached == null || now - cached.resolvedAtMs > DNS_CACHE_TTL_MS) {
                List<byte[]> resolved = new ArrayList<>();
                try {
                    for (InetAddress addr : InetAddress.getAllByName(hostname)) {
                        resolved.add(addr.getAddress());
                    }
                } catch (UnknownHostException ignored) {
                    // Fail-closed: unresolved hostname matches nothing
                }
                cached = new CachedResolution(resolved, now);
                cache.set(cached);
            }
            byte[] candBytes = candidate.getAddress();
            for (byte[] allowed : cached.addresses) {
                if (Arrays.equals(allowed, candBytes)) {
                    return true;
                }
            }
            return false;
        }

        private record CachedResolution(List<byte[]> addresses, long resolvedAtMs) {
        }
    }

    private record CidrRule(byte[] networkBytes, int prefixLength) implements ProxyMatcher {

        static CidrRule parse(String cidr) {
            try {
                String[] parts = cidr.split("/");
                InetAddress addr = InetAddress.getByName(parts[0].trim());
                byte[] bytes = addr.getAddress();
                int maxBits = bytes.length * 8;
                int prefix = parts.length > 1 ? Integer.parseInt(parts[1].trim()) : maxBits;
                if (prefix < 0 || prefix > maxBits) {
                    throw new IllegalArgumentException("Prefijo CIDR inválido: " + cidr);
                }
                return new CidrRule(bytes, prefix);
            } catch (UnknownHostException ex) {
                throw new IllegalArgumentException("Dirección CIDR inválida: " + cidr, ex);
            }
        }

        @Override
        public boolean matches(InetAddress candidate) {
            byte[] candBytes = candidate.getAddress();
            if (candBytes.length != networkBytes.length) {
                return false;
            }
            int totalBits = networkBytes.length * 8;
            if (prefixLength == 0) {
                return true;
            }
            BigInteger mask = BigInteger.ONE.shiftLeft(totalBits).subtract(BigInteger.ONE)
                    .xor(BigInteger.ONE.shiftLeft(totalBits - prefixLength).subtract(BigInteger.ONE));
            BigInteger netInt = new BigInteger(1, networkBytes).and(mask);
            BigInteger candInt = new BigInteger(1, candBytes).and(mask);
            return netInt.equals(candInt);
        }
    }
}
