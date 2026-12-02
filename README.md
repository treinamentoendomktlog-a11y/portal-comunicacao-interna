# Portal de Comunicação Interna — Logística e Indústrias

Base visual responsiva para a Central de Endomarketing. Identidade inicial em azul, vermelho e branco. **Este projeto é um protótipo estático, não um sistema de envio de evidências em produção.**

## Módulos
- Dashboard regional
- Atualização quinzenal dos murais
- Calendário de ações
- Dia do Profissional
- Tempo de Casa
- Outras ações internas
- Galeria de evidências
- Relatórios

## Executar
Abra `index.html` no navegador, ou publique o repositório no Netlify (Build command: vazio; Publish directory: `.`).

## Próximas etapas antes de receber fotos reais
1. Criar projeto Supabase, tabelas de perfis, filiais, ações, evidências e revisões.
2. Habilitar autenticação individual, papéis e políticas RLS. Restringir analistas às próprias filiais.
3. Criar bucket **privado** para fotografias; validar tamanho/formato, autorização e acesso com URLs temporárias.
4. Implementar upload, datas, trilha de auditoria, aprovação/reprovação e indicadores com dados reais.
5. Testar login, permissões, acessibilidade e privacidade antes de distribuir o link.

**Não inserir informações pessoais ou fotos de colaboradores na versão demonstrativa.** Este repositório pode estar público: não versionar senhas, segredos ou imagens internas.

## Marca
O monograma `GM` é temporário. Substituir pelo arquivo oficial após disponibilização e autorização de uso.


## Publicação após regularização de créditos
A aplicação é publicada automaticamente pelo Netlify a partir dos commits em `main`. O portal usa o Supabase V2 para autenticação; confira o status do deploy e teste o login antes de liberar os acessos.
