# Treino 360

Aplicativo pessoal de planejamento de treinos e pesagens, em português, com interface responsiva e instalação como PWA. A interface funciona sem servidor em modo local. O Supabase adiciona autenticação, armazenamento privado, notificações em segundo plano e integração OAuth com o Strava.

## 1. Publicar gratuitamente no GitHub Pages

1. Extraia este ZIP em uma pasta.
2. Entre em https://github.com/new e crie um repositório, por exemplo **treino360**. Para o plano GitHub Free, use repositório público. Não coloque informações pessoais nem chaves secretas nele.
3. Envie o **conteúdo** da pasta extraída (incluindo as pastas `docs` e `supabase`) para o repositório. Mantenha a estrutura original.
4. No GitHub, vá a **Settings → Pages → Build and deployment**.
5. Escolha **Deploy from a branch**, branch **main** e pasta **/docs**, depois **Save**.
6. Aguarde o endereço aparecer em Settings → Pages. Exemplo: `https://SEU-USUARIO.github.io/treino360/`.

A publicação é somente da pasta `docs`. Nenhuma etapa de compilação é necessária.

Para testar localmente, use:

```sh
python -m http.server 8000 --directory docs
```

Abra http://localhost:8000. Não abra apenas com duplo clique no HTML: os recursos PWA precisam de HTTP local ou HTTPS.

## 2. Usar o Supabase

1. Crie seu projeto em https://supabase.com/dashboard.
2. No SQL Editor, cole e execute o conteúdo de **supabase/schema.sql**.
3. Em Authentication → URL Configuration, configure o Site URL e a lista permitida de Redirect URLs com a URL final do GitHub Pages (inclua a barra final).
4. Verifique que o login por e-mail e senha está habilitado. Em um projeto de uso pessoal, você pode bloquear novos cadastros depois de criar sua própria conta.
5. Nas configurações de API do projeto, copie a **Project URL** e a **Publishable key** (ou chave anon legada).
6. Edite **docs/config.js**:

```js
window.TREINO360_CONFIG = {
  SUPABASE_URL: "https://SEU-PROJETO.supabase.co",
  SUPABASE_PUBLIC_KEY: "SUA-CHAVE-PUBLICA",
  VAPID_PUBLIC_KEY: ""
};
```

7. Faça commit/push. Abra o site, vá a Integrações → Minha conta e crie sua conta. Confirme o e-mail, se exigido.
8. Se já usava o modo local, entre na sua conta e escolha **Importar registros locais para a conta**. O botão importa uma vez e remove a cópia local após confirmação de sucesso.

As tabelas usam RLS (Row Level Security). Cada conta acessa somente as próprias entradas e inscrições de push. As tabelas OAuth são restritas ao backend. A chave pública é adequada ao frontend; jamais coloque `service_role`, chave secreta Supabase, token do Strava ou chave privada VAPID no GitHub.

O modo local usa localStorage; ele não sincroniza nem garante recuperação se o navegador for limpo. Faça backups em Integrações. Com conta conectada, os registros são gravados no Supabase a cada alteração; Minha conta → Atualizar do Supabase recarrega alterações de outro dispositivo. Não há edição offline em modo autenticado, nem resolução automática de edições concorrentes.

## 3. Notificações no celular

### Implantar a Edge Function

Você precisará do Supabase CLI: https://supabase.com/docs/guides/local-development/cli/getting-started

No terminal, dentro da pasta do projeto:

```sh
supabase login
supabase link --project-ref SEU_PROJECT_REF
npx web-push generate-vapid-keys
```

O último comando gera as chaves VAPID. Guarde a privada. Crie um arquivo **.env** a partir de **.env.example** (o .gitignore impede que ele seja enviado). Gere um segredo de agendamento forte e exclusivo, por exemplo com `openssl rand -hex 32`.

Preencha as variáveis:

- `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY`: par gerado acima.
- `VAPID_SUBJECT`: um e-mail de contato válido no formato `mailto:seu-email@dominio.com`.
- `CRON_SECRET`: segredo aleatório de alta entropia utilizado apenas no servidor.
- `APP_URL`: URL HTTPS final do site (também usada pelo Strava).

Para enviar apenas as variáveis configuradas, remova do .env as linhas de integrações não configuradas e use:

```sh
supabase secrets set --env-file .env
supabase functions deploy push-reminders --no-verify-jwt
```

A função valida o cabeçalho privado `x-cron-secret` e usa as credenciais de serviço disponibilizadas pelo Supabase em seu ambiente. Não coloque esse segredo no frontend.

### Agendar envio

1. Em Database → Extensions, habilite `pg_cron` e `pg_net` (ou use as integrações Cron e Vault do painel).
2. No Vault do Supabase, crie `treino360_url` com a URL do projeto e `treino360_cron_secret` com o mesmo `CRON_SECRET` configurado na função.
3. Execute `supabase/cron.sql` no SQL Editor. O agendamento consulta lembretes a cada minuto.
4. Cole **somente** a chave VAPID pública no `VAPID_PUBLIC_KEY` de `docs/config.js` e publique o GitHub Pages novamente.

### Ativar no telefone

- Android: abra no navegador compatível, entre na conta e, em Integrações, toque em **Ativar neste dispositivo**. Autorize notificações; você pode adicionar o app à tela inicial.
- iPhone/iPad: abra o site no Safari e adicione à Tela de Início como app web (iOS/iPadOS 16.4+). Abra o ícone instalado, entre na conta e toque em **Ativar neste dispositivo**.
- Crie um treino ou pesagem com data e hora futura, marque **Receber aviso no horário**. Teste com alguns minutos de antecedência.
- Se a tela de bloqueio/Modo Foco impedir a entrega, verifique permissões do sistema. O horário marcado é convertido para UTC pelo navegador com o fuso local daquele dispositivo.

