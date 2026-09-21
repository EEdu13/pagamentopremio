const express = require('express');
const cors = require('cors');
const sql = require('mssql');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Servir arquivos estáticos do frontend (build do Vite)
app.use(express.static(path.join(__dirname, '../dist')));

// Configuração do banco de dados Azure SQL
const dbConfig = {
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT) || 1433,
  options: {
    encrypt: true,
    trustServerCertificate: false
  }
};

// Pool de conexões
let pool;

async function getPool() {
  if (!pool) {
    pool = await sql.connect(dbConfig);
    console.log('✅ Conectado ao Azure SQL!');
  }
  return pool;
}

// Rota de teste
app.get('/', (req, res) => {
  res.json({ message: 'API do Sistema de Prêmios funcionando!' });
});

// Rota para verificar estrutura da tabela
app.get('/api/estrutura', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_NAME = 'PREMIO_PAGAMENTO'
      ORDER BY ORDINAL_POSITION
    `);
    res.json(result.recordset);
  } catch (error) {
    console.error('Erro:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rota para buscar valores únicos dos filtros
app.get('/api/filtros', async (req, res) => {
  try {
    const pool = await getPool();
    
    const empresas = await pool.request().query(`SELECT DISTINCT EMPRESA FROM PREMIO_PAGAMENTO WHERE EMPRESA IS NOT NULL ORDER BY EMPRESA`);
    const cnpjs = await pool.request().query(`SELECT DISTINCT CNPJ FROM PREMIO_PAGAMENTO WHERE CNPJ IS NOT NULL ORDER BY CNPJ`);
    const rcts = await pool.request().query(`SELECT DISTINCT RCT FROM PREMIO_PAGAMENTO WHERE RCT IS NOT NULL ORDER BY RCT`);
    const competencias = await pool.request().query(`SELECT DISTINCT COMPETENCIA FROM PREMIO_PAGAMENTO WHERE COMPETENCIA IS NOT NULL ORDER BY COMPETENCIA DESC`);
    const pagars = await pool.request().query(`SELECT DISTINCT PAGAR FROM PREMIO_PAGAMENTO WHERE PAGAR IS NOT NULL ORDER BY PAGAR`);
    const coordenadores = await pool.request().query(`SELECT DISTINCT COORDENADOR FROM PREMIO_PAGAMENTO WHERE COORDENADOR IS NOT NULL ORDER BY COORDENADOR`);
    
    res.json({
      empresas: empresas.recordset.map(r => r.EMPRESA),
      cnpjs: cnpjs.recordset.map(r => r.CNPJ),
      rcts: rcts.recordset.map(r => r.RCT),
      competencias: competencias.recordset.map(r => r.COMPETENCIA),
      pagars: pagars.recordset.map(r => r.PAGAR),
      coordenadores: coordenadores.recordset.map(r => r.COORDENADOR)
    });
  } catch (error) {
    console.error('Erro:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rota para buscar dados filtrados
app.get('/api/premio', async (req, res) => {
  try {
    const { empresa, cnpj, rct, competencia, pagar, coordenador } = req.query;
    
    // competencia pode ser string ou array (múltiplas seleções)
    const competencias = Array.isArray(competencia) ? competencia : (competencia ? [competencia] : []);
    
    if (!empresa || !cnpj || !rct || competencias.length === 0 || !pagar) {
      return res.status(400).json({ error: 'Todos os filtros são obrigatórios' });
    }
    
    const pool = await getPool();
    
    // Criar placeholders para as competências (IN clause)
    const competenciaParams = competencias.map((_, i) => `@competencia${i}`).join(', ');
    
    let query = `
      SELECT * FROM PREMIO_PAGAMENTO
      WHERE EMPRESA = @empresa
        AND CNPJ = @cnpj
        AND RCT = @rct
        AND COMPETENCIA IN (${competenciaParams})
        AND PAGAR = @pagar
    `;
    
    const request = pool.request()
      .input('empresa', sql.VarChar, empresa)
      .input('cnpj', sql.VarChar, cnpj)
      .input('rct', sql.VarChar, rct)
      .input('pagar', sql.VarChar, pagar);
    
    // Adicionar cada competência como parâmetro
    competencias.forEach((comp, i) => {
      request.input(`competencia${i}`, sql.VarChar, comp);
    });
    
    if (coordenador) {
      query += ` AND COORDENADOR = @coordenador`;
      request.input('coordenador', sql.VarChar, coordenador);
    }
    
    query += ` ORDER BY COLABORADOR, DATA`;
    
    const result = await request.query(query);
    
    res.json(result.recordset);
  } catch (error) {
    console.error('Erro:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rota para buscar sample de dados (para debug)
app.get('/api/sample', async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`SELECT TOP 10 * FROM PREMIO_PAGAMENTO`);
    res.json(result.recordset);
  } catch (error) {
    console.error('Erro:', error);
    res.status(500).json({ error: error.message });
  }
});

// Rota de login
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  
  // Lista de usuários válidos
  const validUsers = [
    { user: process.env.LOGIN_USER || 'paulo', pass: process.env.LOGIN_PASSWORD || 'paulo123' },
    { user: 'maikeli', pass: 'maikeli123' },
    { user: 'hevelyn', pass: 'hevelyn123' },
    { user: 'jessica', pass: 'larsil123' }
  ];
  
  const isValid = validUsers.some(u => u.user === username && u.pass === password);
  
  if (isValid) {
    res.json({ success: true, message: 'Login realizado com sucesso!' });
  } else {
    res.status(401).json({ success: false, message: 'Usuário ou senha inválidos' });
  }
});

// Todas as outras rotas servem o frontend (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
});
