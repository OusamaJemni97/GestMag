import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

export function generateMovementsPDF(movements, filters = {}) {
  const doc = new PDFDocument({ layout: 'landscape', margin: 30, size: 'A4' });

  doc.fontSize(16).font('Helvetica-Bold');
  doc.text('Rapport des Mouvements de Stock', { align: 'center' });
  doc.moveDown(0.5);

  doc.fontSize(9).font('Helvetica');
  doc.fillColor('#666666');
  if (filters.type) doc.text(`Type: ${filters.type === 'ENTREE' ? 'Entrée' : 'Sortie'}`);
  if (filters.date_from) doc.text(`Du: ${filters.date_from}`);
  if (filters.date_to) doc.text(`Au: ${filters.date_to}`);
  doc.text(`Total: ${movements.length} mouvement(s)`);
  doc.fillColor('#000000');
  doc.moveDown(1);

  const tableTop = doc.y;
  const colWidths = [80, 180, 60, 60, 100];
  const headers = ['Date', 'Produit', 'Type', 'Quantité', 'Utilisateur'];
  const rows = movements.map(m => [
    new Date(m.date_mouvement).toLocaleString('fr-FR'),
    m.prod_nom,
    m.type === 'ENTREE' ? 'Entrée' : 'Sortie',
    String(m.quantite),
    m.user_nom,
  ]);

  const rowHeight = 16;
  const headerHeight = 20;

  function drawHeader() {
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
    let x = 30;
    headers.forEach((h, i) => {
      doc.rect(x, tableTop, colWidths[i], headerHeight).fill('#7c3aed');
      doc.fillColor('#ffffff').text(h, x + 4, tableTop + 5, {
        width: colWidths[i] - 8,
        align: 'left',
      });
      x += colWidths[i];
    });
  }

  function drawRows() {
    doc.font('Helvetica').fontSize(8);
    let y = tableTop + headerHeight;
    rows.forEach((row, ri) => {
      if (y + rowHeight > doc.page.height - 40) {
        doc.addPage();
        y = 40;
      }

      const bgColor = ri % 2 === 0 ? '#f8f8fc' : '#ffffff';
      doc.fillColor(bgColor);
      let x = 30;
      colWidths.forEach((w) => {
        doc.rect(x, y, w, rowHeight).fill(bgColor);
        x += w;
      });

      doc.fillColor('#333333');
      x = 30;
      row.forEach((cell, ci) => {
        doc.text(cell, x + 4, y + 4, {
          width: colWidths[ci] - 8,
          align: ci === 3 ? 'center' : 'left',
        });
        x += colWidths[ci];
      });

      y += rowHeight;
    });
  }

  drawHeader();
  drawRows();

  doc.end();
  return doc;
}

export async function generateMovementsExcel(movements, filters = {}) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Mouvements Stock');

  sheet.columns = [
    { header: 'Date', key: 'date', width: 22 },
    { header: 'Produit', key: 'produit', width: 35 },
    { header: 'Type', key: 'type', width: 12 },
    { header: 'Quantité', key: 'quantite', width: 12 },
    { header: 'Utilisateur', key: 'user', width: 22 },
  ];

  movements.forEach(m => {
    sheet.addRow({
      date: new Date(m.date_mouvement).toLocaleString('fr-FR'),
      produit: m.prod_nom,
      type: m.type === 'ENTREE' ? 'Entrée' : 'Sortie',
      quantite: m.quantite,
      user: m.user_nom,
    });
  });

  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '7C3AED' } };

  const buffer = await workbook.xlsx.writeBuffer();
  return buffer;
}
