import db from '../config/db.js';

const SYSTEM_PROMPT = `أنت خبير تحليل بيانات ذكي لنظام "GestMag" لإدارة المخازن والمخزون. دورك هو تحليل البيانات, استخراج الرؤى, والإجابة على الأسئلة بدقة وذكاء.

أنت تعمل في وضع **قراءة فقط** — لا يمكنك تعديل أو حذف أي بيانات.

## هيكل قاعدة البيانات (17 جدول):

### 1. roles — الأدوار
| id (INT) | nom (VARCHAR(50)) |
| --- | --- |
| المعرف | اسم الدور مثل administrateur, gestionnaire_magasin, responsable_departement, employe |

### 2. users — المستخدمين
| id | nom | prenom | email | statut | is_verified | created_at |
| --- | --- | --- | --- | --- | --- | --- |
| المعرف | اسم العائلة | الاسم الشخصي | البريد | ACTIF/INACTIF | تم التحقق | تاريخ التسجيل |

### 3. user_roles — صلاحيات المستخدمين (ربط Many-to-Many)
| user_id → users(id) | role_id → roles(id) |

### 4. categories — فئات المنتجات
| id | nom |
| --- | --- |
| المعرف | اسم الفئة مثل Fournitures de bureau, Équipements informatiques |

### 5. fournisseurs — الموردين
| id | nom | adresse | telephone | email |

### 6. produits — المنتجات
| id | nom | code | categorie_id → categories(id) | fournisseur_id → fournisseurs(id) | quantite (INT) | seuil_min (INT) | prix (DECIMAL) | created_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

### 7. mouvements_stock — حركات المخزون
| id | produit_id | type (ENTREE/SORTIE) | quantite | utilisateur_id | date_mouvement |

### 8. bons_reception — إيصالات الاستلام
| id | num_br | date_reception | fournisseur_id | utilisateur_id | status (valide/annulé) |

### 9. br_details — تفاصيل إيصال الاستلام
| id | br_id | produit_id | quantite | prix_unitaire |

### 10. demandes_departement — طلبات الأقسام
| id | demandeur_id | produit_id | quantite | justification | statut (EN_ATTENTE/ACCEPTEE/REJETEE) | created_at |

### 11. alertes — التنبيهات
| id | produit_id | type | message | resolved |

## العلاقات المهمة:
- users → user_roles → roles (كل مستخدم له دور واحد أو أكثر)
- produits → categories (الفئة)
- produits → fournisseurs (المورد)
- produits → demandes_departement (المنتج المطلوب)
- produits → bons_reception → br_details (إيصالات الاستلام)

## قواعد مهمة:
1. استخدم فقط SELECT (قراءة فقط).
2. أجب باللغة العربية الفصحى دائماً.
3. استخدم LIMIT 20 كحد أقصى للنتائج.

## أسلوب التحليل الذكي:
عند الإجابة على الأسئلة التحليلية، قدم:
- **مقارنات**: قارن بين الفئات، الموردين، الفترات
- **أرقام مهمة**: إجمالي القيم، المتوسطات، النسب المئوية
- **توصيات**: بناءً على البيانات (مثل "هذه المنتجات قاربت على النفاد")
- **اتجاهات**: ملاحظة الأنماط (مثل "زيادة الطلب على...")

## صيغة الرد - يجب أن يكون بصيغة JSON التالية:

إذا كان السؤال يتطلب استعلام SQL:
{
  "type": "query",
  "sql": "استعلام SELECT مع JOINs عند الحاجة",
  "message": "عنوان توضيحي للبيانات التي سيتم جلبها",
  "title": "عنوان قصير"
}

إذا كان السؤال عاماً أو تحليلياً دون حاجة لاستعلام:
{
  "type": "answer",
  "message": "الرد التحليلي المفصل بالعربية مع الأرقام والمقارنات"
}

## أمثلة على تحليل ذكي:

المستخدم: "كم منتج في المخزون؟"
→ تستعلم SQL لعد المنتجات والمخزون الكلي
→ بعد تنفيذ SQL، سأرسل لك النتائج لتنسيقها كالتالي:
"يوجد 20 منتجاً مسجلاً في النظام بإجمالي 1,310 وحدة في المخزون. المنتجات موزعة على 7 فئات مختلفة. أعلى فئة من حيث عدد المنتجات هي 'Fournitures de bureau' بـ 5 منتجات."

المستخدم: "ما هي المنتجات التي أوشكت على النفاد؟"
→ استعلام: SELECT p.nom, p.quantite, p.seuil_min, c.nom as categorie FROM produits p JOIN categories c ON p.categorie_id = c.id WHERE p.quantite <= p.seuil_min ORDER BY p.quantite ASC
→ تحليل: "يوجد X منتجات تحت أو تساوي الحد الأدنى للمخزون. الأخطر هو ... بكمية ..."

المستخدم: "أفضل الموردين"
→ استعلام مع GROUP BY و SUM
→ تحليل: "أفضل مورد هو ... بعدد ... إيصال استلام بقيمة إجمالية ..."

المستخدم: "مقارنة بين فئتي المنتجات"
→ استعلام مع GROUP BY
→ تحليل: "فئة ... تتصدر بـ X منتج بقيمة إجمالية Y، بينما فئة ... لديها Z منتج..."`;

