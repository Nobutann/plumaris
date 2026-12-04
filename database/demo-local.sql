-- Exclusivo da demonstração local. O script PowerShell fornece @demo_hash.
SET NAMES utf8mb4;
START TRANSACTION;
INSERT INTO Conta(email,senha)
SELECT CONCAT(d.login,'@demo.plumaris.invalid'), @demo_hash
FROM (SELECT 'casa' login UNION ALL SELECT 'apartamento' UNION ALL SELECT 'ipe'
      UNION ALL SELECT 'sol' UNION ALL SELECT 'admin') d
WHERE NOT EXISTS (SELECT 1 FROM Conta a WHERE a.email=CONCAT(d.login,'@demo.plumaris.invalid'));
SET @casa=(SELECT idConta FROM Conta WHERE email='casa@demo.plumaris.invalid');
SET @ap=(SELECT idConta FROM Conta WHERE email='apartamento@demo.plumaris.invalid');
SET @ipe=(SELECT idConta FROM Conta WHERE email='ipe@demo.plumaris.invalid');
SET @sol=(SELECT idConta FROM Conta WHERE email='sol@demo.plumaris.invalid');
SET @admin=(SELECT idConta FROM Conta WHERE email='admin@demo.plumaris.invalid');
INSERT INTO Usuario(idConta,nome) SELECT @casa,'Joana' WHERE NOT EXISTS (SELECT 1 FROM Usuario WHERE idConta=@casa);
INSERT INTO Usuario(idConta,nome) SELECT @ap,'Rafa' WHERE NOT EXISTS (SELECT 1 FROM Usuario WHERE idConta=@ap);
INSERT INTO Administrador SELECT @admin WHERE NOT EXISTS (SELECT 1 FROM Administrador WHERE idConta=@admin);
INSERT INTO Moradia SELECT @casa,'Casa' WHERE NOT EXISTS (SELECT 1 FROM Moradia WHERE idConta=@casa);
INSERT INTO Moradia SELECT @ap,'Apartamento' WHERE NOT EXISTS (SELECT 1 FROM Moradia WHERE idConta=@ap);
INSERT INTO Preferencia(idConta,especieDesejada,idadeMinima,idadeMaxima)
SELECT @casa,'Gato',2,4 WHERE NOT EXISTS (SELECT 1 FROM Preferencia WHERE idConta=@casa);
INSERT INTO Centro_Adocao(idConta,nome,cidade,bairro)
SELECT @ipe,'Abrigo do Ipê','Recife','Várzea' WHERE NOT EXISTS (SELECT 1 FROM Centro_Adocao WHERE idConta=@ipe);
INSERT INTO Centro_Adocao(idConta,nome,cidade,bairro)
SELECT @sol,'Casa do Sol','Olinda','Carmo' WHERE NOT EXISTS (SELECT 1 FROM Centro_Adocao WHERE idConta=@sol);
INSERT INTO Telefone_Centro SELECT @ipe,'(81) 9XXXX-1001',TRUE WHERE NOT EXISTS (SELECT 1 FROM Telefone_Centro WHERE idConta=@ipe);
INSERT INTO Telefone_Centro SELECT @sol,'(81) 9XXXX-2002',TRUE WHERE NOT EXISTS (SELECT 1 FROM Telefone_Centro WHERE idConta=@sol);
INSERT INTO Animal(nome,especie,dataNascimento,porte,descricao,idCentro)
SELECT 'Caju','Cao','2024-04-10','Medio','Cadastro fictício para conhecer o fluxo de adoção.',@ipe
WHERE NOT EXISTS (SELECT 1 FROM Animal WHERE nome='Caju' AND idCentro=@ipe);
INSERT INTO Animal(nome,especie,dataNascimento,porte,descricao,idCentro)
SELECT 'Aurora','Gato','2023-09-07','Pequeno','Cadastro fictício para conhecer o fluxo de adoção.',@sol
WHERE NOT EXISTS (SELECT 1 FROM Animal WHERE nome='Aurora' AND idCentro=@sol);
INSERT INTO Foto_Animal(idAnimal,numeroFoto,url,descricao)
SELECT a.idAnimal,1,f.url,'Fotografia do catálogo de demonstração'
FROM Animal a JOIN Animal fonte ON fonte.nome=IF(a.idCentro=@ipe,'Thor','Mia')
JOIN Conta conta ON conta.idConta=fonte.idCentro AND conta.email LIKE '%@example.com'
JOIN Foto_Animal f ON f.idAnimal=fonte.idAnimal AND f.numeroFoto=1 AND f.url IS NOT NULL
WHERE ((a.idCentro=@ipe AND a.nome='Caju') OR (a.idCentro=@sol AND a.nome='Aurora'))
AND NOT EXISTS (SELECT 1 FROM Foto_Animal p WHERE p.idAnimal=a.idAnimal AND p.numeroFoto=1);
INSERT INTO Peso_Animal(idAnimal,kg)
SELECT a.idAnimal,12.5 FROM Animal a WHERE a.idCentro=@ipe AND a.nome='Caju'
AND NOT EXISTS (SELECT 1 FROM Peso_Animal p WHERE p.idAnimal=a.idAnimal);
COMMIT;
