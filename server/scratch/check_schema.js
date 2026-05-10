import mysql from 'mysql2/promise';

async function checkSchema() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'gestion_magasin_rbac'
    });

    const [cols] = await connection.execute('DESCRIBE users');
    console.log(cols);

    await connection.end();
}

checkSchema().catch(console.error);
