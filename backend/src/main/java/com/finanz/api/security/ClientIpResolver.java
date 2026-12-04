package com.finanz.api.security;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.math.BigInteger;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.List;

@Component
public class ClientIpResolver {

    private final List<CidrRule> trustedProxyRules;

    public ClientIpResolver() {
        this("127.0.0.1/32,::1/128,172.16.0.0/12");
    }

    public ClientIpResolver(@Value("${app.security.trusted-proxies:127.0.0.1/32,::1/128,172.16.0.0/12}") String trustedProxiesRaw) {
        this.trustedProxyRules = Arrays.stream(trustedProxiesRaw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(CidrRule::parse)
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
            for (CidrRule rule : trustedProxyRules) {
                if (rule.matches(address)) {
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
        String trimmed = candidate.trim();
        return trimmed.matches("^[0-9a-fA-F:.]+$");
    }

    private record CidrRule(byte[] networkBytes, int prefixLength) {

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

        boolean matches(InetAddress candidate) {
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
