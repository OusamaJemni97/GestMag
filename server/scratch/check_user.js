import mysql from 'mysql2/promise';

async function checkUser() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'gestion_magasin_rbac'
    });

    const [users] = await connection.execute('SELECT email, statut FROM users WHERE email = ?', ['admin@iset.tn']);
    console.log('--- USER CHECK ---');
    console.log(users);

    await connection.end();
}

checkUser().catch(console.error);
