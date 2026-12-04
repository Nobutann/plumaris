package br.org.plumaris.adocao.portal;

import jakarta.validation.constraints.*;
import java.sql.*;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record Preferences(
    @NotNull @Pattern(regexp = "Casa|Apartamento") String home,
    @Pattern(regexp = "Cao|Gato") String species,
    @Positive Integer breedId,
    @Pattern(regexp = "Pequeno|Medio|Grande") String size,
    @Min(0) @Max(200) Integer minAge,
    @Min(0) @Max(200) Integer maxAge
) {
    static Map<String, Object> read(Connection c, int id) throws SQLException {
        return Sql.first(
            c,
            """
            SELECT m.tipo home,p.especieDesejada species,p.idRaca breedId,p.porteDesejado size,
                   p.idadeMinima minAge,p.idadeMaxima maxAge
            FROM Usuario u LEFT JOIN Moradia m USING(idConta) LEFT JOIN Preferencia p USING(idConta)
            WHERE u.idConta=?
            """,
            id
        );
    }

    void save(Connection c, int id) throws SQLException {
        if ("Apartamento".equals(home) && "Grande".equals(size)) throw invalid(
            "Escolha um porte pequeno ou médio para apartamento."
        );
        if (minAge != null && maxAge != null && minAge > maxAge) throw invalid("Confira a faixa de idade.");
        if (
            breedId != null &&
            Sql.first(c, "SELECT 1 FROM Raca WHERE idRaca=? AND especie=?", breedId, species) == null
        ) throw invalid("Escolha uma raça da espécie selecionada.");
        Sql.change(c, "INSERT INTO Moradia VALUES (?,?) ON DUPLICATE KEY UPDATE tipo=?", id, home, home);
        Sql.change(
            c,
            """
            INSERT INTO Preferencia (idConta,especieDesejada,idRaca,porteDesejado,idadeMinima,idadeMaxima)
            VALUES (?,?,?,?,?,?) AS nova ON DUPLICATE KEY UPDATE especieDesejada=nova.especieDesejada,
            idRaca=nova.idRaca,porteDesejado=nova.porteDesejado,idadeMinima=nova.idadeMinima,idadeMaxima=nova.idadeMaxima
            """,
            id,
            species,
            breedId,
            size,
            minAge,
            maxAge
        );
    }

    static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
