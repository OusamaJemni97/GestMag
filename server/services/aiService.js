import db from '../config/db.js';

const GROQ_API = 'https://api.groq.com/openai/v1/chat/completions';

const SYSTEM_PROMPT = `Tu es un expert en analyse de données pour le système "GestMag" de gestion de stock et d'inventaire. Ton rôle est d'analyser les données, d'extraire des insights et de répondre aux questions avec précision et intelligence.

Tu travailles en mode **lecture seule** — tu ne peux ni modifier ni supprimer aucune donnée.

## Structure de la base de données (17 tables):

### 1. roles — Rôles
| id (INT) | nom (VARCHAR(50)) |
|---|---|
| Identifiant | Nom du rôle : administrateur, gestionnaire_magasin, responsable_departement, employe |

### 2. users — Utilisateurs
| id | nom | prenom | email | statut | is_verified | created_at |
|---|---|---|---|---|---|---|
| Identifiant | Nom | Prénom | Email | ACTIF/INACTIF | Vérifié | Date d'inscription |

### 3. user_roles — Permissions (relation Many-to-Many)
| user_id → users(id) | role_id → roles(id) |

### 4. categories — Catégories de produits
| id | nom |
|---|---|
| Identifiant | Nom (ex: Fournitures de bureau, Équipements informatiques) |

### 5. fournisseurs — Fournisseurs
| id | nom | adresse | telephone | email |

### 6. produits — Produits
| id | nom | code | categorie_id → categories(id) | fournisseur_id → fournisseurs(id) | quantite (INT) | seuil_min (INT) | prix (DECIMAL) | created_at |
|---|---|---|---|---|---|---|---|---|

### 7. mouvements_stock — Mouvements de stock
| id | produit_id | type (ENTREE/SORTIE) | quantite | utilisateur_id | date_mouvement |

### 8. bons_reception — Bons de réception
| id | num_br | date_reception | fournisseur_id | utilisateur_id | status (valide/annulé) |

### 9. br_details — Détails du bon de réception
| id | br_id | produit_id | quantite | prix_unitaire |

### 10. demandes_departement — Demandes de service
| id | demandeur_id | produit_id | quantite | justification | statut (EN_ATTENTE/ACCEPTEE/REJETEE) | created_at |

### 11. alertes — Alertes
| id | produit_id | type | message | resolved |

## Relations importantes:
- users → user_roles → roles (chaque utilisateur a un ou plusieurs rôles)
- produits → categories (catégorie)
- produits → fournisseurs (fournisseur)
- produits → demandes_departement (produit demandé)
- produits → bons_reception → br_details (bons de réception)

## Règles importantes:
1. Utilise uniquement SELECT (lecture seule).
2. Réponds toujours en français.
3. Limite les résultats à 20 avec LIMIT.

## Style d'analyse intelligente:
Quand tu réponds à des questions analytiques, fournis :
- **Comparaisons** : compare les catégories, fournisseurs, périodes
- **Chiffres clés** : totaux, moyennes, pourcentages
- **Recommandations** : basées sur les données (ex: "ces produits sont bientôt en rupture")
- **Tendances** : observe les patterns (ex: "augmentation de la demande pour...")

## Format de réponse - doit être en JSON :

Si la question nécessite une requête SQL :
{
  "type": "query",
  "sql": "requête SELECT avec JOINs si nécessaire",
  "message": "titre explicatif des données à récupérer",
  "title": "titre court"
}

Si la question est générale ou analytique sans besoin de requête :
{
  "type": "answer",
  "message": "réponse analytique détaillée en français avec chiffres et comparaisons"
}

## Exemples d'analyse intelligente:

Utilisateur : "Combien de produits en stock ?"
→ Tu génères une requête SQL pour compter les produits et le stock total
→ Après exécution du SQL, je t'enverrai les résultats pour les formater ainsi :
"Il y a 20 produits enregistrés dans le système pour un total de 1 310 unités en stock. Les produits sont répartis dans 7 catégories différentes. La catégorie avec le plus de produits est 'Fournitures de bureau' avec 5 produits."

Utilisateur : "Quels sont les produits presque en rupture ?"
→ Requête : SELECT p.nom, p.quantite, p.seuil_min, c.nom as categorie FROM produits p JOIN categories c ON p.categorie_id = c.id WHERE p.quantite <= p.seuil_min ORDER BY p.quantite ASC
→ Analyse : "Il y a X produits sous ou égaux au seuil minimum. Le plus critique est ... avec une quantité de ..."

Utilisateur : "Meilleurs fournisseurs"
→ Requête avec GROUP BY et SUM
→ Analyse : "Le meilleur fournisseur est ... avec ... bons de réception pour une valeur totale de ..."

Utilisateur : "Comparaison entre deux catégories de produits"
→ Requête avec GROUP BY
→ Analyse : "La catégorie ... domine avec X produits pour une valeur totale de Y, tandis que la catégorie ... a Z produits..."`;

