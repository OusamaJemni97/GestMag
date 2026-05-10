import mysql from 'mysql2/promise';

async function listTables() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'gestion_magasin_rbac'
    });

    const [tables] = await connection.execute('SHOW TABLES');
    console.log(tables);

    await connection.end();
}

listTables().catch(console.error);
