package br.org.plumaris.adocao.portal;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class Catalog {

    static final String ANIMALS = """
    SELECT a.idAnimal id,a.nome name,a.especie species,a.porte size,a.dataNascimento birthDate,
           a.descricao description,a.disponibilidade available,a.sexo sex,a.idCentro centerId,
           c.nome centerName,c.cidade city,c.bairro neighborhood,r.nome breed,w.kg weight
    FROM Animal a JOIN Centro_Adocao c ON c.idConta=a.idCentro
    LEFT JOIN Raca r ON r.idRaca=a.idRaca LEFT JOIN Peso_Animal w ON w.idAnimal=a.idAnimal
    """;
    static final String ELIGIBLE = """
    a.disponibilidade=1 AND (a.porte IN ('Pequeno','Medio') OR (m.tipo='Casa' AND a.porte='Grande'))
    """;

    static void photos(Connection c, List<Map<String, Object>> animals) throws SQLException {
        if (animals.isEmpty()) return;
        var byId = new HashMap<Integer, List<Map<String, Object>>>();
        for (var animal : animals) {
            var photos = new ArrayList<Map<String, Object>>();
            byId.put(((Number) animal.get("id")).intValue(), photos);
            animal.put("photos", photos);
        }
        var slots = String.join(",", Collections.nCopies(byId.size(), "?"));
        for (var photo : Sql.rows(
            c,
            "SELECT idAnimal,numeroFoto number,url,versao version FROM Foto_Animal WHERE idAnimal IN (" +
                slots +
                ") ORDER BY numeroFoto",
            byId.keySet().toArray()
        )) {
            int id = ((Number) photo.remove("idAnimal")).intValue();
            byId.get(id).add(photo);
        }
    }

    static List<Map<String, Object>> feed(
        Connection c,
        int user,
        int group,
        int score,
        int last
    ) throws SQLException {
        // A preferência soma pontos. A moradia e as decisões são os únicos filtros pessoais.
        String sql =
            """
            WITH classificados AS (
            SELECT a.idAnimal id, IF(m.tipo='Apartamento' AND a.porte='Medio',1,0) grupo,
              (IF(a.especie=p.especieDesejada,1,0)+IF(a.porte=p.porteDesejado,1,0)+IF(a.idRaca=p.idRaca,1,0)
              +IF((p.idadeMinima IS NOT NULL OR p.idadeMaxima IS NOT NULL) AND a.dataNascimento<=CURDATE()
                AND TIMESTAMPDIFF(YEAR,a.dataNascimento,CURDATE()) BETWEEN COALESCE(p.idadeMinima,0) AND COALESCE(p.idadeMaxima,1000),1,0)
              +IF(a.sexo=p.sexoDesejado,1,0)+IF(a.cor=p.corDesejada,1,0)) pontos
            FROM Moradia m LEFT JOIN Preferencia p USING(idConta) CROSS JOIN Animal a
            WHERE m.idConta=? AND
            """ +
            ELIGIBLE +
            """
            AND NOT EXISTS (SELECT 1 FROM Animal_Passado s WHERE s.idConta=m.idConta AND s.idAnimal=a.idAnimal)
            AND NOT EXISTS (SELECT 1 FROM Interesse_Confirmado i WHERE i.idConta=m.idConta AND i.idAnimal=a.idAnimal))
            """ +
            ANIMALS.replace("SELECT a.idAnimal", "SELECT k.grupo,k.pontos,a.idAnimal") +
            """
            JOIN classificados k ON k.id=a.idAnimal
            WHERE k.grupo>? OR (k.grupo=? AND (k.pontos<? OR (k.pontos=? AND k.id>?)))
            ORDER BY k.grupo,k.pontos DESC,k.id LIMIT 13
            """;
        return Sql.rows(c, sql, user, group, group, score, score, last);
    }
}
