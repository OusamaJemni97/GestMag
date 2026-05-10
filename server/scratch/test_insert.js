import mysql from 'mysql2/promise';

const conn = await mysql.createConnection({
    host: 'localhost', user: 'root', password: '', database: 'gestion_magasin_rbac'
});

try {
    const [tables] = await conn.execute("SHOW TABLES LIKE 'demandes_departement'");
    console.log('Table demandes_departement exists:', tables.length > 0);

    if (tables.length > 0) {
        const [desc] = await conn.execute('DESCRIBE demandes_departement');
        console.log('Columns:', desc.map(c => c.Field).join(', '));

        const [result] = await conn.execute(
            'INSERT INTO demandes_departement (demandeur_id, produit_id, quantite, justification) VALUES (?,?,?,?)',
            [9, 1, 3, 'Test direct']
        );
        console.log('Direct insert OK, id:', result.insertId);

        await conn.execute('DELETE FROM demandes_departement WHERE id = ?', [result.insertId]);
        console.log('Cleanup OK');
    }
} catch (e) {
    console.error('Error:', e.message);
} finally {
    await conn.end();
}
