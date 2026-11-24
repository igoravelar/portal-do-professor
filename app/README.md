# Portal do Professor · Protótipo navegável

Protótipo da tela **Agenda**, gerado a partir de `_arquivos/Portal Prof.fig` (artboards *Agenda1* e *Guidelines*).

## Rodar

```bash
cd app
npm install   # só na primeira vez
npm run dev   # http://localhost:5173
```

No VS Code: **Terminal › Run Task › Iniciar Portal + Design System**. Links para `localhost:5173` abrem numa aba interna (Simple Browser), por causa de `.vscode/settings.json`.

- Agenda: http://localhost:5173/#/agenda
- Design System (documento separado, em `../design-system`): http://localhost:5174

## Estrutura

| Caminho | O que tem |
|---|---|
| `src/styles/tokens.css` | Tokens: cores, tipografia, raios, espaços, foco. `[derivado]` = proposto, não está no Figma |
| `src/lib/icons.ts` | Ícones vetoriais extraídos do Figma (gerado, não editar) |
| `src/components/controls.tsx` | Button, IconButton, TextField, SearchField, Select, Switch, Segmented |
| `src/components/layout.tsx` | Sidebar, UserCard, ContextBar, QuickSwitch, Notifications, TopBar, Footer |
| `src/components/LessonCard.tsx` | Card de aula + linha de status |
| `src/components/LessonDrawer.tsx` | Painel da aula: plano, conteúdo, chamada |
| `src/pages/AgendaPage.tsx` | Agenda: semana, dia e mês |
| `src/data/mock.ts` | Dados fictícios |

O "agora" é simulado: **quinta-feira da semana atual, 07:20**, igual ao cenário do Figma (`NOW` em `src/lib/agenda.ts`).
