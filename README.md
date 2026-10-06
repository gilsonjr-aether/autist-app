# Caminho Azul 💙

PWA para mães de crianças autistas organizarem o cuidado diário. Funciona offline e guarda os dados **somente no aparelho** (localStorage).

## MVP (conforme o estudo no Notion)
- **Agenda**: terapias, consultas, escola e lembretes de remédios prescritos.
- **Diário rápido**: humor, crise (com gatilho), sono e alimentação em poucos toques.
- **Resumo semanal**: tela pronta para imprimir ou salvar em PDF e levar à equipe de saúde.
- **Guia de direitos**: Lei Berenice Piana, CIPTEA, BPC, plano de saúde e escola.

## Princípios
O app não diagnostica nem recomenda medicação. Dados sensíveis (LGPD): nada é enviado a servidor. O conteúdo do guia de direitos precisa de revisão profissional antes do lançamento.

## Rodar
```
python3 -m http.server 8000   # abrir http://localhost:8000
```
Sem build. Para instalar no celular, hospede em HTTPS e use "Adicionar à tela inicial".

## Próximos passos (V2)
Notificações de lembrete, rotina visual com cartões, compartilhar com pai/avós/terapeutas (exige conta e backend com criptografia), ícones PNG.
