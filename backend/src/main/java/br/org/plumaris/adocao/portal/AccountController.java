package br.org.plumaris.adocao.portal;

import br.org.plumaris.adocao.center.CenterPasswordHash;
import br.org.plumaris.adocao.database.DatabaseConstraintException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/conta")
@Access("Publico")
public class AccountController {

    private final Sql db;

    public AccountController(Sql db) {
        this.db = db;
    }

    static final String ACCOUNTS = """
    SELECT a.idConta id, COALESCE(c.nome,u.nome,'Administração') name,
      CASE WHEN d.idConta IS NOT NULL THEN 'Administrador' WHEN c.idConta IS NOT NULL THEN 'Abrigo'
           WHEN u.idConta IS NOT NULL THEN 'Adotante' END role
    FROM Conta a LEFT JOIN Centro_Adocao c USING(idConta) LEFT JOIN Usuario u USING(idConta)
    LEFT JOIN Administrador d USING(idConta)
    """;

    public record Login(@NotBlank @Size(max = 255) String username, @NotBlank @Size(max = 256) String password) {}

    public record Signup(
        @NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,60}") String username,
        @NotBlank @Size(min = 8, max = 256) String password,
        @NotBlank @Size(max = 120) String name,
        @NotNull @Pattern(regexp = "Adotante|Abrigo") String role,
        @Valid Preferences preferences,
        @Size(max = 80) String city,
        @Size(max = 80) String neighborhood,
        @Size(max = 32) String phone
    ) {}

    static String address(String username) {
        return username.contains("@")
            ? username.strip()
            : username.strip().toLowerCase(Locale.ROOT) + "@contas.plumaris.invalid";
    }

    static boolean validPhone(String phone) {
        return (
            phone != null && phone.matches("[+()0-9 .-]+") && phone.replaceAll("\\D", "").matches("[0-9]{10,15}")
        );
    }

    @GetMapping
    public ResponseEntity<SessionUser> session(HttpServletRequest req) {
        SessionUser user = SessionUser.get(req);
        return user == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(user);
    }

    @PostMapping("/entrar")
    public SessionUser login(@Valid @RequestBody Login input, HttpServletRequest req) {
        SessionUser user = db.transaction(c -> {
            var row = Sql.first(
                c,
                ACCOUNTS.replace("SELECT a.idConta", "SELECT a.senha, a.idConta") + " WHERE a.email=?",
                address(input.username())
            );
            if (
                row == null ||
                row.get("role") == null ||
                !CenterPasswordHash.matches(input.password(), (String) row.get("senha"))
            ) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuário ou senha incorretos.");
            return new SessionUser(
                ((Number) row.get("id")).intValue(),
                (String) row.get("name"),
                (String) row.get("role")
            );
        });
        user.signIn(req);
        return user;
    }

    @PostMapping("/cadastro")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionUser signup(@Valid @RequestBody Signup input, HttpServletRequest req) {
        if ("Adotante".equals(input.role()) && input.preferences() == null) throw Preferences.invalid(
            "Informe onde você mora."
        );
        if (
            "Abrigo".equals(input.role()) &&
            (input.city() == null ||
                input.city().isBlank() ||
                input.neighborhood() == null ||
                input.neighborhood().isBlank() ||
                !validPhone(input.phone()))
        ) throw Preferences.invalid("Informe cidade, bairro e telefone com DDD.");
        String password = CenterPasswordHash.hash(input.password());
        try {
            SessionUser user = db.transaction(c -> {
                Sql.change(c, "INSERT INTO Conta(email,senha) VALUES (?,?)", address(input.username()), password);
                int id = ((Number) Sql.first(c, "SELECT LAST_INSERT_ID() id").get("id")).intValue();
                if ("Adotante".equals(input.role())) {
                    Sql.change(c, "INSERT INTO Usuario(idConta,nome) VALUES (?,?)", id, input.name().strip());
                    input.preferences().save(c, id);
                } else {
                    Sql.change(
                        c,
                        "INSERT INTO Centro_Adocao(idConta,nome,cidade,bairro) VALUES (?,?,?,?)",
                        id,
                        input.name().strip(),
                        input.city().strip(),
                        input.neighborhood().strip()
                    );
                    Sql.change(
                        c,
                        "INSERT INTO Telefone_Centro(idConta,telefone) VALUES (?,?)",
                        id,
                        input.phone().strip()
                    );
                }
                return new SessionUser(id, input.name().strip(), input.role());
            });
            user.signIn(req);
            return user;
        } catch (DatabaseConstraintException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esse usuário já existe.");
        }
    }

    @PostMapping("/sair")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpServletRequest req) {
        var s = req.getSession(false);
        if (s != null) s.invalidate();
    }

    @GetMapping("/preferencias")
    @Access("Adotante")
    public Map<String, Object> prefs(HttpServletRequest req) {
        return db.transaction(c -> Preferences.read(c, SessionUser.get(req).id()));
    }

    @PutMapping("/preferencias")
    @Access("Adotante")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@Valid @RequestBody Preferences input, HttpServletRequest req) {
        db.transaction(c -> {
            input.save(c, SessionUser.get(req).id());
            return null;
        });
    }

    @GetMapping("/diretorio")
    @Access("Administrador")
    public List<Map<String, Object>> directory() {
        return db.transaction(c -> Sql.rows(c, ACCOUNTS + " ORDER BY name,id"));
    }
}
