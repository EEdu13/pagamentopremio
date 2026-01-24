# Sistema de Relatórios de Prêmio de Produtividade

Sistema para geração de relatórios de prêmio de produtividade conectado ao Azure SQL.

## Arquitetura

- **Frontend**: React + Vite + Tailwind CSS (hospedado no Netlify)
- **Backend**: Express.js + mssql (hospedado no Railway)
- **Banco de Dados**: Azure SQL Server

## Estrutura do Projeto

```
SITEPREMIO/
├── src/                    # Frontend React
│   ├── App.jsx            # Componente principal
│   └── main.jsx           # Entry point
├── public/
│   └── logo_larsil.png    # Logo da empresa
├── server/                 # Backend Express
│   ├── index.js           # API endpoints
│   ├── package.json
│   ├── .env               # Credenciais Azure SQL (NÃO COMMITAR)
│   └── .gitignore
├── package.json           # Dependências frontend
└── .env.example           # Exemplo de variáveis de ambiente
```

## Desenvolvimento Local

### 1. Backend (Terminal 1)

```bash
cd server
npm install
npm run dev
```

O servidor rodará em `http://localhost:3001`

### 2. Frontend (Terminal 2)

```bash
npm install
npm run dev
```

O frontend rodará em `http://localhost:5173`

## Endpoints da API

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/` | Status da API |
| GET | `/api/estrutura` | Estrutura da tabela PREMIO_PAGAMENTO |
| GET | `/api/filtros` | Valores únicos para dropdowns |
| GET | `/api/premio` | Dados filtrados (requer query params) |
| GET | `/api/sample` | Amostra de 10 registros |

### Parâmetros de /api/premio

- `empresa` (obrigatório)
- `cnpj` (obrigatório)
- `rct` (obrigatório)
- `competencia` (obrigatório)
- `pagar` (obrigatório)

## Deploy

### Backend no Railway

1. Crie um projeto no Railway
2. Conecte o repositório (pasta `server`)
3. Configure variáveis de ambiente:
   - `DB_SERVER`
   - `DB_DATABASE`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_PORT`
   - `PORT` (Railway define automaticamente)

### Frontend no Netlify

1. Conecte o repositório
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Configure variável de ambiente:
   - `VITE_API_URL` = URL do Railway (ex: https://seu-app.railway.app)

## Variáveis de Ambiente

### Backend (.env)

```env
DB_SERVER=alrflorestal.database.windows.net
DB_DATABASE=Tabela_teste
DB_USER=sqladmin
DB_PASSWORD=SenhaForte123!
DB_PORT=1433
PORT=3001
```

### Frontend (.env)

```env
VITE_API_URL=http://localhost:3001
```

## Tabela PREMIO_PAGAMENTO

Colunas principais:
- `COMPETENCIA` - Período (ex: 2025/12)
- `EMPRESA` - Nome da empresa
- `CNPJ` - CNPJ da empresa
- `RCT` - Tipo RCT (Sim/Não)
- `PAGAR` - Tipo de pagamento (FOLHA, etc)
- `CPF` - CPF do colaborador
- `COLABORADOR` - Nome do colaborador
- `MATRICULA` - Matrícula do colaborador
- `CARGO` - Cargo do colaborador
- `PROJETO` - Código do projeto
- `SERVICO` - Descrição da atividade
- `MOD` - Modalidade
- `CLASSE_CALCULO` - Classe do cálculo
- `META_GATILHO` - Meta gatilho
- `ARREMATE` - Arremate
- `TARIFA` - Valor da tarifa
- `QTDE_PGTO` - Quantidade
- `TOTAL` - Valor total
