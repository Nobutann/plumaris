SET NAMES utf8mb4;

-- O destaque é da foto principal deste animal enquanto estiver na casa indicada.
CREATE TABLE IF NOT EXISTS Animal_Capa (
    idAnimal INT PRIMARY KEY,
    idCentro INT NOT NULL,
    ordemCasa TINYINT UNSIGNED NOT NULL,
    ordemNaCasa TINYINT UNSIGNED NOT NULL,
    FOREIGN KEY (idAnimal) REFERENCES Animal(idAnimal) ON DELETE CASCADE,
    FOREIGN KEY (idCentro) REFERENCES Centro_Adocao(idConta) ON DELETE CASCADE
) ENGINE=InnoDB;

START TRANSACTION;
SET @mariana = (SELECT MIN(idConta) FROM Centro_Adocao WHERE TRIM(nome) = 'Casa Mariana');
INSERT INTO Conta (email, senha)
SELECT 'casa.mariana@plumaris.local', UUID()
WHERE @mariana IS NULL AND NOT EXISTS (SELECT 1 FROM Conta WHERE email = 'casa.mariana@plumaris.local');
SET @mariana = COALESCE(@mariana, (SELECT idConta FROM Conta WHERE email = 'casa.mariana@plumaris.local'));
INSERT INTO Centro_Adocao (idConta, nome)
SELECT @mariana, 'Casa Mariana' WHERE NOT EXISTS (SELECT 1 FROM Centro_Adocao WHERE idConta = @mariana);

INSERT INTO Raca (nome, especie)
SELECT 'Sem raca definida', 'Gato'
WHERE NOT EXISTS (SELECT 1 FROM Raca WHERE nome = 'Sem raca definida' AND especie = 'Gato');
SET @srd = (SELECT idRaca FROM Raca WHERE nome = 'Sem raca definida' AND especie = 'Gato');
SET @enzo = (SELECT MIN(idAnimal) FROM Animal WHERE idCentro = @mariana
    AND nome = 'Enzo Branquinho' AND especie = 'Gato' AND dataNascimento = '2024-07-10');
INSERT INTO Animal (nome, especie, dataNascimento, idCentro, idRaca, disponibilidade)
SELECT 'Enzo Branquinho', 'Gato', '2024-07-10', @mariana, @srd, FALSE WHERE @enzo IS NULL;
SET @enzo = COALESCE(@enzo, LAST_INSERT_ID());
INSERT INTO Foto_Animal (idAnimal, numeroFoto, descricao, conteudo, tipoConteudo, versao)
SELECT @enzo, 1, 'Enzo Branquinho na caixa de papelão',
       LOAD_FILE('/var/lib/mysql-files/plumaris/enzo-branquinho.png'), 'image/png', UUID()
WHERE NOT EXISTS (SELECT 1 FROM Foto_Animal WHERE idAnimal = @enzo AND numeroFoto = 1);

INSERT INTO Animal_Capa (idAnimal, idCentro, ordemCasa, ordemNaCasa)
SELECT MIN(a.idAnimal), a.idCentro, lista.casa, lista.posicao
FROM (
    SELECT 'Casa Pamala' centro, 'Yumí' animal, '2025-10-25' nascimento, 1 casa, 1 posicao
    UNION ALL SELECT 'Casa Pamala', 'Trix Catita', '2025-11-20', 1, 2
    UNION ALL SELECT 'Casa Pamala', 'Guido Zoiudin', '2025-11-05', 1, 3
    UNION ALL SELECT 'Casa Danilo', 'Temaki Duleba', '2014-01-10', 2, 1
    UNION ALL SELECT 'Casa Rayza', 'Drax Berenguer', '2024-09-14', 3, 1
    UNION ALL SELECT 'Casa Mariana', 'Enzo Branquinho', '2024-07-10', 4, 1
) lista
JOIN Centro_Adocao c ON c.idConta = (SELECT MIN(s.idConta) FROM Centro_Adocao s WHERE TRIM(s.nome) = lista.centro)
JOIN Animal a ON a.idCentro = c.idConta AND a.nome = lista.animal AND a.dataNascimento = lista.nascimento
GROUP BY a.idCentro, lista.casa, lista.posicao
ON DUPLICATE KEY UPDATE idAnimal = Animal_Capa.idAnimal;
COMMIT;
