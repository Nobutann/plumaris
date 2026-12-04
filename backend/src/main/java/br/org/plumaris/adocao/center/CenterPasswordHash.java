package br.org.plumaris.adocao.center;

import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

public final class CenterPasswordHash {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int ITERATIONS = 600_000;

    private CenterPasswordHash() {
    }

    public static boolean matches(String password, String encoded) {
        String[] parts = encoded.split("\\$", -1);
        if (parts.length != 4) return false;
        boolean legacy = "pbkdf2_sha256".equals(parts[0]);
        if (!legacy && !"pbkdf2-sha256".equals(parts[0])) return false;
        try {
            int rounds = Integer.parseInt(parts[1]);
            if (rounds < 1 || rounds > 2_000_000) return false;
            byte[] salt = legacy ? parts[2].getBytes(java.nio.charset.StandardCharsets.UTF_8) : Base64.getDecoder().decode(parts[2]);
            byte[] expected = legacy ? java.util.HexFormat.of().parseHex(parts[3]) : Base64.getDecoder().decode(parts[3]);
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, rounds, 256);
            try {
                return java.security.MessageDigest.isEqual(expected, SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded());
            } finally { spec.clearPassword(); }
        } catch (IllegalArgumentException | GeneralSecurityException ex) { return false; }
    }

    public static String hash(String password) {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        char[] characters = password.toCharArray();
        PBEKeySpec spec = new PBEKeySpec(characters, salt, ITERATIONS, 256);
        Arrays.fill(characters, '\0');
        try {
            byte[] hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            Base64.Encoder encoder = Base64.getEncoder();
            return "pbkdf2-sha256$" + ITERATIONS + "$" + encoder.encodeToString(salt) + "$" + encoder.encodeToString(hash);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Não foi possível proteger a senha.", exception);
        } finally {
            spec.clearPassword();
        }
    }
}
