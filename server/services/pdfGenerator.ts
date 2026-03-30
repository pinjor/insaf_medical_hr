import PDFDocument from "pdfkit";
import { Readable } from "stream";

export interface ReportData {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: any[][];
  summary?: Record<string, any>;
}

/**
 * Generate PDF report from data
 */
export async function generatePDFReport(data: ReportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const buffers: Buffer[] = [];

      doc.on("data", buffers.push.bind(buffers));
      doc.on("end", () => {
        const pdfBuffer = Buffer.concat(buffers);
        resolve(pdfBuffer);
      });
      doc.on("error", reject);

      // Header
      doc.fontSize(20).text(data.title, { align: "center" });
      if (data.subtitle) {
        doc.fontSize(12).text(data.subtitle, { align: "center" });
      }
      doc.moveDown(2);

      // Table
      const tableTop = doc.y;
      const rowHeight = 25;
      const colWidths = calculateColumnWidths(data.headers, doc.page.width - 100);
      let currentY = tableTop;

      // Table header
      doc.fontSize(10).font("Helvetica-Bold");
      let currentX = 50;
      data.headers.forEach((header, i) => {
        doc.text(header, currentX, currentY, {
          width: colWidths[i],
          align: "left",
        });
        currentX += colWidths[i];
      });

      // Draw header line
      currentY += rowHeight;
      doc
        .moveTo(50, currentY)
        .lineTo(doc.page.width - 50, currentY)
        .stroke();

      // Table rows
      doc.font("Helvetica");
      data.rows.forEach((row, rowIndex) => {
        // Check if we need a new page
        if (currentY + rowHeight > doc.page.height - 50) {
          doc.addPage();
          currentY = 50;
        }

        currentX = 50;
        row.forEach((cell, colIndex) => {
          const cellValue = cell !== null && cell !== undefined ? String(cell) : "";
          doc.fontSize(9).text(cellValue, currentX, currentY, {
            width: colWidths[colIndex],
            align: "left",
          });
          currentX += colWidths[colIndex];
        });

        currentY += rowHeight;

        // Draw row separator
        doc
          .moveTo(50, currentY)
          .lineTo(doc.page.width - 50, currentY)
          .stroke();
      });

      // Summary section
      if (data.summary && Object.keys(data.summary).length > 0) {
        doc.moveDown(2);
        doc.fontSize(12).font("Helvetica-Bold").text("Summary", { align: "left" });
        doc.fontSize(10).font("Helvetica");
        Object.entries(data.summary).forEach(([key, value]) => {
          doc.text(`${key}: ${value}`, { align: "left" });
        });
      }

      // Footer
      const totalPages = doc.bufferedPageRange().count;
      for (let i = 0; i < totalPages; i++) {
        doc.switchToPage(i);
        const footerTop = doc.page.height - 40;
        doc.fontSize(8).text(
          `Page ${i + 1} of ${totalPages}`,
          doc.page.width - 100,
          footerTop,
          { align: "right" }
        );
        doc.text(
          `Generated: ${new Date().toLocaleString()}`,
          50,
          footerTop,
          { align: "left" }
        );
        doc.fontSize(8).fillColor("#6b7280").text(
          "Powered by Inovasi Tech Pvt. Ltd.",
          50,
          footerTop + 12,
          {
            width: doc.page.width - 100,
            align: "right",
            link: "https://inovasitech.net/",
            underline: false,
          }
        );
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Calculate column widths based on content
 */
function calculateColumnWidths(headers: string[], totalWidth: number): number[] {
  const numCols = headers.length;
  const baseWidth = totalWidth / numCols;
  const minWidth = 60;
  const maxWidth = 150;

  return headers.map(() => {
    let width = baseWidth;
    if (width < minWidth) width = minWidth;
    if (width > maxWidth) width = maxWidth;
    return width;
  });
}

/**
 * Format date for PDF
 */
export function formatDateForPDF(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Format currency for PDF
 */
export function formatCurrencyForPDF(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}