/** Appel à l'API Groq (compatible OpenAI) */
const groqChat = async (messages, maxTokens = 1024, temperature = 0.2) => {
  const response = await fetch(GROQ_API, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages,
      max_tokens: maxTokens,
      temperature,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`Groq API ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
};

/** Step 1: Générer SQL ou réponse à partir de la question */
const formatWithGemini = async (history, userMessage, maxTokens = 1024) => {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history.map(msg => ({ role: msg.role, content: msg.content })),
    { role: 'user', content: userMessage },
  ];
  return await groqChat(messages, maxTokens);
};

/** Step 2: Formater les résultats SQL en réponse analytique */
const formatResultsWithGemini = async (question, sql, results) => {
  const columns = results.length > 0 ? Object.keys(results[0]) : [];
  const totalRows = results.length;
  const previewRows = results.slice(0, 10);

  const prompt = [
    '**Question originale :** ' + question,
    '**Requête SQL exécutée :** ' + sql,
    '**Nombre de résultats :** ' + totalRows,
    '**Colonnes :** ' + columns.join(', '),
    '**Échantillon des résultats (10 premiers) :**',
    '```json',
    JSON.stringify(previewRows, null, 2),
    '```',
    '',
    '**Demande :** Analyse ces résultats de manière intelligente en français :',
    '- Explique les résultats avec des chiffres précis',
    '- Extrais les insights (valeur max/min, moyenne, comparaisons)',
    '- Donne des recommandations ou remarques si possible',
    '- Si les résultats sont tabulaires, prépare un tableau pour l\'affichage',
    '',
    '**Format de réponse JSON :**',
    '{',
    '  "message": "analyse détaillée en français avec les chiffres...",',
    '  "title": "titre court",',
    '  "table": { "headers": ["colonne1","colonne2",...], "rows": [["valeur1","valeur2",...],...] }',
    '}',
    '',
    'Si les données ne sont pas tabulaires ou sont simples (une seule ligne), tu peux omettre table.',
    'Rends la réponse riche en informations et en chiffres, pas une simple description superficielle.',
  ].join('\n');

  const messages = [
    { role: 'system', content: 'Tu es un analyste de données expert. Réponds en français.' },
    { role: 'user', content: prompt },
  ];

  const text = await groqChat(messages, 2048, 0.3);
  const parsed = extractJson(text);

  if (parsed && parsed.message) {
    return {
      message: parsed.message,
      title: parsed.title || 'Résultat de l\'analyse',
      table: parsed.table || null,
    };
  }

  return null;
};

