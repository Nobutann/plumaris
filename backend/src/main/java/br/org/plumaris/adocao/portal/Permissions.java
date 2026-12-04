package br.org.plumaris.adocao.portal;

import jakarta.servlet.http.*;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;

@Configuration
public class Permissions implements WebMvcConfigurer, HandlerInterceptor {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        res.setHeader("Cache-Control", "private, no-store");
        if ("cross-site".equals(req.getHeader("Sec-Fetch-Site")) && !"GET".equals(req.getMethod())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Origem não permitida.");
        }
        if (handler instanceof HandlerMethod method) {
            Access rule = method.getMethodAnnotation(Access.class);
            if (rule == null) rule = method.getBeanType().getAnnotation(Access.class);
            String required = rule == null ? "Administrador" : rule.value();
            if ("Publico".equals(required)) return true;
            SessionUser user = SessionUser.get(req);
            if (user == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Entre para continuar.");
            if ("Autenticado".equals(required) || required.equals(user.role())) return true;
        }
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Sua conta não tem acesso a esta área.");
    }
}
