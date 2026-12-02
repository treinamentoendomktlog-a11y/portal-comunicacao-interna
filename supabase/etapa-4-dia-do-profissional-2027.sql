-- DIA DO PROFISSIONAL | Calendario 2027 | fonte: print fornecido pela administracao
-- Executar no SQL Editor do Supabase V2 apos a Etapa 3 do calendario.
-- Os dias de Bombeiro Civil, Padeiro, Motorista, Recepcionista, Estoquista e Psicologo
-- estavam cobertos no print: ficam sem dia exato ate confirmacao.
-- Correcoes informadas: Prevencao de Perdas 20/06 e Engenheiro 27/11.
-- Este script nao altera as campanhas institucionais nem cadastros de usuarios.
WITH datas (titulo, mes, dia) AS (
 VALUES
 ('Confeiteiro',1,'2027-01-02'::date),
 ('Dia do Pizzaiolo',1,'2027-01-17'::date),
 ('Farmacêutico',1,'2027-01-20'::date),
 ('Auxiliar de Serviços Gerais',2,'2027-02-22'::date),
 ('Carpinteiro',3,'2027-03-19'::date),
 ('Serralheiro',4,'2027-04-23'::date),
 ('Cozinheiro',5,'2027-05-10'::date),
 ('Assistente Social',5,'2027-05-15'::date),
 ('Recursos Humanos',5,'2027-05-20'::date),
 ('Pedagogo',5,'2027-05-20'::date),
 ('Profissional de RH',5,'2027-05-20'::date),
 ('Profissional da Indústria',5,'2027-05-25'::date),
 ('Operador de Empilhadeira (Operador de Máquinas)',5,'2027-05-29'::date),
 ('Profissional da Logística',6,'2027-06-06'::date),
 ('Químico',6,'2027-06-18'::date),
 ('Profissional de Prevenção de Perdas',6,'2027-06-20'::date),
 ('Técnico em Nutrição',6,'2027-06-27'::date),
 ('Bombeiro Civil',7,NULL::date),
 ('Padeiro',7,NULL::date),
 ('Motorista',7,NULL::date),
 ('Recepcionista',7,NULL::date),
 ('Estoquista',8,NULL::date),
 ('Psicólogo',8,NULL::date),
 ('Nutricionista',8,'2027-08-31'::date),
 ('Administrador',9,'2027-09-09'::date),
 ('Veterinário',9,'2027-09-09'::date),
 ('Pintor',9,'2027-09-18'::date),
 ('Comprador',9,'2027-09-19'::date),
 ('Conferente',9,'2027-09-25'::date),
 ('Profissional de Vendas',10,'2027-10-01'::date),
 ('Médico do Trabalho',10,'2027-10-04'::date),
 ('Açougueiro',10,'2027-10-09'::date),
 ('Eletricista',10,'2027-10-17'::date),
 ('Profissional de T.I.',10,'2027-10-19'::date),
 ('Operador de Caixa',10,'2027-10-19'::date),
 ('Dia Internacional do Chef de Cozinha',10,'2027-10-20'::date),
 ('Gerente',11,'2027-11-16'::date),
 ('Técnico de Segurança do Trabalho',11,'2027-11-27'::date),
 ('Dia do Engenheiro',11,'2027-11-27'::date),
 ('Pedreiro',12,'2027-12-13'::date),
 ('Jardineiro',12,'2027-12-15'::date)
)
INSERT INTO public.actions
 (title, category, scheduled_year, scheduled_month, begins_on, ends_on)
SELECT titulo, 'profissional', 2027, mes, dia, dia FROM datas
ON CONFLICT DO NOTHING;

SELECT scheduled_month AS mes, COUNT(*) AS profissoes
FROM public.actions
WHERE category='profissional' AND scheduled_year=2027
GROUP BY scheduled_month
ORDER BY scheduled_month;
