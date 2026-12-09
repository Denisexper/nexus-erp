import PDFDocument from 'pdfkit';

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

/**
 * Factura PDF estilo DTE salvadoreño — SOLO el formato visual (decisión
 * tomada con Denis): numeración de control propia, sin firma electrónica ni
 * transmisión/sello de recepción real al Ministerio de Hacienda. Mismo
 * patrón de 3 capas que las cotizaciones de Compras: el controller pone los
 * headers HTTP, este archivo solo dibuja.
 */
export const streamSaleInvoicePdf = (sale, company, res) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    const title = sale.documentType === 'ccf' ? 'COMPROBANTE DE CRÉDITO FISCAL' : 'FACTURA';

    doc.fontSize(14).font('Helvetica-Bold').text(company.commercialName || company.name, { align: 'left' });
    doc.fontSize(9).font('Helvetica');
    doc.text(`NIT: ${company.nit || '-'}    NRC: ${company.nrc || '-'}`);
    doc.text(company.address || '');
    doc.text(`Tel: ${company.phone || '-'}    ${company.email || ''}`);

    doc.moveDown();
    doc.fontSize(16).font('Helvetica-Bold').text(title, { align: 'center' });
    doc.fontSize(9).font('Helvetica').text(
        `Documento sin validez tributaria — no transmitido a Hacienda (control interno)`,
        { align: 'center' },
    );
    doc.moveDown(0.5);

    doc.fontSize(10);
    doc.text(`No. de control: ${sale.controlNumber ?? '-'}`, 50, doc.y, { continued: true, width: 250 });
    doc.text(`Fecha: ${new Date(sale.createdAt).toLocaleString('es-ES')}`, 300, doc.y);
    doc.text(`Sucursal: ${sale.branch?.name || '-'}`);
    doc.text(`Forma de pago: ${
        { cash: 'Efectivo', credit_card: 'Tarjeta de crédito', debit_card: 'Tarjeta de débito', transfer: 'Transferencia' }[sale.paymentMethod] || sale.paymentMethod
    }`);

    doc.moveDown();
    doc.font('Helvetica-Bold').text('Cliente');
    doc.font('Helvetica');
    if (sale.documentType === 'ccf' && sale.client) {
        doc.text(`Razón social: ${sale.client.businessName || '-'}`);
        doc.text(`NIT: ${sale.client.documentNumber || '-'}    NRC: ${sale.client.nrc || '-'}`);
        doc.text(`Giro: ${sale.client.economicActivity || '-'}`);
        const address = [sale.client.address, sale.client.district?.name, sale.client.municipality?.name, sale.client.department?.name]
            .filter(Boolean).join(', ');
        doc.text(`Dirección: ${address || '-'}`);
    } else if (sale.client) {
        doc.text(`Nombre: ${sale.client.name || 'Consumidor final'}`);
        if (sale.client.documentNumber) doc.text(`Documento: ${sale.client.documentType?.toUpperCase() || ''} ${sale.client.documentNumber}`);
    } else {
        doc.text('Consumidor final');
    }

    doc.moveDown();
    const tableTop = doc.y;
    doc.font('Helvetica-Bold').fontSize(9);
    doc.text('Producto', 50, tableTop, { width: 190 });
    doc.text('Cant.', 245, tableTop, { width: 50 });
    doc.text('Precio unit.', 300, tableTop, { width: 80 });
    doc.text('Descuento', 385, tableTop, { width: 70 });
    doc.text('Total', 460, tableTop, { width: 90 });
    doc.moveTo(50, tableTop + 15).lineTo(550, tableTop + 15).stroke();

    doc.font('Helvetica').fontSize(9);
    let y = tableTop + 20;
    (sale.details || []).forEach((line) => {
        if (y > 700) {
            doc.addPage();
            y = 50;
        }
        const lineGross = round2(line.unitPrice * line.quantity);
        const discount = round2(lineGross - line.lineTotal);

        doc.text(line.product?.name || '-', 50, y, { width: 190 });
        doc.text(String(line.quantity), 245, y, { width: 50 });
        doc.text(money(line.unitPrice), 300, y, { width: 80 });
        doc.text(discount > 0 ? money(discount) : '-', 385, y, { width: 70 });
        doc.text(money(line.lineTotal), 460, y, { width: 90 });
        y += 20;
    });

    doc.moveTo(50, y + 5).lineTo(550, y + 5).stroke();
    y += 15;

    doc.font('Helvetica').fontSize(10);
    doc.text('Venta gravada:', 350, y, { width: 120 });
    doc.text(money(sale.subtotal), 470, y, { width: 80, align: 'right' });
    y += 16;
    doc.text('IVA (13%):', 350, y, { width: 120 });
    doc.text(money(sale.taxTotal), 470, y, { width: 80, align: 'right' });
    y += 16;
    if (sale.discountTotal > 0) {
        doc.text('Descuentos aplicados:', 350, y, { width: 120 });
        doc.text(money(sale.discountTotal), 470, y, { width: 80, align: 'right' });
        y += 16;
    }
    doc.font('Helvetica-Bold');
    doc.text('TOTAL A PAGAR:', 350, y, { width: 120 });
    doc.text(money(sale.total), 470, y, { width: 80, align: 'right' });

    doc.end();
};

function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}
