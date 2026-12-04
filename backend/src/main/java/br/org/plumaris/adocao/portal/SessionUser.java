package br.org.plumaris.adocao.portal;

import jakarta.servlet.http.HttpServletRequest;
import java.io.Serializable;

public record SessionUser(int id, String name, String role) implements Serializable {
    static SessionUser get(HttpServletRequest request) {
        var session = request.getSession(false);
        return session == null ? null : (SessionUser) session.getAttribute("conta");
    }

    void signIn(HttpServletRequest request) {
        var previous = request.getSession(false);
        if (previous != null) previous.invalidate();
        request.getSession(true).setAttribute("conta", this);
    }
}
