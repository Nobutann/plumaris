package br.org.plumaris.adocao.portal;

import br.org.plumaris.adocao.database.DatabaseConnectionFactory;
import br.org.plumaris.adocao.database.DatabaseException;
import java.sql.*;
import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class Sql {

    private final DatabaseConnectionFactory connections;

    public Sql(DatabaseConnectionFactory connections) {
        this.connections = connections;
    }

    interface Work<T> {
        T run(Connection c) throws SQLException;
    }

    <T> T transaction(Work<T> work) {
        try (Connection c = connections.openConnection()) {
            c.setAutoCommit(false);
            try {
                T result = work.run(c);
                c.commit();
                return result;
            } catch (SQLException | RuntimeException ex) {
                c.rollback();
                throw ex;
            }
        } catch (SQLException ex) {
            throw DatabaseException.from(ex);
        }
    }

    static PreparedStatement statement(Connection c, String sql, Object... values) throws SQLException {
        PreparedStatement ps = c.prepareStatement(sql);
        try {
            for (int i = 0; i < values.length; i++) ps.setObject(i + 1, values[i]);
            return ps;
        } catch (SQLException ex) {
            ps.close();
            throw ex;
        }
    }

    static List<Map<String, Object>> rows(Connection c, String sql, Object... args) throws SQLException {
        try (var ps = statement(c, sql, args); var rs = ps.executeQuery()) {
            var result = new ArrayList<Map<String, Object>>();
            var meta = rs.getMetaData();
            while (rs.next()) {
                var row = new LinkedHashMap<String, Object>();
                for (int i = 1; i <= meta.getColumnCount(); i++) {
                    Object value = rs.getObject(i);
                    row.put(meta.getColumnLabel(i), value instanceof java.sql.Date d ? d.toLocalDate() : value);
                }
                result.add(row);
            }
            return result;
        }
    }

    static Map<String, Object> first(Connection c, String sql, Object... args) throws SQLException {
        return rows(c, sql, args).stream().findFirst().orElse(null);
    }

    static int change(Connection c, String sql, Object... args) throws SQLException {
        try (var ps = statement(c, sql, args)) {
            return ps.executeUpdate();
        }
    }
}
