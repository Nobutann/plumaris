package br.org.plumaris.adocao.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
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
    private final Sql db;
    private final RemotePhoto remote;

    public PhotoController(Sql db, RemotePhoto remote) {
        this.db = db;
        this.remote = remote;
    }

    @GetMapping("/{id}/{number}")
    public ResponseEntity<byte[]> image(
        @PathVariable int id,
        @PathVariable int number,
        @RequestParam(defaultValue = "900") int width,
        HttpServletRequest req
    ) {
        if (width != 420 && width != 900) throw Preferences.invalid("Tamanho de foto inválido.");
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
