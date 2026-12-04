package br.org.plumaris.adocao.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.sql.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/descoberta")
@Access("Adotante")
public class DiscoveryController {

    private final Sql db;

    public DiscoveryController(Sql db) {
        this.db = db;
    }

    public record Page(List<Map<String, Object>> animals, String next) {}

    @GetMapping
    public Page feed(@RequestParam(defaultValue = "") String after, HttpServletRequest req) {
        int[] cursor = { -1, 0, 0 };
        if (!after.isEmpty()) {
            if (!after.matches("[01]:[0-6]:[0-9]{1,10}")) throw Preferences.invalid("Página inválida.");
            try {
                cursor = Arrays.stream(after.split(":")).mapToInt(Integer::parseInt).toArray();
            } catch (NumberFormatException ex) {
                throw Preferences.invalid("Página inválida.");
            }
        }
        int[] start = cursor;
        return db.transaction(c -> {
            var animals = Catalog.feed(c, SessionUser.get(req).id(), start[0], start[1], start[2]);
            String next = null;
            if (animals.size() > 12) {
                animals.removeLast();
                var last = animals.getLast();
                next = last.get("grupo") + ":" + last.get("pontos") + ":" + last.get("id");
            }
            for (var pet : animals) {
                pet.remove("grupo");
                pet.remove("pontos");
            }
            Catalog.photos(c, animals);
            return new Page(animals, next);
        });
    }

    private static void lockEligible(Connection c, int user, int id) throws SQLException {
        if (
            Sql.first(
                c,
                "SELECT a.idAnimal FROM Animal a JOIN Moradia m ON m.idConta=? WHERE a.idAnimal=? AND " +
                    Catalog.ELIGIBLE +
                    " FOR UPDATE",
                user,
                id
            ) == null
        ) throw new ResponseStatusException(
            HttpStatus.CONFLICT,
            "Este animal já não está disponível para o seu perfil."
        );
    }

    @PutMapping("/{id}/passar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void pass(@PathVariable int id, HttpServletRequest req) {
        int user = SessionUser.get(req).id();
        db.transaction(c -> {
            lockEligible(c, user, id);
            if (
                Sql.first(
                    c,
                    "SELECT 1 FROM Interesse_Confirmado WHERE idConta=? AND idAnimal=? FOR SHARE",
                    user,
                    id
                ) == null
            ) Sql.change(
                c,
                "INSERT INTO Animal_Passado VALUES (?,?) ON DUPLICATE KEY UPDATE idAnimal=idAnimal",
                user,
                id
            );
            return null;
        });
    }

    static Map<String, Object> confirmedContact(Connection c, int user, int id) throws SQLException {
        return Sql.first(
            c,
            """
            SELECT c.nome centerName,c.cidade city,c.bairro neighborhood,t.telefone phone,t.demonstracao demo
            FROM Interesse_Confirmado i JOIN Animal a USING(idAnimal) JOIN Centro_Adocao c ON c.idConta=a.idCentro
            JOIN Telefone_Centro t ON t.idConta=c.idConta WHERE i.idConta=? AND i.idAnimal=?
            """,
            user,
            id
        );
    }

    @PutMapping("/{id}/interesse")
    public Map<String, Object> confirm(@PathVariable int id, HttpServletRequest req) {
        int user = SessionUser.get(req).id();
        return db.transaction(c -> {
            // Serialize retries and other decisions before taking a consistent snapshot.
            Sql.first(c, "SELECT idAnimal FROM Animal WHERE idAnimal=? FOR UPDATE", id);
            var existing = confirmedContact(c, user, id);
            if (existing != null) return existing;
            lockEligible(c, user, id);
            if (
                Sql.first(c, "SELECT 1 FROM Animal_Passado WHERE idConta=? AND idAnimal=? FOR UPDATE", user, id) !=
                null
            ) throw new ResponseStatusException(HttpStatus.CONFLICT, "Você já passou este animal.");
            Sql.change(
                c,
                "INSERT INTO Interesse(idConta,idAnimal) VALUES (?,?) ON DUPLICATE KEY UPDATE idAnimal=idAnimal",
                user,
                id
            );
            Sql.change(c, "INSERT INTO Interesse_Confirmado(idConta,idAnimal) VALUES (?,?)", user, id);
            var contact = confirmedContact(c, user, id);
            if (contact == null) throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "O abrigo ainda precisa cadastrar seu telefone."
            );
            return contact;
        });
    }

    @GetMapping("/{id}/contato")
    public Map<String, Object> contact(@PathVariable int id, HttpServletRequest req) {
        var result = db.transaction(c -> confirmedContact(c, SessionUser.get(req).id(), id));
        if (result == null) throw new ResponseStatusException(
            HttpStatus.FORBIDDEN,
            "Confirme seu interesse para consultar o contato."
        );
        return result;
    }
}
