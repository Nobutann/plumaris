package br.org.plumaris.adocao.portal;

import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice(basePackageClasses = AccountController.class)
public class PortalErrors {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ProblemDetail validation(MethodArgumentNotValidException ex) {
        var failure = ex.getBindingResult().getFieldError();
        String detail = switch (failure == null ? "" : failure.getField()) {
            case "username" -> "Confira o usuário. No cadastro, use de 3 a 60 letras, números, pontos, traços ou sublinhados.";
            case "password" -> "Confira a senha. No cadastro, use pelo menos 8 caracteres.";
            case "role" -> "Selecione um dos perfis de cadastro disponíveis.";
            case "home", "preferences.home" -> "Escolha casa ou apartamento.";
            case "name" -> "Informe um nome válido.";
            case "weight" -> "Informe um peso positivo com até duas casas decimais.";
            case "birthDate" -> "Informe uma data de nascimento até hoje.";
            case "photos" -> "Escolha de uma a quatro fotos.";
            default -> "Confira os campos do formulário e tente novamente.";
        };
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detail);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public ProblemDetail unreadable() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Não foi possível ler os dados enviados.");
    }
}
