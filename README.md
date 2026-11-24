# Portal do Professor · Protótipo

Protótipo navegável do redesign do Portal do Professor (Centi) e o Design System dele.

| Pasta | O que é | Local | Publicado |
|---|---|---|---|
| `app/` | Portal do Professor (tela Agenda) | http://localhost:5173 | `/` |
| `design-system/` | Documento do Design System (usa os componentes reais de `app/src`) | http://localhost:5174 | `/design-system/` |

## Rodar localmente

```bash
npm run install:all
npm run dev --prefix app            # Portal
npm run dev --prefix design-system  # Design System
```

No VS Code: **Terminal › Run Task › Iniciar Portal + Design System**.

## Publicação

O Vercel está ligado a este repositório: cada push na `main` publica de novo.
`npm run build` gera `dist/` com o Portal na raiz e o Design System em `dist/design-system/`.

A pasta `_arquivos/` (arquivo do Figma e telas do portal atual) não vai para o repositório.
