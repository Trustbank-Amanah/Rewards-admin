'use client';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ProcessedRow {
  trx_no: string;
  card_no: string;
  customer_name: string | null;
  trx_amount: number;
  points_allocated: number;
}

/**
 * Genereert een PDF van de verwerkte transacties en downloadt deze.
 */
export function exportProcessedToPdf(
  processed: ProcessedRow[],
  meta: {
    fileName: string;
    importDate: Date;
    totalProcessed: number;
    totalPoints: number;
  }
) {
  const doc = new jsPDF();

  // Titel
  doc.setFontSize(18);
  doc.setTextColor(10, 31, 68); // #0A1F44
  doc.text('Trustbank Amanah — Verwerkte transacties', 14, 20);

  // Metadata
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(`Bestand: ${meta.fileName}`, 14, 30);
  doc.text(`Datum: ${meta.importDate.toLocaleString('nl-NL')}`, 14, 36);
  doc.text(
    `Verwerkt: ${meta.totalProcessed} transacties · Punten: ${meta.totalPoints.toFixed(2)}`,
    14,
    42
  );

  // Tabel
  autoTable(doc, {
    startY: 50,
    head: [
      ['Rekeningnummer', 'Klantnaam', 'TRX_NO', 'TRX_AMT (SRD)', 'Punten'],
    ],
    body: processed.map((p) => [
      p.card_no,
      p.customer_name ?? '—',
      p.trx_no,
      p.trx_amount.toFixed(2),
      `+${p.points_allocated.toFixed(2)}`,
    ]),
    styles: {
      fontSize: 9,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [10, 31, 68], // #0A1F44
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [244, 244, 242], // #F4F4F2
    },
    columnStyles: {
      0: { font: 'courier' }, // Rekeningnummer in monospace
      2: { font: 'courier' }, // TRX_NO in monospace
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' },
    },
  });

  // Footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Pagina ${i} van ${pageCount}`,
      doc.internal.pageSize.getWidth() - 20,
      doc.internal.pageSize.getHeight() - 10,
      { align: 'right' }
    );
  }

  // Download
  const timestamp = new Date().toISOString().slice(0, 10);
  doc.save(`cashback-import-${timestamp}.pdf`);
}