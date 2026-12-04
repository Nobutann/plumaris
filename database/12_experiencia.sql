-- Complemento para bancos novos e volumes existentes, inclusive na reaplicação.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS Administrador (
  idConta INT PRIMARY KEY,
  FOREIGN KEY (idConta) REFERENCES Conta(idConta) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS Moradia (
  idConta INT PRIMARY KEY,
  tipo ENUM('Casa','Apartamento') NOT NULL,
  FOREIGN KEY (idConta) REFERENCES Usuario(idConta) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS Telefone_Centro (
  idConta INT PRIMARY KEY,
  telefone VARCHAR(32) NOT NULL,
  demonstracao BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (idConta) REFERENCES Centro_Adocao(idConta) ON DELETE CASCADE
) ENGINE=InnoDB;
-- Aproveita números já registrados e mantém os demais meios de contato.
INSERT INTO Telefone_Centro (idConta, telefone)
SELECT m.idConta, MIN(m.meioContato) FROM MeioContato m
WHERE m.meioContato REGEXP '^[+()0-9 .-]{8,32}$'
AND NOT EXISTS (SELECT 1 FROM Telefone_Centro t WHERE t.idConta=m.idConta)
GROUP BY m.idConta;
-- Contatos fictícios apenas para os centros da carga de exemplo.
INSERT INTO Telefone_Centro (idConta, telefone, demonstracao)
SELECT c.idConta, CONCAT('(81) 9XXXX-00', SUBSTRING(a.email,7,2)), TRUE
FROM Centro_Adocao c JOIN Conta a USING(idConta)
WHERE a.email REGEXP '^centro[0-9]{2}@example[.]com$'
AND NOT EXISTS (SELECT 1 FROM Telefone_Centro t WHERE t.idConta=c.idConta);
CREATE TABLE IF NOT EXISTS Animal_Passado (
  idConta INT NOT NULL, idAnimal INT NOT NULL,
  PRIMARY KEY(idConta,idAnimal),
  FOREIGN KEY (idConta) REFERENCES Usuario(idConta) ON DELETE CASCADE,
  FOREIGN KEY (idAnimal) REFERENCES Animal(idAnimal) ON DELETE CASCADE
) ENGINE=InnoDB;
-- Registros históricos de interesse continuam disponíveis nos relatórios.
-- Só a confirmação explícita do adotante concede acesso ao número.
CREATE TABLE IF NOT EXISTS Interesse_Confirmado (
  idConta INT NOT NULL, idAnimal INT NOT NULL,
  confirmadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(idConta,idAnimal),
  FOREIGN KEY (idConta,idAnimal) REFERENCES Interesse(idConta,idAnimal) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS Peso_Animal (
  idAnimal INT PRIMARY KEY, kg DECIMAL(6,2) NOT NULL CHECK(kg > 0),
  FOREIGN KEY (idAnimal) REFERENCES Animal(idAnimal) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS Foto_Reduzida (
  idAnimal INT NOT NULL, numeroFoto INT NOT NULL, lado SMALLINT NOT NULL,
  origem CHAR(64) NOT NULL, conteudo MEDIUMBLOB NOT NULL,
  geradaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(idAnimal,numeroFoto,lado),
  FOREIGN KEY (idAnimal,numeroFoto) REFERENCES Foto_Animal(idAnimal,numeroFoto) ON DELETE CASCADE
) ENGINE=InnoDB;