O botão Ativar testa a permissão com uma notificação local, não testa o cron nem o envio remoto. Consulte os logs da função e o histórico do Cron para validar entrega real. Este código tenta um envio por lembrete e por aparelho, com janela de atraso de até 15 minutos; provedor indisponível, quota, suspensão do projeto, falha da função ou telefone offline podem impedir a entrega. Não há garantia de entrega, repetição de falhas ou agendamento nativo. Para uma alternativa, use **Exportar agenda (.ics)** e importe no calendário do celular, que gerencia seus próprios avisos.

## 4. Conectar o Strava

1. Entre na conta do Strava e acesse https://www.strava.com/settings/api.
2. Crie seu aplicativo. Em Website, use a URL do GitHub Pages; em Authorization Callback Domain, informe apenas o domínio (ex.: `SEU-USUARIO.github.io`).
3. Copie o Client ID e Client Secret para seu arquivo privado `.env`, preenchendo `STRAVA_CLIENT_ID` e `STRAVA_CLIENT_SECRET`. Confira que `APP_URL` é exatamente a URL HTTPS final do site, com barra final.
4. Gere dois valores aleatórios diferentes para `STRAVA_VERIFY_TOKEN` e `STRAVA_WEBHOOK_PATH_SECRET`. Não os publique.
5. Execute:

```sh
supabase secrets set --env-file .env
supabase functions deploy strava --no-verify-jwt
```

O código exige um JWT de usuário válido para todas as operações de conta. O callback OAuth verifica um estado aleatório de uso único e validade de 10 minutos; a troca e a renovação dos tokens ocorrem no servidor. Os tokens não são entregues ao browser.

6. Registre o webhook de desautorização exigido pelo Strava. Consulte https://developers.strava.com/docs/webhooks/ e, em seu terminal privado, substitua os marcadores:

```sh
curl -X POST https://www.strava.com/api/v3/push_subscriptions \
 -d "client_id=SEU_CLIENT_ID" \
 -d "client_secret=SEU_CLIENT_SECRET" \
 --data-urlencode "callback_url=https://SEU-PROJETO.supabase.co/functions/v1/strava?webhook=SEU_STRAVA_WEBHOOK_PATH_SECRET" \
 -d "verify_token=SEU_STRAVA_VERIFY_TOKEN"
```

O webhook verifica o token na inscrição e remove a conexão quando o atleta desautoriza o aplicativo. O segredo no callback dificulta eventos falsificados; a URL precisa ser mantida privada. O app não armazena atividades, então não necessita atualizar cópias persistentes de atividades editadas ou removidas.

7. No aplicativo, entre em **Integrações → Conectar ao Strava**, autorize e clique em **Atualizar atividades**. A leitura consulta até 30 atividades recentes visíveis ao escopo `activity:read`. Atividades "Somente eu" não são consultadas por padrão. O aplicativo não envia atividades para o Strava, não usa localização, não compartilha os registros com outros usuários e não utiliza dados do Strava para IA.

O Strava pode impor limite de atletas e aprovação para aplicações de terceiros. Confira as regras da API e utilize seu aplicativo pessoal conforme a autorização concedida. O botão não sincroniza os dados continuamente; atualiza sob demanda. Para conectar outros usuários, avalie as exigências de privacidade, quotas e conformidade do Strava.

### Relógios

O caminho mais simples é vincular no Strava um relógio ou app que ofereça sincronização compatível (ex.: Garmin Connect, Apple Watch pelo app Strava, dependendo do dispositivo e das configurações). Depois consulte as atividades pelo botão Atualizar atividades.

A importação de GPX/TCX também funciona localmente. Ela importa a data, o nome quando presente e a duração entre horários, que pode incluir pausas. Revise os dados antes de salvar. Não importa frequência cardíaca, passos, rotas ou dados diretamente de Apple Health, Samsung Health, Garmin ou Fitbit. Integrações nativas dependem do dispositivo, autorização e APIs específicas.

## 5. Estrutura

```
docs/
  index.html           Interface do app
  style.css            Tema responsivo
  app.js               Calendário, registros, gráficos, OAuth e push (cliente)
  config.js            Parâmetros públicos
  manifest.webmanifest Configuração PWA
  sw.js                Cache do app, recepção de notificações
  icons/               Ícones
supabase/
  schema.sql           Tabelas, políticas RLS e função de lembretes
  cron.sql             Agendamento no banco
  config.toml          Configuração Edge Functions
  functions/
    strava/index.ts
    push-reminders/index.ts
.env.example           Modelo de variáveis privadas
.gitignore
```

**Validação:** os arquivos JavaScript e TypeScript foram verificados sintaticamente e foram realizados oito testes automatizados da lógica de registros, datas, validação e segurança de texto. A inspeção visual e os testes de interação em navegador não puderam ser realizados neste ambiente. O modo local é independente de credenciais. As integrações exigem publicação e testes reais com seu próprio projeto e contas. Não há dados de treino inventados; o painel inicia vazio e a semana modelo é opcional, editável e não é um plano de exercício individualizado.

## Referências oficiais

- GitHub Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- Supabase Edge Functions: https://supabase.com/docs/guides/functions
- Supabase Cron: https://supabase.com/docs/guides/functions/schedule-functions
- MDN Push API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- Strava OAuth: https://developers.strava.com/docs/authentication/
- Strava API: https://developers.strava.com/docs/reference/
- Strava webhooks: https://developers.strava.com/docs/webhooks/
