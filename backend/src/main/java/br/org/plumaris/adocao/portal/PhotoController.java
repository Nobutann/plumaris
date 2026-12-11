package br.org.plumaris.adocao.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/fotos")
@Access("Autenticado")
public class PhotoController {

    private static final String SOURCE_KEY = "SHA2(COALESCE(f.url,f.versao,SHA2(f.conteudo,256)),256)";
    private static final String COVER_FROM = """
        FROM Animal_Capa d JOIN Animal a ON a.idAnimal=d.idAnimal AND a.idCentro=d.idCentro
        JOIN Centro_Adocao c ON c.idConta=a.idCentro
        JOIN Foto_Animal f ON f.idAnimal=a.idAnimal AND f.numeroFoto=1 AND f.conteudo IS NOT NULL
        """;
    private final Sql db;
    private final RemotePhoto remote;

    public PhotoController(Sql db, RemotePhoto remote) {
        this.db = db;
        this.remote = remote;
    }

    @GetMapping("/capa")
    @Access("Publico")
    public List<Map<String, Object>> covers() {
        return db.transaction(c -> Sql.rows(c,
            "SELECT a.idAnimal id,a.nome name,c.idConta centerId,c.nome centerName,f.versao version " +
            COVER_FROM + " ORDER BY d.ordemCasa,d.ordemNaCasa,a.idAnimal"));
    }

    @GetMapping("/capa/{id}")
    @Access("Publico")
    public ResponseEntity<byte[]> cover(@PathVariable int id, @RequestParam(defaultValue = "900") int width) {
        checkWidth(width);
        var photo = db.transaction(c -> Sql.first(c,
            "SELECT %s sourceKey,IF(v.origem=%s,v.conteudo,NULL) cached ".formatted(SOURCE_KEY, SOURCE_KEY) +
            COVER_FROM + " LEFT JOIN Foto_Reduzida v ON v.idAnimal=f.idAnimal AND v.numeroFoto=1 AND v.lado=? WHERE a.idAnimal=?",
            width, id));
        return render(photo, id, 1, width);
    }

    private static void checkWidth(int width) {
        if (width != 420 && width != 900) throw Preferences.invalid("Tamanho de foto inválido.");
    }

    @GetMapping("/{id}/{number}")
    public ResponseEntity<byte[]> image(
        @PathVariable int id,
        @PathVariable int number,
        @RequestParam(defaultValue = "900") int width,
        HttpServletRequest req
    ) {
        checkWidth(width);
        var user = SessionUser.get(req);
        var photo = db.transaction(c ->
            Sql.first(
                c,
                """
                SELECT f.url, %s sourceKey,
                       IF(v.origem=%s AND (f.url IS NULL OR v.geradaEm>CURRENT_TIMESTAMP-INTERVAL 7 DAY),
                          v.conteudo,NULL) cached
                FROM Foto_Animal f JOIN Animal a USING(idAnimal)
                LEFT JOIN Foto_Reduzida v ON v.idAnimal=f.idAnimal AND v.numeroFoto=f.numeroFoto AND v.lado=?
                LEFT JOIN Moradia m ON m.idConta=? WHERE f.idAnimal=? AND f.numeroFoto=?
                AND (?='Administrador' OR (?='Abrigo' AND a.idCentro=?) OR (?='Adotante' AND
                """.formatted(SOURCE_KEY, SOURCE_KEY) +
                    Catalog.ELIGIBLE +
                    "))",
                width,
                user.id(),
                id,
                number,
                user.role(),
                user.role(),
                user.id(),
                user.role()
            )
        );
        return render(photo, id, number, width);
    }

    private ResponseEntity<byte[]> render(Map<String, Object> photo, int id, int number, int width) {
        if (photo == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Foto indisponível.");
        byte[] cached = (byte[]) photo.get("cached");
        if (cached != null) return jpeg(cached);
        String source = (String) photo.get("sourceKey");
        try {
            byte[] original;
            if (photo.get("url") != null) original = remote.read((String) photo.get("url"));
            else {
                var stored = db.transaction(c ->
                    Sql.first(
                        c,
                        "SELECT f.conteudo FROM Foto_Animal f WHERE idAnimal=? AND numeroFoto=? AND " +
                            SOURCE_KEY +
                            "=?",
                        id,
                        number,
                        source
                    )
                );
                if (stored == null) throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "A foto foi alterada."
                );
                original = (byte[]) stored.get("conteudo");
            }
            byte[] reduced = resize(original, width);
            db.transaction(c ->
                Sql.change(
                    c,
                    """
                    INSERT INTO Foto_Reduzida(idAnimal,numeroFoto,lado,origem,conteudo)
                    SELECT src.* FROM (SELECT f.idAnimal,f.numeroFoto,? lado,? origem,? conteudo
                      FROM Foto_Animal f WHERE idAnimal=? AND numeroFoto=? AND %s=?) src
                    ON DUPLICATE KEY UPDATE origem=src.origem,conteudo=src.conteudo,geradaEm=CURRENT_TIMESTAMP
                    """.formatted(SOURCE_KEY),
                    width,
                    source,
                    reduced,
                    id,
                    number,
                    source
                )
            );
            return jpeg(reduced);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Foto indisponível.");
        }
    }

    private static ResponseEntity<byte[]> jpeg(byte[] data) {
        return ResponseEntity.ok()
            .cacheControl(CacheControl.noCache().cachePrivate())
            .contentType(MediaType.IMAGE_JPEG)
            .body(data);
    }

    private static byte[] resize(byte[] data, int width) throws IOException {
        try (var input = new MemoryCacheImageInputStream(new ByteArrayInputStream(data))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IOException();
            var reader = readers.next();
            try {
                reader.setInput(input);
                int w = reader.getWidth(0),
                    h = reader.getHeight(0);
                int step = Math.max(1, Math.max(w, h) / width);
                var params = reader.getDefaultReadParam();
                params.setSourceSubsampling(step, step, 0, 0);
                var original = reader.read(0, params);
                double scale = Math.min(1d, (double) width / Math.max(original.getWidth(), original.getHeight()));
                var result = new BufferedImage(
                    Math.max(1, (int) (original.getWidth() * scale)),
                    Math.max(1, (int) (original.getHeight() * scale)),
                    BufferedImage.TYPE_INT_RGB
                );
                var g = result.createGraphics();
                g.setColor(Color.WHITE);
                g.fillRect(0, 0, result.getWidth(), result.getHeight());
                g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
                g.drawImage(original, 0, 0, result.getWidth(), result.getHeight(), null);
                g.dispose();
                var output = new ByteArrayOutputStream();
                ImageIO.write(result, "jpeg", output);
                return output.toByteArray();
            } finally {
                reader.dispose();
            }
        }
    }
}
