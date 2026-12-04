package br.org.plumaris.adocao.portal;

import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.net.*;
import java.util.Arrays;
import org.apache.hc.client5.http.DnsResolver;
import org.apache.hc.client5.http.classic.methods.HttpGet;
import org.apache.hc.client5.http.config.ConnectionConfig;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.*;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.core5.util.Timeout;
import org.springframework.stereotype.Component;

/** Obtém apenas a URL persistida pelo cadastro. Valida os IPs utilizados na conexão. */
@Component
public class RemotePhoto {

    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private final CloseableHttpClient client;

    public RemotePhoto() {
        var timeout = Timeout.ofSeconds(5);
        var pool = PoolingHttpClientConnectionManagerBuilder.create()
            .setDnsResolver(new PublicDns())
            .setMaxConnTotal(6)
            .setMaxConnPerRoute(3)
            .setDefaultConnectionConfig(
                ConnectionConfig.custom().setConnectTimeout(timeout).setSocketTimeout(timeout).build()
            )
            .build();
        client = HttpClients.custom()
            .setConnectionManager(pool)
            .disableAutomaticRetries()
            .disableCookieManagement()
            .disableRedirectHandling()
            .setDefaultRequestConfig(
                RequestConfig.custom().setConnectionRequestTimeout(timeout).setResponseTimeout(timeout).build()
            )
            .setUserAgent("Plumaris/1.0 (catalogo de adocao)")
            .build();
    }

    byte[] read(String url) throws IOException {
        URI uri;
        try {
            uri = new URI(url);
        } catch (URISyntaxException e) {
            throw new IOException("URL inválida.", e);
        }
        String host = uri.getHost();
        boolean https = "https".equalsIgnoreCase(uri.getScheme());
        if (
            (!https && !"http".equalsIgnoreCase(uri.getScheme())) ||
            host == null ||
            uri.getUserInfo() != null ||
            !host.matches("(?i)[a-z0-9.-]+[.][a-z]{2,63}") ||
            (uri.getPort() != -1 && uri.getPort() != (https ? 443 : 80))
        ) throw new IOException("Origem de imagem inválida.");
        return client.execute(new HttpGet(uri), response -> {
            var entity = response.getEntity();
            if (
                response.getCode() != 200 || entity == null || entity.getContentLength() > MAX_BYTES
            ) throw new IOException("Foto de origem indisponível.");
            try (var in = entity.getContent()) {
                byte[] data = in.readNBytes(MAX_BYTES + 1);
                if (data.length > MAX_BYTES) throw new IOException("Imagem acima do limite.");
                return data;
            }
        });
    }

    @PreDestroy
    public void close() throws IOException {
        client.close();
    }

    private static class PublicDns implements DnsResolver {

        public String resolveCanonicalHostname(String host) {
            return host;
        }

        public InetAddress[] resolve(String host) throws UnknownHostException {
            var addresses = Arrays.stream(InetAddress.getAllByName(host))
                .filter(PublicDns::isPublic)
                .toArray(InetAddress[]::new);
            if (addresses.length == 0) throw new UnknownHostException("Origem de imagem indisponível.");
            return addresses;
        }

        static boolean isPublic(InetAddress address) {
            if (
                address.isAnyLocalAddress() ||
                address.isLoopbackAddress() ||
                address.isLinkLocalAddress() ||
                address.isSiteLocalAddress() ||
                address.isMulticastAddress()
            ) return false;
            byte[] ip = address.getAddress();
            int a = ip[0] & 255,
                b = ip[1] & 255;
            if (ip.length == 16) return (a & 0xe0) == 0x20 && !(a == 0x20 && (b == 1 || b == 2));
            return (
                a != 0 &&
                a < 224 &&
                !(a == 100 && b >= 64 && b <= 127) &&
                !(a == 192 && (b == 0 || b == 88)) &&
                !(a == 198 && (b == 18 || b == 19 || b == 51)) &&
                !(a == 203 && b == 0)
            );
        }
    }
}
