import mysql from 'mysql2/promise';

async function checkData() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'gestion_magasin_rbac'
    });

    const [prods] = await connection.execute('SELECT id, nom, categorie_id, quantite FROM produits LIMIT 5');
    const [cats] = await connection.execute('SELECT id, nom FROM categories LIMIT 5');

    console.log('--- PRODUCTS ---');
    console.log(JSON.stringify(prods, null, 2));
    console.log('--- CATEGORIES ---');
    console.log(JSON.stringify(cats, null, 2));

    await connection.end();
}

checkData().catch(console.error);
