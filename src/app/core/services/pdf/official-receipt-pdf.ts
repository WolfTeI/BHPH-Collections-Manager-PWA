import jsPDF from 'jspdf';
import { OfficialReceipt } from '../../models';
import {
  COMPANY_NAME,
  COMPANY_SHORT_NAME,
  COMPANY_LOGO_DATA_URL,
} from '../../constants/branding.constants';
import {
  GeneratedPdfDocument,
  PDF_PRIMARY_COLOR,
  PDF_ACCENT_COLOR,
  PDF_TEXT_DARK,
  PDF_TEXT_MUTED,
} from './pdf-theme.constants';

/**
 * Genera el Recibo Oficial de Pago Vectorial con validez corporativa.
 */
export function buildOfficialReceiptPdf(receipt: OfficialReceipt): GeneratedPdfDocument {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5', // Formato estándar de recibo oficial A5
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let currentY = 10;

  // 1. Encabezado corporativo oficial
  doc.setFillColor(...PDF_PRIMARY_COLOR);
  doc.rect(0, 0, pageWidth, 20, 'F');

  try {
    doc.addImage(COMPANY_LOGO_DATA_URL, 'JPEG', 10, 3, 38, 13.1);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(receipt.dealership_name || COMPANY_SHORT_NAME, 52, 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(receipt.dealership_address || 'Hollywood, FL 33020 | Phone: (754) 209-5840', 52, 15);
    doc.text(`RECEIPT #: ${receipt.receipt_number}`, pageWidth - 10, 15, { align: 'right' });
  } catch {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(receipt.dealership_name || COMPANY_NAME, 10, 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(receipt.dealership_address || 'Hollywood, FL 33020 | Phone: (754) 209-5840', 10, 15);
    doc.text(`RECEIPT #: ${receipt.receipt_number}`, pageWidth - 10, 15, { align: 'right' });
  }

  currentY = 28;

  // Título de Recibo
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('OFFICIAL PAYMENT RECEIPT', 10, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text(`Date of Issue: ${receipt.receipt_date}`, pageWidth - 10, currentY, { align: 'right' });

  currentY += 8;

  // Cuadro de Detalles del Cliente y Vehículo
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(10, currentY, pageWidth - 20, 28, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(10, currentY, pageWidth - 20, 28, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_PRIMARY_COLOR);
  doc.text(`Customer: ${receipt.customer_name}`, 14, currentY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.text(`Deal / Account #: ${receipt.deal_id}`, 14, currentY + 12);
  doc.text(`Vehicle: ${receipt.vehicle_info}`, 14, currentY + 18);
  doc.text(`VIN: ${receipt.vin || 'N/A'}`, 14, currentY + 24);

  currentY += 34;

  // Monto Cobrado Destacado
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(10, currentY, pageWidth - 20, 22, 2, 2, 'F');
  doc.setDrawColor(199, 210, 254);
  doc.roundedRect(10, currentY, pageWidth - 20, 22, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(67, 56, 202);
  doc.text('AMOUNT RECEIVED', 14, currentY + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...PDF_ACCENT_COLOR);
  doc.text(
    `$${receipt.amount_paid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    14,
    currentY + 16
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text(`Method: ${receipt.payment_method}`, pageWidth - 14, currentY + 7, { align: 'right' });
  doc.text(`Ref / Auth: ${receipt.reference_code}`, pageWidth - 14, currentY + 16, { align: 'right' });

  currentY += 28;

  // Cuadro de Próximo Vencimiento (Next Payment Due Date)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(10, currentY, pageWidth - 20, 12, 2, 2, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(10, currentY, pageWidth - 20, 12, 2, 2, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text('Next Payment Due Date:', 14, currentY + 7.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...PDF_TEXT_DARK);
  doc.text(receipt.next_payment_due_date || 'N/A', pageWidth - 14, currentY + 7.5, { align: 'right' });

  currentY += 18;

  // Status Banner oficial
  if (receipt.status_message) {
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(10, currentY, pageWidth - 20, 11, 2, 2, 'F');
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(10, currentY, pageWidth - 20, 11, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(5, 150, 105);
    doc.text(receipt.status_message, pageWidth / 2, currentY + 7, { align: 'center' });

    currentY += 16;
  }

  // Disclaimer y Agradecimiento
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text(
    'Thank you for your business. Please keep this receipt for your records.',
    pageWidth / 2,
    currentY + 5,
    { align: 'center' }
  );

  // Línea de firma autorizada
  currentY += 18;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.line(pageWidth / 2 - 35, currentY, pageWidth / 2 + 35, currentY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...PDF_TEXT_MUTED);
  doc.text('Authorized Representative Signature', pageWidth / 2, currentY + 5, { align: 'center' });

  const safeFilename = `Receipt_${receipt.receipt_number}_${receipt.deal_id}.pdf`;
  return {
    doc,
    filename: safeFilename,
    getBytes: () => new Uint8Array(doc.output('arraybuffer')),
  };
}