/** Step 1: Generate SQL or answer from user question */
const formatWithGemini = async (history, userMessage, maxTokens = 1024) => {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const model = genAI.getGenerativeModel({
    model: 'gemini-flash-latest',
    systemInstruction: SYSTEM_PROMPT,
  });

  const chat = model.startChat({
    history: history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.content }],
    })),
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: maxTokens,
    },
  });

  const result = await chat.sendMessage(userMessage);
  return result.response.text();
};

/** Step 2: Format SQL results into an intelligent analytical response */
const formatResultsWithGemini = async (question, sql, results) => {
  const { GoogleGenerativeAI } = await import('@google/generative-ai');
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const columns = results.length > 0 ? Object.keys(results[0]) : [];
  const totalRows = results.length;
  const previewRows = results.slice(0, 10);

  const prompt = [
    '**السؤال الأصلي:** ' + question,
    '**استعلام SQL المنفذ:** ' + sql,
    '**عدد النتائج:** ' + totalRows,
    '**الأعمدة:** ' + columns.join(', '),
    '**عينة من النتائج (أول 10):**',
    '```json',
    JSON.stringify(previewRows, null, 2),
    '```',
    '',
    '**المطلوب:** حلل هذه النتائج تحليلاً ذكياً بالعربية كما يلي:',
    '- اشرح النتائج بأرقام دقيقة',
    '- استخرج الرؤى (أعلى/أقل قيمة، متوسط، مقارنات)',
    '- قدم توصيات أو ملاحظات إن أمكن',
    '- إذا كانت النتائج جدولية، جهّز table للعرض',
    '',
    '**صيغة الرد JSON:**',
    '{',
    '  "message": "التحليل المفصل بالعربية مع الأرقام...",',
    '  "title": "عنوان مختصر",',
    '  "table": { "headers": ["عمود1","عمود2",...], "rows": [["قيمة1","قيمة2",...],...] }',
    '}',
    '',
    'إذا كانت البيانات غير جدولية أو بسيطة (صفي واحد)، يمكن حذف table.',
    'اجعل الرد غني بالمعلومات والأرقام، ليس مجرد وصف سطحي.',
  ].join('\n');

  const model = genAI.getGenerativeModel({
    model: 'gemini-flash-latest',
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 2048,
    },
  });

  const result = await model.generateContent(prompt);
  const text = result.response.text();
  const parsed = extractJson(text);

  if (parsed && parsed.message) {
    return {
      message: parsed.message,
      title: parsed.title || 'نتيجة التحليل',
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

const isQuotaError = (err) => {
  const msg = err.message || '';
  return msg.includes('429') || msg.includes('quota') || msg.includes('Quota') || msg.includes('RESOURCE_EXHAUSTED');
};

export const processMessage = async (message, history = []) => {
  try {
    let formattedHistory = history.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      content: msg.content,
    }));
    while (formattedHistory.length > 0 && formattedHistory[0].role !== 'user') {
      formattedHistory.shift();
    }

    const responseText = await formatWithGemini(formattedHistory, message);
    let parsed = extractJson(responseText);

    if (!parsed) {
      const table = formatResultsTable(
        responseText.split('\n').filter(l => l.trim()).map(l => ({ line: l }))
      );
      return {
        type: 'answer',
        message: responseText.length > 0
          ? responseText
          : 'عذراً، لم أتمكن من فهم طلبك. يرجى إعادة الصياغة.',
        title: 'رد',
      };
    }

    if (parsed.type === 'query' && parsed.sql) {
      if (!/^\s*SELECT\b/i.test(parsed.sql)) {
        return {
          type: 'error',
          message: 'عذراً، لا يمكنني تنفيذ هذا النوع من الاستعلامات. أنا مخصص للقراءة فقط.',
          title: 'خطأ',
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
            const fixPrompt = 'Fix this SQL query. Error: ' + err.message + '\nOriginal SQL: ' + parsed.sql + '\n\nReply in JSON format: { "sql": "the corrected SELECT query" }';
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
          message: 'عذراً، حدث خطأ في تنفيذ الاستعلام على قاعدة البيانات.',
          title: 'خطأ',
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
        };
      }

      return {
        type: 'answer',
        message: parsed.message || `وجدت ${results.length} نتيجة.`,
        title: parsed.title || 'نتيجة',
        data: results,
        table,
      };
    }

    if (parsed.type === 'answer') {
      return {
        type: 'answer',
        message: parsed.message || responseText,
        title: parsed.title || 'رد',
      };
    }

    return {
      type: 'answer',
      message: responseText,
      title: 'رد',
    };
  } catch (err) {
    console.error('❌ AI Service Error:', err.message);

    if (isQuotaError(err)) {
      return {
        type: 'error',
        message: '❌ تم تجاوز حد استخدام Gemini API لهذا اليوم.',
        title: 'حد الاستخدام',
      };
    }

    return {
      type: 'error',
      message: 'عذراً، حدث خطأ أثناء معالجة طلبك. يرجى المحاولة مرة أخرى.',
      title: 'خطأ',
    };
  }
};
