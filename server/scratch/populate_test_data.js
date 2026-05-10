import mysql from 'mysql2/promise';

async function populate() {
    const connection = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: '',
        database: 'gestion_magasin_rbac'
    });

    console.log('--- Cleaning up old data (optional) ---');
    // We won't delete everything, just ensure we have categories and suppliers

    const categories = [
        ['Électronique', 'إلكترونيات'],
        ['Informatique', 'إعلام آلية'],
        ['Mobilier', 'أثاث'],
        ['Fournitures de Bureau', 'أدوات مكتبية'],
        ['Équipement Labo', 'معدات مخبرية']
    ];

    for (const [nom, nom_ar] of categories) {
        await connection.execute('INSERT IGNORE INTO categories (nom) VALUES (?)', [`${nom} (${nom_ar})`]);
    }

    const suppliers = [
        ['Tunisie Tech', 'tunisietech@example.com', '71000111'],
        ['Global IT', 'contact@globalit.tn', '71222333'],
        ['Bureau Pro', 'sales@bureaupro.tn', '71444555']
    ];

    for (const [nom, email, tel] of suppliers) {
        await connection.execute('INSERT IGNORE INTO fournisseurs (nom, email, telephone) VALUES (?, ?, ?)', [nom, email, tel]);
    }

    // Get category IDs
    const [catRows] = await connection.execute('SELECT id, nom FROM categories');
    const catMap = {};
    catRows.forEach(c => {
        if (c.nom.includes('Électronique')) catMap.elec = c.id;
        if (c.nom.includes('Informatique')) catMap.info = c.id;
        if (c.nom.includes('Mobilier')) catMap.mob = c.id;
        if (c.nom.includes('Bureau')) catMap.bur = c.id;
        if (c.nom.includes('Labo')) catMap.lab = c.id;
    });

    const testProducts = [
        // RUPTURE (< minimal)
        ['Oscilloscope Pro', catMap.elec, 5, 10], // Qty 5, Min 10
        ['Multimètre Digital', catMap.elec, 2, 8],  // Qty 2, Min 8
        ['Souris Optique', catMap.info, 0, 5],    // Qty 0, Min 5

        // STOCK BAS (minimal to 3*minimal)
        ['Laptop Dell i7', catMap.info, 12, 10],   // Qty 12 (Min 10, 3*Min 30) -> Low
        ['Clavier Mécanique', catMap.info, 15, 10], // Qty 15 (Min 10, 3*Min 30) -> Low
        ['Chaise Ergonomique', catMap.mob, 25, 10], // Qty 25 (Min 10, 3*Min 30) -> Low

        // EN STOCK (> 3*minimal)
        ['Câble HDMI 2m', catMap.info, 100, 10],   // Qty 100 (3*Min 30) -> OK
        ['Ramette Papier A4', catMap.bur, 200, 20], // Qty 200 (3*Min 60) -> OK
        ['Stylo Bleu (Boite)', catMap.bur, 50, 5],  // Qty 50 (3*Min 15) -> OK
        ['Microscope Binoculaire', catMap.lab, 40, 5] // Qty 40 (3*Min 15) -> OK
    ];

    console.log('--- Inserting test products ---');
    for (const [nom, catId, qty, min] of testProducts) {
        if (!catId) continue;
        const code = 'PRD-' + Math.random().toString(36).substring(2, 7).toUpperCase();
        await connection.execute(
            'INSERT INTO produits (nom, categorie_id, quantite, seuil_min, code, prix) VALUES (?, ?, ?, ?, ?, 0)',
            [nom, catId, qty, min, code]
        );
    }

    console.log('✅ Population complete!');
    await connection.end();
}

populate().catch(console.error);