const extractJson = (text) => {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

const executeQuery = (sql) => {
  return new Promise((resolve, reject) => {
    db.query(sql, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const formatResultsTable = (results) => {
  if (!results || results.length === 0) return null;
  const headers = Object.keys(results[0]);
  const rows = results.map(r => headers.map(h => String(r[h] ?? '')).slice(0, 6));
  return { headers: headers.slice(0, 6), rows };
};

const getContextSuggestions = (context) => {
  if (context && CONTEXT_SUGGESTIONS[context]) {
    return CONTEXT_SUGGESTIONS[context];
  }
  return CONTEXT_SUGGESTIONS.Dashboard;
};

const isRateLimitError = (err) => {
  const msg = err.message || '';
  return msg.includes('429') || msg.includes('rate') || msg.includes('Rate') || msg.includes('limit') || msg.includes('Limit') || msg.includes('RESOURCE_EXHAUSTED');
};

const CONTEXT_SUGGESTIONS = {
  Dashboard: [
    'Analyse complète du système',
    'Produits proches de la rupture',
    'Nombre d\'utilisateurs actifs',
    'Prévisions de demande pour le mois prochain',
    'Top 5 des produits les plus demandés',
  ],
  Produits: [
    'Produits sous le seuil minimum',
    'Nombre de produits par catégorie',
    'Valeur totale du stock',
    'Meilleurs produits par quantité',
    'Produits en rupture de stock',
  ],
  Demandes: [
    'Demandes en attente',
    'Demandes acceptées ce mois-ci',
    'Produits les plus demandés par département',
    'Taux d\'approbation des demandes',
    'Dernières 10 demandes',
  ],
  Remise: [
    'Nombre de livraisons aujourd\'hui',
    'Dernières 10 remises',
    'Remises par produit',
    'Utilisateurs avec le plus de remises',
  ],
  Utilisateurs: [
    'Nombre d\'utilisateurs actifs',
    'Utilisateurs inscrits ce mois-ci',
    'Répartition des utilisateurs par rôle',
    'Derniers utilisateurs inscrits',
  ],
  ['Bons de Réception']: [
    'Derniers 5 bons de réception',
    'Total des quantités reçues ce mois-ci',
    'Meilleurs fournisseurs par nombre de bons',
    'Bons par fournisseur',
  ],
};

export const processMessage = async (message, history = [], context = null) => {
  try {
    let contextualMessage = message;
    if (context && context !== 'Dashboard') {
      contextualMessage = `[L'utilisateur est sur la page "${context}"] ${message}`;
    }
    if (context === 'Dashboard' && message === '__AUTO_ANALYZE__') {
      contextualMessage = 'Donne-moi une analyse complète du système incluant : statistiques générales (nombre de produits, utilisateurs, fournisseurs, demandes), les produits sous le seuil minimum, les prévisions de demande pour le mois prochain basées sur les mouvements de stock précédents, et des conseils proactifs pour éviter les ruptures de stock ou la pression des demandes. Fournis une analyse intelligente avec des chiffres et des recommandations.';
    }

    let formattedHistory = history.map(msg => ({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    }));
    while (formattedHistory.length > 0 && formattedHistory[0].role !== 'user') {
      formattedHistory.shift();
    }

    const responseText = await formatWithGemini(formattedHistory, contextualMessage);
    let parsed = extractJson(responseText);

    if (!parsed) {
      const table = formatResultsTable(
        responseText.split('\n').filter(l => l.trim()).map(l => ({ line: l }))
      );
      return {
        type: 'answer',
        message: responseText.length > 0
          ? responseText
          : 'Désolé, je n\'ai pas pu comprendre votre demande. Veuillez reformuler.',
        title: 'Réponse',
        suggestions: getContextSuggestions(context),
      };
    }

    if (parsed.type === 'query' && parsed.sql) {
      if (!/^\s*SELECT\b/i.test(parsed.sql)) {
        return {
          type: 'error',
          message: 'Désolé, je ne peux exécuter que des requêtes SELECT (lecture seule).',
          title: 'Erreur',
        };
      }

      let results;
      let lastError;

      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          results = await executeQuery(parsed.sql);
          lastError = null;
          break;
        } catch (err) {
          lastError = err.message;
          if (attempt < 2) {
            const fixPrompt = 'Corrige cette requête SQL. Erreur : ' + err.message + '\nSQL original : ' + parsed.sql + '\n\nRéponds en JSON : { "sql": "la requête SELECT corrigée" }';
            const fixResponse = await formatWithGemini(formattedHistory, fixPrompt, 512);
            const fixParsed = extractJson(fixResponse);
            if (fixParsed && fixParsed.sql && /^\s*SELECT\b/i.test(fixParsed.sql)) {
              parsed.sql = fixParsed.sql;
            }
          }
        }
      }

      if (lastError) {
        return {
          type: 'error',
          message: 'Désolé, une erreur est survenue lors de l\'exécution de la requête sur la base de données.',
          title: 'Erreur',
        };
      }

      const formatted = await formatResultsWithGemini(message, parsed.sql, results);
      const table = formatResultsTable(results);

      if (formatted) {
        return {
          type: 'answer',
          message: formatted.message,
          title: formatted.title,
          data: results,
          table: formatted.table || table,
          suggestions: getContextSuggestions(context),
        };
      }

      return {
        type: 'answer',
        message: parsed.message || `${results.length} résultat(s) trouvé(s).`,
        title: parsed.title || 'Résultat',
        data: results,
        table,
        suggestions: getContextSuggestions(context),
      };
    }

    if (parsed.type === 'answer') {
      return {
        type: 'answer',
        message: parsed.message || responseText,
        title: parsed.title || 'Réponse',
        suggestions: getContextSuggestions(context),
      };
    }

    return {
      type: 'answer',
      message: responseText,
      title: 'Réponse',
      suggestions: getContextSuggestions(context),
    };
  } catch (err) {
    console.error('❌ AI Service Error:', err.message);

    if (isRateLimitError(err)) {
      return {
        type: 'error',
        message: '❌ Limite de taux atteinte pour l\'API. Veuillez réessayer dans quelques instants.',
        title: 'Limite atteinte',
      };
    }

    return {
      type: 'error',
      message: 'Désolé, une erreur est survenue lors du traitement de votre demande. Veuillez réessayer.',
      title: 'Erreur',
    };
  }
};
