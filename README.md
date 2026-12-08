# 💰 Minhas Finanças

App simples de controle financeiro pessoal que roda no navegador do celular e pode ser **instalado na tela inicial do iPhone ou Android** (PWA). Sem App Store, sem servidor e sem mensalidade.

## O que ele faz

- **Lançamentos:** registre gastos e receitas com valor, onde/descrição, categoria, data e forma de pagamento.
- **Dividendos por investimento:** ao lançar um dividendo, escolha de qual investimento veio; ele entra no rendimento, não no valor aplicado.
- **Meta de investimento:** defina quanto das receitas (ex.: 30–35% de salário + dividendos) quer investir; registre os aportes e acompanhe o progresso do mês e do ano.
- **Compras parceladas:** no crédito, informe o valor total e o número de parcelas; o app lança uma parcela por mês e mostra quanto já está comprometido nos próximos meses.
- **Visão geral do mês:** receitas, gastos, saldo, gráfico de para onde foi o dinheiro, média diária e comparação com o mês anterior.
- **Investimentos:** cadastre cada aplicação (CDB, Tesouro, ações...) com valor aplicado e saldo atual; veja o total, o rendimento e a distribuição.
- **Backup automático** num repositório **privado** do seu GitHub (opcional), além de backup manual em arquivo e exportação para planilha (.csv).
- Funciona **offline** e tem modo escuro automático.

Os dados ficam no seu aparelho. Ninguém além de você tem acesso.

## Como usar

1. Abra o endereço do app no **Safari** (iPhone) ou Chrome (Android).
2. iPhone: toque em **Compartilhar → Adicionar à Tela de Início**.
3. Pronto: abra pelo ícone e comece a registrar.

### Ligar o backup automático (recomendado)

1. Crie um repositório **privado** vazio no GitHub, por exemplo `financas-dados`.
2. Crie uma chave em <https://github.com/settings/personal-access-tokens/new> (Fine-grained token):
   - *Repository access*: **Only select repositories** → escolha `financas-dados`.
   - *Permissions → Repository permissions → Contents*: **Read and write**.
3. No app, vá em **Ajustes → Ligar backup no GitHub**, informe seu usuário, o repositório e cole a chave.

A cada alteração o app salva `dados/financas.json` nesse repositório. Em um celular novo, basta instalar o app e conectar de novo que os dados voltam.

## Usar a sua própria cópia

Faça um *fork* deste repositório e ative o **GitHub Pages** (Settings → Pages → Branch `main`, pasta `/root`). Seu app fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

## Tecnologia

HTML, CSS e JavaScript puros, sem dependências nem etapa de build. Arquivos principais: `index.html`, `app.js`, `styles.css`, `sw.js` (offline) e `manifest.webmanifest`.

Ao publicar uma versão nova, aumente o número de `CACHE` em `sw.js` para os celulares baixarem a atualização.

## Licença

MIT
