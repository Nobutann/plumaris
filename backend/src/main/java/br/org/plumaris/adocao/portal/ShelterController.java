package br.org.plumaris.adocao.portal;

import br.org.plumaris.adocao.animal.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/abrigo")
@Access("Abrigo")
public class ShelterController {

    private final Sql db;

    public ShelterController(Sql db) {
        this.db = db;
    }

    public record Phone(@NotBlank @Size(max = 32) String phone) {}

    @GetMapping("/contato")
    public Map<String, Object> ownContact(HttpServletRequest req) {
        return db.transaction(c ->
            Sql.first(
                c,
                """
                SELECT t.telefone phone FROM Centro_Adocao s LEFT JOIN Telefone_Centro t USING(idConta)
                WHERE s.idConta=?
                """,
                SessionUser.get(req).id()
            )
        );
    }

    @PutMapping("/contato")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateContact(@Valid @RequestBody Phone input, HttpServletRequest req) {
        if (!AccountController.validPhone(input.phone())) throw Preferences.invalid("Informe o número com DDD.");
        db.transaction(c ->
            Sql.change(
                c,
                """
                INSERT INTO Telefone_Centro(idConta,telefone) VALUES (?,?) AS novo
                ON DUPLICATE KEY UPDATE telefone=novo.telefone,demonstracao=FALSE
                """,
                SessionUser.get(req).id(),
                input.phone().strip()
            )
        );
    }

    @GetMapping("/animais")
    public List<Map<String, Object>> animals(HttpServletRequest req) {
        return db.transaction(c -> {
            var rows = Sql.rows(
                c,
                Catalog.ANIMALS + " WHERE a.idCentro=? ORDER BY a.idAnimal DESC",
                SessionUser.get(req).id()
            );
            Catalog.photos(c, rows);
            return rows;
        });
    }

    public record Intake(
        @NotBlank @Size(max = 100) String name,
        @NotNull @Pattern(regexp = "Cao|Gato") String species,
        @Positive Integer breedId,
        @PastOrPresent LocalDate birthDate,
        @NotNull @Pattern(regexp = "Pequeno|Medio|Grande") String size,
        @Positive @DecimalMax("9999.99") @Digits(integer = 4, fraction = 2) BigDecimal weight,
        @NotBlank @Size(max = 2500) String description,
        @NotNull Boolean available,
        @NotEmpty @Size(max = 4) List<@NotBlank @Size(max = 4194304) String> photos
    ) {}

    @PostMapping("/animais")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Integer> create(@Valid @RequestBody Intake input, HttpServletRequest req) {
        int center = SessionUser.get(req).id();
        var photos = input.photos().stream().map(AnimalPhoto::decode).toList();
        return db.transaction(c -> {
            if (
                input.breedId() != null &&
                Sql.first(
                    c,
                    "SELECT 1 FROM Raca WHERE idRaca=? AND especie=?",
                    input.breedId(),
                    input.species()
                ) == null
            ) throw Preferences.invalid("Confira a raça selecionada.");
            var record = new AnimalRequest(
                input.name(),
                input.species(),
                input.birthDate(),
                null,
                input.size(),
                null,
                input.description().strip(),
                input.available(),
                center,
                input.breedId(),
                null,
                null
            );
            int id = AnimalRepository.insertAnimal(c, record);
            AnimalRepository.savePhoto(c, id, null, photos.getFirst());
            for (int i = 1; i < photos.size(); i++) {
                var photo = photos.get(i);
                Sql.change(
                    c,
                    "INSERT INTO Foto_Animal(idAnimal,numeroFoto,conteudo,tipoConteudo,versao) VALUES (?,?,?,?,UUID())",
                    id,
                    i + 1,
                    photo.content(),
                    photo.contentType()
                );
            }
            if (input.weight() != null) Sql.change(c, "INSERT INTO Peso_Animal VALUES (?,?)", id, input.weight());
            return Map.of("id", id);
        });
    }

    public record Availability(@NotNull Boolean available) {}

    @PutMapping("/animais/{id}/disponibilidade")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void availability(
        @PathVariable int id,
        @Valid @RequestBody Availability input,
        HttpServletRequest req
    ) {
        db.transaction(c -> {
            if (
                Sql.change(
                    c,
                    "UPDATE Animal SET disponibilidade=? WHERE idAnimal=? AND idCentro=?",
                    input.available(),
                    id,
                    SessionUser.get(req).id()
                ) == 0
            ) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Animal não encontrado no seu abrigo.");
            return null;
        });
    }
}
