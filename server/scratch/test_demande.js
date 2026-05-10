import mysql from 'mysql2/promise';

async function test() {
    const conn = await mysql.createConnection({
        host: 'localhost', user: 'root', password: '', database: 'gestion_magasin_rbac'
    });

    // 1. Vérifier le rôle
    const [roles] = await conn.execute("SELECT * FROM roles WHERE nom = 'responsable_departement'");
    console.log('Rôle:', roles);

    // 2. Vérifier l'utilisateur
    const [users] = await conn.execute("SELECT id, nom, prenom, email FROM users WHERE email = 'responsable@gestmag.tn'");
    console.log('Utilisateur:', users);

    if (users.length > 0) {
        const [userRoles] = await conn.execute(
            "SELECT r.nom FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ?",
            [users[0].id]
        );
        console.log('Rôles utilisateur:', userRoles.map(r => r.nom));

        // 3. Vérifier les produits existants
        const [prods] = await conn.execute('SELECT id, nom, quantite FROM produits LIMIT 5');
        console.log('Produits disponibles:', prods);
    }

    await conn.end();
    console.log('✅ Test terminé');
}

test().catch(err => {
    console.error('❌ Erreur:', err);
    process.exit(1);
});
