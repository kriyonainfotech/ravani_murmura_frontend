import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const generatePurchaseBill = (purchase) => {
  const doc = new jsPDF();
  
  const themeColor = [220, 38, 38]; // Original Red Color
  const lightThemeColor = [253, 235, 235];
  const darkTextColor = [51, 51, 51];
  const lightTextColor = [119, 119, 119];
  
  // Top Header Section
  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);
  
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('PREMIUM PUFFED RICE', 14, 30);
  
  // Terms & Conditions Box (Right)
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(130, 15, 66, 20, 'F');
  doc.setFontSize(10);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('Term & Conditions:', 135, 22);
  doc.setFontSize(7);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('Goods once sold will not be taken back.', 135, 27);
  doc.text('Subject to local jurisdiction.', 135, 31);
  
  // Invoice Details Section
  doc.setFontSize(14);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('PURCHASE BILL', 14, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Supplier', 14, 52);
  doc.text(':', 30, 52);
  doc.text(String(purchase.supplier) + (purchase.partyMobileNumber ? ` (+91 ${purchase.partyMobileNumber})` : ''), 33, 52);
  
  doc.text('Purchase ID', 14, 57);
  doc.text(':', 30, 57);
  doc.text(String(purchase.id), 33, 57);
  
  if (purchase.billNumber) {
    doc.text('Bill No', 14, 62);
    doc.text(':', 30, 62);
    doc.text(String(purchase.billNumber), 33, 62);

    doc.text('Bill Date', 14, 67);
    doc.text(':', 30, 67);
    doc.text(new Date(purchase.date).toLocaleDateString(), 33, 67);
  } else {
    doc.text('Bill Date', 14, 62);
    doc.text(':', 30, 62);
    doc.text(new Date(purchase.date).toLocaleDateString(), 33, 62);
  }
  
  // Balance Details (Right)
  doc.setFontSize(14);
  doc.setFont(undefined, 'bold');
  doc.text('SUMMARY', 130, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Status', 130, 52);
  doc.text(':', 148, 52);
  doc.text(String(purchase.status), 151, 52);
  
  doc.text('Created By', 130, 57);
  doc.text(':', 148, 57);
  doc.text(String(purchase.createdBy), 151, 57);
  
  // Table
  autoTable(doc, {
    startY: purchase.billNumber ? 75 : 70,
    head: [['SL', 'Item Description', 'Rate / KG', 'Order Qty', 'Rec. Qty', 'Total']],
    body: [
      ['1', purchase.item, `Rs. ${purchase.rate}`, `${purchase.quantity} KG`, purchase.status === 'Completed' ? `${purchase.receivedQuantity ?? purchase.quantity} KG` : '-', `Rs. ${purchase.total}`]
    ],
    theme: 'plain',
    headStyles: { 
      fillColor: themeColor, 
      textColor: 255, 
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle'
    },
    bodyStyles: {
      fillColor: [245, 245, 245],
      textColor: darkTextColor,
      valign: 'middle'
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 15 },
      1: { halign: 'left' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center', fontStyle: 'bold' }
    },
    margin: { left: 14, right: 14 }
  });
  
  // Totals Box (Below Table, Right aligned)
  const tableBottomY = doc.lastAutoTable.finalY;
  
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(130, tableBottomY, 66, 8, 'F');
  doc.setFontSize(9);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('Subtotal', 135, tableBottomY + 5.5);
  doc.text(`Rs. ${purchase.total}`, 190, tableBottomY + 5.5, { align: 'right' });
  
  doc.setFillColor(245, 245, 245);
  doc.rect(130, tableBottomY + 8, 66, 8, 'F');
  doc.text('Tax Rate', 135, tableBottomY + 13.5);
  doc.text(`0.00`, 190, tableBottomY + 13.5, { align: 'right' });
  
  doc.setFillColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.rect(130, tableBottomY + 16, 66, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text('TOTAL', 135, tableBottomY + 22.5);
  doc.text(`Rs. ${purchase.total}`, 190, tableBottomY + 22.5, { align: 'right' });
  
  // Delivery Info (Below Table, Left aligned)
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFontSize(11);
  doc.setFont(undefined, 'bold');
  doc.text('Delivery Info:', 14, tableBottomY + 10);
  
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFontSize(7);
  doc.setFont(undefined, 'normal');
  
  doc.text('Driver Name', 14, tableBottomY + 15);
  doc.text(':', 33, tableBottomY + 15);
  doc.text(String(purchase.driverName || 'N/A'), 36, tableBottomY + 15);
  
  doc.text('Tempo No', 14, tableBottomY + 19);
  doc.text(':', 33, tableBottomY + 19);
  doc.text(String(purchase.tempoNumber || 'N/A'), 36, tableBottomY + 19);
  
  doc.text('From', 14, tableBottomY + 23);
  doc.text(':', 33, tableBottomY + 23);
  const splitFrom = doc.splitTextToSize(String(purchase.fromAddress || 'N/A'), 85);
  doc.text(splitFrom, 36, tableBottomY + 23);
  
  // Footer Section
  const pageHeight = doc.internal.pageSize.height;
  
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFontSize(8);
  doc.text('+91 9999999999', 60, pageHeight - 30);
  doc.text('info@ravanimurmura.com', 105, pageHeight - 30, { align: 'center' });
  doc.text('www.ravanimurmura.com', 150, pageHeight - 30);
  
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.5);
  doc.line(14, pageHeight - 27, 196, pageHeight - 27);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'bold');
  doc.text('THANK YOU', 14, pageHeight - 20);
  
  doc.setFontSize(7);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(150, 150, 150);
  const dummyText = "This is a computer generated purchase bill for record keeping purposes. For any discrepancies, please contact the administration within 24 hours of generation.";
  const splitDummy = doc.splitTextToSize(dummyText, 182);
  doc.text(splitDummy, 14, pageHeight - 16);
  
  // Colored bar at the very bottom
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(14, pageHeight - 8, 182, 3, 'F');
  
  // Save PDF
  doc.save(`Purchase_Bill_${purchase.id}.pdf`);
};

export const generatePurchaseReport = (purchaseList) => {
  const doc = new jsPDF();
  
  const themeColor = [220, 38, 38]; // Red Color
  const lightThemeColor = [253, 235, 235];
  const darkTextColor = [51, 51, 51];
  const lightTextColor = [119, 119, 119];
  
  // Top Header Section
  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);
  
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('PREMIUM PUFFED RICE', 14, 30);
  
  // Title Box (Right)
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(115, 12, 81, 24, 'F');
  
  doc.setFontSize(12);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  const splitTitle = doc.splitTextToSize('PURCHASE REPORT', 75);
  doc.text(splitTitle, 120, 20);
  
  doc.setFontSize(8);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated On: ${new Date().toLocaleString()}`, 120, 32);
  
  // Summary Details Section
  const totalEntries = purchaseList.length;
  const totalQuantity = purchaseList.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const totalReceivedQuantity = purchaseList.reduce((sum, item) => sum + (item.status === 'Completed' ? (item.receivedQuantity != null ? Number(item.receivedQuantity) : Number(item.quantity)) : 0), 0);
  const grandTotal = purchaseList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  
  doc.setFontSize(12);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('OVERVIEW', 14, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Total Entries', 14, 52);
  doc.text(':', 35, 52);
  doc.text(String(totalEntries), 38, 52);
  
  doc.text('Total Order Qty', 14, 57);
  doc.text(':', 35, 57);
  doc.text(`${totalQuantity} KG`, 38, 57);
  
  doc.text('Total Rec. Qty', 14, 62);
  doc.text(':', 35, 62);
  doc.text(`${totalReceivedQuantity} KG`, 38, 62);
  
  doc.text('Grand Total', 130, 52);
  doc.text(':', 148, 52);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.text(`Rs. ${grandTotal}`, 151, 52);
  
  // Prepare Table Data
  const tableData = purchaseList.map((item, index) => [
    index + 1,
    item.billNumber ? `${item.id}\n(${item.billNumber})` : item.id,
    new Date(item.date).toLocaleDateString(),
    [item.supplier, item.partyMobileNumber ? `+91 ${item.partyMobileNumber}` : ''].filter(Boolean).join('\n'),
    item.item,
    `${item.quantity} KG`,
    item.status === 'Completed' ? `${item.receivedQuantity ?? item.quantity} KG` : '-',
    `Rs. ${item.rate}`,
    `Rs. ${item.total}`
  ]);

  // Generate Table
  autoTable(doc, {
    startY: 70,
    head: [['SL', 'Bill No', 'Date', 'Supplier', 'Item', 'Order Qty', 'Rec. Qty', 'Rate', 'Total']],
    body: tableData,
    theme: 'plain',
    headStyles: { 
      fillColor: themeColor, 
      textColor: 255, 
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
      fontSize: 8
    },
    bodyStyles: {
      fillColor: [245, 245, 245],
      textColor: darkTextColor,
      valign: 'middle',
      fontSize: 8
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'left' },
      4: { halign: 'left' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'center' },
      8: { halign: 'center', fontStyle: 'bold' }
    },
    margin: { left: 14, right: 14 }
  });

  const finalY = doc.lastAutoTable.finalY;

  // Footer Section
  const pageHeight = doc.internal.pageSize.height;
  
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('+91 9999999999', 60, pageHeight - 30);
  doc.text('info@ravanimurmura.com', 105, pageHeight - 30, { align: 'center' });
  doc.text('www.ravanimurmura.com', 150, pageHeight - 30);
  
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.5);
  doc.line(14, pageHeight - 27, 196, pageHeight - 27);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'bold');
  doc.text('THANK YOU', 14, pageHeight - 20);
  
  doc.setFontSize(7);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(150, 150, 150);
  const dummyText = "This is a computer generated purchase report for record keeping purposes. It summarizes the purchase activities for the selected period.";
  const splitDummy = doc.splitTextToSize(dummyText, 182);
  doc.text(splitDummy, 14, pageHeight - 16);
  
  // Colored bar at the very bottom
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(14, pageHeight - 8, 182, 3, 'F');

  // Save the report
  doc.save(`Purchase_Report_${new Date().getTime()}.pdf`);
};

export const generateStockReport = (groupedData, reportTitle = "STOCK REPORT") => {
  const doc = new jsPDF();
  
  const themeColor = [220, 38, 38];
  const lightThemeColor = [253, 235, 235];
  const darkTextColor = [51, 51, 51];
  const lightTextColor = [119, 119, 119];
  
  // Header
  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);
  
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('PREMIUM PUFFED RICE', 14, 30);
  
  // Title Box
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(115, 12, 81, 24, 'F');
  
  doc.setFontSize(12);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  const splitTitle = doc.splitTextToSize(reportTitle, 75);
  doc.text(splitTitle, 120, 20);
  
  doc.setFontSize(8);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated On: ${new Date().toLocaleString()}`, 120, 32);
  
  // Calculate Totals
  let totalRemainingStock = 0;
  let totalBatches = 0;
  
  if (Array.isArray(groupedData)) {
    groupedData.forEach(batch => {
      totalRemainingStock += Number(batch.remainingQuantity) || 0;
      totalBatches++;
    });
  } else {
    Object.entries(groupedData).forEach(([productName, productData]) => {
      Object.entries(productData).forEach(([rate, rateData]) => {
        rateData.forEach(batch => {
          totalRemainingStock += Number(batch.remainingQuantity) || 0;
          totalBatches++;
        });
      });
    });
  }
  
  // Overview
  doc.setFontSize(12);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('OVERVIEW', 14, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Total Batches', 14, 52);
  doc.text(':', 35, 52);
  doc.text(String(totalBatches), 38, 52);
  
  doc.text('Total In Stock', 14, 57);
  doc.text(':', 35, 57);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.text(`${totalRemainingStock} KG`, 38, 57);
  
  let currentY = 65;

  if (Array.isArray(groupedData)) {
    // Generate one flattened table
    let tableData = groupedData.map((batch, i) => [
      i + 1,
      batch.batchId,
      new Date(batch.purchaseDate).toLocaleDateString(),
      batch.productName,
      batch.supplier,
      `Rs. ${batch.purchaseRate}`,
      `${batch.purchasedQuantity} KG`,
      `${batch.remainingQuantity} KG`
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [['SL', 'Batch ID', 'Date', 'Product', 'Supplier', 'Rate', 'Bought Qty', 'Remaining Qty']],
      body: tableData,
      theme: 'plain',
      headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold', halign: 'center', valign: 'middle', fontSize: 8 },
      bodyStyles: { fillColor: [245, 245, 245], textColor: darkTextColor, valign: 'middle', fontSize: 8 },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'left' },
        4: { halign: 'left' },
        5: { halign: 'center' },
        6: { halign: 'center' },
        7: { halign: 'center', fontStyle: 'bold', textColor: themeColor }
      },
      margin: { left: 14, right: 14 }
    });
    currentY = doc.lastAutoTable.finalY + 10;
  } else {
    // Generate bunch-wise tables
    Object.entries(groupedData).forEach(([productName, productData]) => {
      if (currentY > doc.internal.pageSize.height - 40) {
        doc.addPage();
        currentY = 20;
      }
      
      // Product Header
      doc.setFontSize(11);
      doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
      doc.setFont(undefined, 'bold');
      doc.text(`${productName} (Total: ${Object.values(productData).reduce((sum, batches) => sum + batches.reduce((s, b) => s + (Number(b.remainingQuantity) || 0), 0), 0)} KG)`, 14, currentY);
      currentY += 6;

      Object.entries(productData).forEach(([rate, rateData]) => {
        if (currentY > doc.internal.pageSize.height - 40) {
          doc.addPage();
          currentY = 20;
        }
        
        // Rate Header
        doc.setFontSize(9);
        doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
        doc.setFont(undefined, 'bold');
        doc.text(`Rate: Rs. ${rate} / KG (Remaining: ${rateData.reduce((sum, batch) => sum + (Number(batch.remainingQuantity) || 0), 0)} KG)`, 14, currentY);
        currentY += 4;

        let tableData = rateData.map((batch, i) => [
          i + 1,
          batch.batchId,
          new Date(batch.purchaseDate).toLocaleDateString(),
          batch.supplier,
          `${batch.purchasedQuantity} KG`,
          `${batch.remainingQuantity} KG`
        ]);

        autoTable(doc, {
          startY: currentY,
          head: [['SL', 'Batch ID', 'Date', 'Supplier', 'Bought Qty', 'Remaining Qty']],
          body: tableData,
          theme: 'plain',
          headStyles: { fillColor: [240, 240, 240], textColor: darkTextColor, fontStyle: 'bold', halign: 'center', valign: 'middle', fontSize: 8 },
          bodyStyles: { fillColor: [255, 255, 255], textColor: darkTextColor, valign: 'middle', fontSize: 8 },
          alternateRowStyles: { fillColor: [250, 250, 250] },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { halign: 'center' },
            2: { halign: 'center' },
            3: { halign: 'left' },
            4: { halign: 'center' },
            5: { halign: 'center', fontStyle: 'bold', textColor: themeColor }
          },
          margin: { left: 14, right: 14 }
        });
        
        currentY = doc.lastAutoTable.finalY + 10;
      });
      currentY += 2; // Extra space after product
    });
  }
  
  const pageHeight = doc.internal.pageSize.height;
  
  // If the last table went too far down, add a page for footer
  if (currentY > pageHeight - 35) {
    doc.addPage();
  }

  // Footer Section
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('+91 9999999999', 60, pageHeight - 30);
  doc.text('info@ravanimurmura.com', 105, pageHeight - 30, { align: 'center' });
  doc.text('www.ravanimurmura.com', 150, pageHeight - 30);
  doc.setDrawColor(220, 220, 220);
  doc.setLineWidth(0.5);
  doc.line(14, pageHeight - 27, 196, pageHeight - 27);
  doc.setFontSize(8);
  doc.setFont(undefined, 'bold');
  doc.text('THANK YOU', 14, pageHeight - 20);
  doc.setFontSize(7);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(150, 150, 150);
  doc.text("This is a computer generated stock report for record keeping purposes.", 14, pageHeight - 16);
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(14, pageHeight - 8, 182, 3, 'F');

  doc.save(`${reportTitle.replace(/\s+/g, '_')}_${new Date().getTime()}.pdf`);
};

export const generateChallanPDF = (dispatch) => {
  const doc = new jsPDF();
  
  const themeColor = [220, 38, 38];
  const darkTextColor = [51, 51, 51];
  
  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);
  
  doc.setFontSize(14);
  doc.text('Dispatch Challan', 14, 40);
  
  doc.setFontSize(10);
  doc.text(`Challan ID: ${dispatch.dispatchId}`, 14, 50);
  doc.text(`Date: ${new Date(dispatch.dispatchedAt).toLocaleDateString()}`, 14, 55);
  doc.text(`Store: ${dispatch.destinationStore}`, 14, 60);
  
  autoTable(doc, {
    startY: 70,
    head: [['Product', 'Batch ID', 'Packet Size', 'Packets', 'Total Weight']],
    body: [
      [
        dispatch.productType, 
        dispatch.productionBatchId, 
        `${dispatch.packetSizeGrams}g`, 
        dispatch.packetsToDispatch, 
        `${dispatch.weightToDispatchKg} KG`
      ]
    ],
    theme: 'striped'
  });
  
  const finalY = doc.lastAutoTable.finalY || 90;
  
  doc.text(`Driver Name: ${dispatch.driverName || '-'}`, 14, finalY + 10);
  doc.text(`Tempo No: ${dispatch.tempoNumberPlate || '-'}`, 14, finalY + 15);
  if (dispatch.driverFreightTotal > 0 || dispatch.driverRatePerKg > 0) {
    const rateUnit = dispatch.driverRateUnit === 'paise' ? 'p' : 'Rs.';
    const rateStr = dispatch.driverRatePerKg ? ` (@ ${rateUnit}${dispatch.driverRatePerKg}/KG)` : '';
    doc.text(`Freight: Rs. ${dispatch.driverFreightTotal || 0}${rateStr}`, 110, finalY + 15);
  }
  // From / To addresses (older challans may not have them)
  const fromLines = doc.splitTextToSize(`From: ${dispatch.fromAddress || '-'}`, 85);
  const toLines = doc.splitTextToSize(`To: ${dispatch.destinationAddress || dispatch.destinationStore || '-'}`, 85);
  doc.text(fromLines, 14, finalY + 22);
  doc.text(toLines, 110, finalY + 22);
  const signY = finalY + 30 + Math.max(fromLines.length, toLines.length) * 5;
  doc.text(`Prepared By: ${dispatch.preparedBy || '_______________'}`, 14, signY);
  doc.text(`Received By: ${dispatch.receivedBy || '_______________'}`, 120, signY);

  doc.save(`Challan_${dispatch.dispatchId}.pdf`);
};

// Send Challan: raw material sent from shop to the packaging unit
export const generateSendChallanPDF = (request) => {
  const doc = new jsPDF();
  const themeColor = [220, 38, 38];
  const darkTextColor = [51, 51, 51];

  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);

  doc.setFontSize(14);
  doc.text('Send Challan (Shop to Packaging)', 14, 40);

  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  const sentAt = request.dispatchedAt || request.createdAt;
  doc.text(`Challan No: ${request.requestId}`, 14, 50);
  doc.text(`Date: ${sentAt ? new Date(sentAt).toLocaleDateString('en-IN') : '-'}`, 14, 55);
  doc.text(`Batch ID: ${request.stockBatchId || '-'}`, 14, 60);
  doc.text(`Status: ${String(request.status || '').replace(/_/g, ' ')}`, 120, 50);

  const received = request.receivedAt != null;
  autoTable(doc, {
    startY: 68,
    head: [['Product', 'Batch ID', 'Raw Sent', 'Plastic Rolls Sent', ...(received ? ['Raw Received', 'Rolls Received'] : [])]],
    body: [[
      request.productName || '-',
      request.stockBatchId || '-',
      `${request.sentQuantity ?? 0} KG`,
      request.packagingRollQuantity ?? 0,
      ...(received ? [`${request.receivedQuantity ?? 0} KG`, request.receivedPackagingRollQuantity ?? 0] : [])
    ]],
    theme: 'striped',
    headStyles: { fillColor: themeColor }
  });

  let y = (doc.lastAutoTable.finalY || 90) + 10;
  doc.text(`Driver Name: ${request.driverName || '-'}`, 14, y);
  doc.text(`Driver Mobile: ${request.driverMobileNumber || '-'}`, 120, y);
  y += 5;
  doc.text(`Tempo No: ${request.tempoNumberPlate || '-'}`, 14, y);
  if (request.driverFreightTotal > 0 || request.driverRatePerKg > 0) {
    const rateText = request.driverRateUnit === 'paise' ? `${request.driverRatePerKg} p/KG` : `Rs ${request.driverRatePerKg}/KG`;
    const advText = request.driverAdvance > 0 ? ` · Advance: Rs ${request.driverAdvance}` : '';
    doc.text(`Freight: Rs ${request.driverFreightTotal || 0} (${rateText})${advText}`, 120, y);
  }
  y += 7;
  const fromLines = doc.splitTextToSize(`From: ${request.fromAddress || '-'}`, 85);
  const toLines = doc.splitTextToSize(`To: ${request.toAddress || '-'}`, 85);
  doc.text(fromLines, 14, y);
  doc.text(toLines, 120, y);
  y += Math.max(fromLines.length, toLines.length) * 5 + 3;
  if (received && request.shortageReason) {
    const lines = doc.splitTextToSize(`Shortage / waste: ${request.shortageReason}`, 182);
    doc.text(lines, 14, y);
    y += lines.length * 5 + 3;
  }
  y += 8;
  doc.text(`Sent By: ${request.createdBy || '_______________'}`, 14, y);
  doc.text(`Received By: ${request.receivedBy || '_______________'}`, 120, y);

  doc.save(`Send_Challan_${request.requestId}.pdf`);
};

export const generateSaleBill = (sale) => {
  const doc = new jsPDF();
  
  const themeColor = [220, 38, 38]; // Red
  const lightThemeColor = [253, 235, 235];
  const darkTextColor = [51, 51, 51];
  const lightTextColor = [119, 119, 119];
  
  // Header
  doc.setFontSize(24);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(' MURMURA', 45, 25);
  
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('PREMIUM PUFFED RICE & READY PACKETS', 14, 30);
  
  // Terms & Conditions Box (Right)
  doc.setFillColor(lightThemeColor[0], lightThemeColor[1], lightThemeColor[2]);
  doc.rect(130, 15, 66, 20, 'F');
  doc.setFontSize(9);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('Terms & Conditions:', 135, 22);
  doc.setFontSize(7);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.setFont(undefined, 'normal');
  doc.text('Goods once sold will not be taken back.', 135, 27);
  doc.text('Subject to local jurisdiction.', 135, 31);
  
  // Bill Details Section
  doc.setFontSize(14);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFont(undefined, 'bold');
  doc.text('SALE INVOICE (BILL 4)', 14, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Customer Name', 14, 52);
  doc.text(':', 38, 52);
  doc.text(String(sale.customerName || 'Walk-in Customer'), 41, 52);
  
  doc.text('Mobile No.', 14, 57);
  doc.text(':', 38, 57);
  doc.text(String(sale.customerMobile || '-'), 41, 57);
  
  doc.text('Address', 14, 62);
  doc.text(':', 38, 62);
  doc.text(String(sale.customerAddress || '-'), 41, 62);
  
  // Right side details
  doc.setFontSize(14);
  doc.setFont(undefined, 'bold');
  doc.text('BILL INFO', 130, 45);
  
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Bill No', 130, 52);
  doc.text(':', 152, 52);
  doc.setFont(undefined, 'bold');
  doc.text(String(sale.saleId), 155, 52);
  
  doc.setFont(undefined, 'normal');
  doc.text('Bill Date', 130, 57);
  doc.text(':', 152, 57);
  doc.text(new Date(sale.saleDate).toLocaleDateString(), 155, 57);
  
  doc.text('Sell From', 130, 62);
  doc.text(':', 152, 62);
  doc.text(String(sale.sellFrom || 'Shop'), 155, 62);

  doc.text('Payment', 130, 67);
  doc.text(':', 152, 67);
  doc.text(`${sale.paymentMode || 'Cash'} (${sale.paymentStatus || 'Paid'})`, 155, 67);
  
  // Items Table
  const tableRows = (sale.items || []).map((item, index) => {
    const unit = item.soldUnit || item.rateType || 'theli';
    const qtyStr = unit === 'kg'
      ? `${item.soldQuantity || item.weightKg} KG`
      : unit === 'gram'
      ? `${item.soldQuantity || ((item.weightKg || 0) * 1000)} g`
      : `${item.quantityTheli} Packets`;
    const rateUnitStr = item.rateType === 'kg' ? 'kg' : item.rateType === 'gram' ? 'g' : 'packet';

    return [
      index + 1,
      item.productName,
      item.challanId || item.productionBatchId || '-',
      `${item.packetSizeGrams}g`,
      qtyStr,
      `${item.weightKg} KG`,
      `Rs. ${item.sellingRate} / ${rateUnitStr}`,
      `Rs. ${item.itemAmount}`
    ];
  });
  
  autoTable(doc, {
    startY: 72,
    head: [['#', 'Item Description', 'Batch ID', 'Size', 'Quantity', 'Weight', 'Rate', 'Amount']],
    body: tableRows,
    theme: 'plain',
    headStyles: { 
      fillColor: themeColor, 
      textColor: 255, 
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle'
    },
    bodyStyles: {
      fillColor: [248, 248, 248],
      textColor: darkTextColor,
      valign: 'middle',
      fontSize: 8
    },
    alternateRowStyles: {
      fillColor: [255, 255, 255]
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left' },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'right' }
    }
  });
  
  const finalY = doc.lastAutoTable.finalY + 8;
  
  // Summary Section
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text(`Total Packets: ${sale.totalTheli || 0}`, 14, finalY);
  doc.text(`Total Weight: ${sale.totalWeightKg || 0} KG`, 14, finalY + 5);
  doc.text(`Created By: ${sale.createdBy || 'Admin'}`, 14, finalY + 10);
  
  // Totals Box on Right
  doc.setFillColor(245, 245, 245);
  doc.rect(130, finalY - 4, 66, 32, 'F');
  
  doc.text('Subtotal:', 135, finalY);
  doc.text(`Rs. ${sale.subTotal || 0}`, 190, finalY, { align: 'right' });
  
  if (sale.discount > 0) {
    doc.text('Discount:', 135, finalY + 5);
    doc.text(`- Rs. ${sale.discount}`, 190, finalY + 5, { align: 'right' });
  }
  
  doc.setFont(undefined, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
  doc.text('Grand Total:', 135, finalY + 14);
  doc.text(`Rs. ${sale.finalAmount || 0}`, 190, finalY + 14, { align: 'right' });

  // Part paid / pending bills also show what was paid and what is still due
  const salePaidAll = (sale.paymentStatus || 'Paid') === 'Paid';
  const saleAmtPaid = sale.amountPaid != null ? Number(sale.amountPaid) || 0 : (salePaidAll ? Number(sale.finalAmount) || 0 : 0);
  const salePending = Math.round(((Number(sale.finalAmount) || 0) - saleAmtPaid) * 100) / 100;
  if (salePending > 0.005) {
    doc.setFontSize(9);
    doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
    doc.setFont(undefined, 'normal');
    doc.text('Paid:', 135, finalY + 20);
    doc.text(`Rs. ${Math.round(saleAmtPaid * 100) / 100}`, 190, finalY + 20, { align: 'right' });
    doc.setFont(undefined, 'bold');
    doc.setTextColor(themeColor[0], themeColor[1], themeColor[2]);
    doc.text('Pending:', 135, finalY + 25);
    doc.text(`Rs. ${salePending}`, 190, finalY + 25, { align: 'right' });
  }
  
  // Signatures
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.text('Authorized Signatory: _________________', 14, finalY + 40);
  doc.text('Customer Signature: _________________', 125, finalY + 40);
  
  doc.save(`SaleBill_${sale.saleId}.pdf`);
};



// Generic landscape table report (used by the Waste & Difference reports)
// columns: [{ label }], rows: array of arrays of strings, summary: [[label, value], ...]
export const generateTableReport = ({ title, subtitle = '', columns, rows, summary = [], fileName }) => {
  // A4 portrait, same paper as every other report
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const themeColor = [220, 38, 38];
  const lightThemeColor = [253, 235, 235];
  const darkTextColor = [51, 51, 51];
  const lightTextColor = [119, 119, 119];

  doc.setFontSize(22);
  doc.setTextColor(...themeColor);
  doc.setFont(undefined, 'bold');
  doc.text('RAVANI', 14, 22);
  doc.setTextColor(...darkTextColor);
  doc.text(' MURMURA', 42, 22);
  doc.setFontSize(9);
  doc.setTextColor(...lightTextColor);
  doc.setFont(undefined, 'normal');
  doc.text('PREMIUM PUFFED RICE', 14, 27);

  doc.setFillColor(...lightThemeColor);
  doc.rect(pageW - 90, 10, 76, 24, 'F');
  doc.setFontSize(12);
  doc.setTextColor(...themeColor);
  doc.setFont(undefined, 'bold');
  doc.text(doc.splitTextToSize(title.toUpperCase(), 68), pageW - 86, 18);
  doc.setFontSize(8);
  doc.setTextColor(...lightTextColor);
  doc.setFont(undefined, 'normal');
  doc.text(`Generated On: ${new Date().toLocaleString()}`, pageW - 86, 30);

  let y = 40;
  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(...darkTextColor);
    const subLines = doc.splitTextToSize(subtitle, pageW - 28);
    doc.text(subLines, 14, y);
    y += subLines.length * 4 + 2;
  }
  if (summary.length) {
    doc.setFontSize(8);
    summary.forEach(([label, value], i) => {
      const x = 14 + (i % 3) * 62;
      const rowY = y + Math.floor(i / 3) * 5;
      doc.setFont(undefined, 'normal');
      doc.setTextColor(...lightTextColor);
      doc.text(`${label}:`, x, rowY);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(...darkTextColor);
      doc.text(String(value), x + 30, rowY);
    });
    y += Math.ceil(summary.length / 3) * 5 + 3;
  }

  autoTable(doc, {
    startY: y,
    head: [columns.map(c => c.label)],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 6.5, cellPadding: 1.5, textColor: darkTextColor, overflow: 'linebreak' },
    headStyles: { fillColor: themeColor, textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    margin: { left: 10, right: 10 },
    // Page number at the bottom of every A4 page
    didDrawPage: () => {
      doc.setFontSize(7);
      doc.setTextColor(...lightTextColor);
      doc.text(`Page ${doc.internal.getNumberOfPages()}`, pageW / 2, doc.internal.pageSize.getHeight() - 6, { align: 'center' });
    }
  });

  doc.save(fileName || `${title.replace(/\s+/g, '_')}_${Date.now()}.pdf`);
};

// ---------- Payment & Finance reports (Sale Book, Collection, Expense) ----------
// Same look as the purchase report: RAVANI header, title box with the period, breakdown lines, red table.

const FIN_RED = [220, 38, 38];
const FIN_LIGHT = [253, 235, 235];
const FIN_DARK = [51, 51, 51];
const FIN_MUTED = [119, 119, 119];

const finRs = (n) => `Rs. ${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const finLongDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const finShortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

// Period: the filter dates, or the first / last row when the filter is open ended
const finPeriod = (dates, from, to) => {
  const sorted = dates.map(d => new Date(d)).sort((a, b) => a - b);
  const start = from ? new Date(`${from}T00:00:00`) : sorted[0];
  const end = to ? new Date(`${to}T00:00:00`) : sorted[sorted.length - 1];
  return start && end ? `${finLongDate(start)} - ${finLongDate(end)}` : 'All entries';
};

const finHeader = (doc, title, period) => {
  doc.setFontSize(24);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_RED);
  doc.text('RAVANI', 14, 25);
  doc.setTextColor(...FIN_DARK);
  doc.text(' MURMURA', 45, 25);
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_MUTED);
  doc.text('PREMIUM PUFFED RICE', 14, 30);

  doc.setFillColor(...FIN_LIGHT);
  doc.rect(115, 12, 81, 24, 'F');
  doc.setFontSize(12);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_RED);
  doc.text(title, 120, 20);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_MUTED);
  doc.text(`(${period})`, 120, 26);
  doc.text(`Generated On: ${new Date().toLocaleString('en-IN')}`, 120, 32);
};

// "Heading" then "Label: Rs. X" items in columns; returns the y below the block
const finBreakdown = (doc, y, heading, items) => {
  const pageWidth = doc.internal.pageSize.width;
  doc.setFontSize(11);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_DARK);
  doc.text(heading, 14, y);
  y += 7;
  doc.setFontSize(9);
  let x = 14;
  items.forEach(([label, value]) => {
    const text = `${label}: `;
    const w = Math.max(doc.getTextWidth(text + value) + 10, 60);
    if (x + w > pageWidth - 14 && x > 14) { x = 14; y += 6; }
    doc.setFont(undefined, 'normal');
    doc.text(text, x, y);
    doc.setFont(undefined, 'bold');
    doc.text(value, x + doc.getTextWidth(text), y);
    x += w;
  });
  return y + 11;
};

// Highlighted total line; returns the y below it
const finTotalLine = (doc, y, label, value) => {
  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_DARK);
  doc.text(label, 14, y);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_RED);
  doc.text(value, 14 + doc.getTextWidth(`${label}  `), y);
  doc.setTextColor(...FIN_DARK);
  return y + 6;
};

const finTable = (doc, startY, { head, body, foot, columnStyles, empty, footerText }) => {
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  autoTable(doc, {
    startY,
    head: [head],
    body: body.length ? body : [[{ content: empty, colSpan: head.length, styles: { halign: 'center', textColor: FIN_MUTED } }]],
    foot: body.length && foot ? [foot] : undefined,
    theme: 'plain',
    headStyles: { fillColor: FIN_RED, textColor: 255, fontStyle: 'bold', fontSize: 8, valign: 'middle' },
    bodyStyles: { fillColor: [245, 245, 245], textColor: FIN_DARK, fontSize: 8, valign: 'middle' },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    footStyles: { fillColor: FIN_LIGHT, textColor: FIN_RED, fontStyle: 'bold', fontSize: 9 },
    columnStyles,
    margin: { left: 14, right: 14, bottom: 18 },
    // Page number + brand bar on every page
    didDrawPage: () => {
      doc.setFontSize(7);
      doc.setFont(undefined, 'normal');
      doc.setTextColor(150, 150, 150);
      doc.text(`${footerText} · RAVANI MURMURA`, 14, pageHeight - 10);
      doc.text(`Page ${doc.internal.getNumberOfPages()}`, pageWidth - 14, pageHeight - 10, { align: 'right' });
      doc.setFillColor(...FIN_LIGHT);
      doc.rect(14, pageHeight - 7, pageWidth - 28, 2, 'F');
    }
  });
};

const finSum = (rows, field, key, value) => rows
  .filter(r => key === undefined || r[key] === value)
  .reduce((s, r) => s + (Number(r[field]) || 0), 0);

/**
 * Expense report: totals by account (Personal / Bank / Cash) and by category, then every entry.
 * expenses: rows from /finance/expenses · categories: names to always list (even at Rs. 0) · from / to: 'YYYY-MM-DD' or ''
 */
export const generateExpenseReport = ({ expenses = [], categories = [], from = '', to = '' }) => {
  const doc = new jsPDF();
  const total = finSum(expenses, 'amount');
  finHeader(doc, 'EXPENSE REPORT', finPeriod(expenses.map(e => e.expenseDate), from, to));

  let y = finBreakdown(doc, 46, 'Expense Source Breakdown', [
    ['Personal', finRs(finSum(expenses, 'amount', 'paidFrom', 'Personal Bank'))],
    ['Bank', finRs(finSum(expenses, 'amount', 'paidFrom', 'Company Bank'))],
    ['Cash', finRs(finSum(expenses, 'amount', 'paidFrom', 'Cash'))]
  ]);
  const catNames = [...categories];
  expenses.forEach(e => { if (e.category && !catNames.includes(e.category)) catNames.push(e.category); });
  y = finBreakdown(doc, y, 'Category Breakdown', catNames.map(c => [c, finRs(finSum(expenses, 'amount', 'category', c))]));
  y = finTotalLine(doc, y - 2, `Total Expense (${expenses.length} ${expenses.length === 1 ? 'entry' : 'entries'}):`, finRs(total));

  finTable(doc, y, {
    head: ['#', 'Date', 'Paid To', 'Category', 'Description', 'Paid From', 'Amount'],
    body: expenses.map((e, i) => [
      i + 1,
      finShortDate(e.expenseDate),
      e.paidTo || '-',
      e.billNo ? `${e.category} (${e.billNo})` : e.category,
      [e.description, e.reference && `Ref ${e.reference}`].filter(Boolean).join(' · ') || '-',
      e.paidFrom,
      finRs(e.amount)
    ]),
    foot: [{ content: 'Total', colSpan: 6, styles: { halign: 'right' } }, finRs(total)],
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 24 },
      5: { cellWidth: 26 },
      6: { halign: 'right', cellWidth: 26, fontStyle: 'bold' }
    },
    empty: 'No expenses in this period',
    footerText: 'Computer generated expense report'
  });
  doc.save(`Expense_Report_${from || 'all'}_${to || 'all'}.pdf`);
};

/**
 * Collection report: money received from customers, by account (Personal / Bank / Cash) and by payment mode.
 * payments: rows from /finance/payments · stillDue: unpaid amount on sale bills (all time) · from / to: 'YYYY-MM-DD' or ''
 */
export const generateCollectionReport = ({ payments = [], stillDue = 0, from = '', to = '' }) => {
  const doc = new jsPDF();
  const total = finSum(payments, 'amount');
  finHeader(doc, 'COLLECTION REPORT', finPeriod(payments.map(p => p.paymentDate), from, to));

  let y = finBreakdown(doc, 46, 'Collection Account Breakdown', [
    ['Personal', finRs(finSum(payments, 'amount', 'account', 'Personal Bank'))],
    ['Bank', finRs(finSum(payments, 'amount', 'account', 'Company Bank'))],
    ['Cash', finRs(finSum(payments, 'amount', 'account', 'Cash'))]
  ]);
  const modes = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];
  payments.forEach(p => { if (p.mode && !modes.includes(p.mode)) modes.push(p.mode); });
  y = finBreakdown(doc, y, 'Payment Mode Breakdown', modes.map(m => [m, finRs(finSum(payments, 'amount', 'mode', m))]));
  y = finTotalLine(doc, y - 2, `Total Collected (${payments.length} ${payments.length === 1 ? 'receipt' : 'receipts'}):`, finRs(total));
  doc.setFontSize(9);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_MUTED);
  doc.text(`Still to collect on sale bills (all time): ${finRs(stillDue)}`, 14, y);
  y += 5;

  finTable(doc, y, {
    head: ['#', 'Date', 'Receipt', 'Sale Bill', 'Customer', 'Received In', 'Mode', 'Amount'],
    body: payments.map((p, i) => [
      i + 1,
      finShortDate(p.paymentDate),
      p.paymentId,
      p.billNo,
      p.partyName || '-',
      p.account || 'Cash',
      [p.mode, p.reference && `Ref ${p.reference}`].filter(Boolean).join(' · '),
      finRs(p.amount)
    ]),
    foot: [{ content: 'Total', colSpan: 7, styles: { halign: 'right' } }, finRs(total)],
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 23 },
      7: { halign: 'right', cellWidth: 24, fontStyle: 'bold' }
    },
    empty: 'No collections in this period',
    footerText: 'Computer generated collection report'
  });
  doc.save(`Collection_Report_${from || 'all'}_${to || 'all'}.pdf`);
};

/**
 * Sale book report: every sale bill with amount, received and due, plus totals by payment status.
 * bills: rows from /finance/sale-book · from / to: 'YYYY-MM-DD' or ''
 */
export const generateSaleBookReport = ({ bills = [], from = '', to = '' }) => {
  const doc = new jsPDF();
  const total = finSum(bills, 'total');
  const paid = finSum(bills, 'paid');
  const due = finSum(bills, 'due');
  finHeader(doc, 'SALE BOOK', finPeriod(bills.map(b => b.date), from, to));

  let y = finBreakdown(doc, 46, 'Sales Summary', [
    ['Total Sales', finRs(total)],
    ['Received', finRs(paid)],
    ['Due', finRs(due)],
    ['Profit', finRs(finSum(bills, 'profit'))],
    ['Bills', String(bills.length)]
  ]);
  const statusItem = (s) => {
    const rows = bills.filter(b => b.status === s);
    return [s, `${rows.length} ${rows.length === 1 ? 'bill' : 'bills'} · ${finRs(finSum(rows, 'total'))}`];
  };
  y = finBreakdown(doc, y, 'Payment Status Breakdown', [statusItem('Paid'), statusItem('Partial'), statusItem('Pending')]);
  y = finBreakdown(doc, y, 'Sold From', [
    ['Store', finRs(finSum(bills.filter(b => b.sellFrom !== 'Packaging Godown'), 'total'))],
    ['Godown', finRs(finSum(bills, 'total', 'sellFrom', 'Packaging Godown'))]
  ]);

  finTable(doc, y - 4, {
    head: ['#', 'Date', 'Bill No', 'Customer', 'Sold From', 'Amount', 'Received', 'Due', 'Status'],
    body: bills.map((b, i) => [
      i + 1,
      finShortDate(b.date),
      b.billNo,
      [b.partyName, b.partyMobile].filter(Boolean).join('\n'),
      b.sellFrom === 'Packaging Godown' ? 'Godown' : 'Store',
      finRs(b.total),
      finRs(b.paid),
      b.due > 0 ? finRs(b.due) : '-',
      b.status
    ]),
    foot: ['', '', '', '', { content: 'Total', styles: { halign: 'right' } }, finRs(total), finRs(paid), finRs(due), ''],
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 22 },
      5: { halign: 'right', fontStyle: 'bold' },
      6: { halign: 'right' },
      7: { halign: 'right' },
      8: { halign: 'center', cellWidth: 17 }
    },
    empty: 'No sale bills in this period',
    footerText: 'Computer generated sale book'
  });
  doc.save(`Sale_Book_${from || 'all'}_${to || 'all'}.pdf`);
};

// ==========================================================================
// TEAM & PAYROLL PDF REPORTS
// ==========================================================================

const teamHeader = (doc, title, period) => {
  const pageW = doc.internal.pageSize.width;
  doc.setFontSize(22);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_RED);
  doc.text('RAVANI', 14, 23);
  doc.setTextColor(...FIN_DARK);
  doc.text(' MURMURA', 44, 23);
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_MUTED);
  doc.text('FACTORY & WORKFORCE MANAGEMENT', 14, 28);

  const boxW = 86;
  const boxX = pageW - 14 - boxW;
  doc.setFillColor(...FIN_LIGHT);
  doc.rect(boxX, 11, boxW, 22, 'F');
  doc.setFontSize(11);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_RED);
  doc.text(title, boxX + 4, 18);
  doc.setFontSize(8);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_MUTED);
  doc.text(`Period: ${period}`, boxX + 4, 24);
  doc.text(`Printed: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`, boxX + 4, 29);
};

/**
 * 1. Staff Attendance PDF Report (Daily Attendance or Directory or Monthly Summary)
 */
export const generateStaffAttendanceReport = ({
  list = [],
  dateStr = '',
  summary = {},
  isMonthly = false,
  month = ''
}) => {
  const doc = new jsPDF();
  const title = isMonthly ? 'MONTHLY ATTENDANCE' : 'DAILY ATTENDANCE REPORT';
  const period = isMonthly ? (month || 'Current Month') : (dateStr ? finLongDate(dateStr) : 'Today');

  teamHeader(doc, title, period);

  let y = 42;
  if (!isMonthly) {
    const presentCount = summary.present ?? list.filter(i => i.status === 'Present').length;
    const halfCount = summary.halfDay ?? list.filter(i => i.status === 'Half Day').length;
    const absentCount = summary.absent ?? list.filter(i => i.status === 'Absent').length;
    const leaveCount = summary.paidLeave ?? list.filter(i => i.status === 'Paid Leave').length;

    y = finBreakdown(doc, y, 'Daily Attendance Summary', [
      ['Total Active Staff', String(list.length)],
      ['Present (1.0)', String(presentCount)],
      ['Half Day (0.5)', String(halfCount)],
      ['Absent (0.0)', String(absentCount)],
      ['Paid Leave (1.0)', String(leaveCount)]
    ]);

    finTable(doc, y - 2, {
      head: ['#', 'Emp ID', 'Staff Member', 'Role & Dept', 'Salary Type', 'Base Salary', 'Status', 'OT (Hrs)', 'Notes'],
      body: list.map((item, i) => [
        i + 1,
        item.employeeId || '-',
        item.name || '-',
        `${item.role || 'Worker'} (${item.department || 'General'})`,
        item.salaryType || 'Monthly',
        finRs(item.baseSalary),
        item.status || 'Present',
        item.overtimeHours ? `${item.overtimeHours} hrs` : '-',
        item.notes || '-'
      ]),
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 20 },
        4: { cellWidth: 20 },
        5: { halign: 'right', cellWidth: 24 },
        6: { halign: 'center', cellWidth: 22, fontStyle: 'bold' },
        7: { halign: 'center', cellWidth: 16 }
      },
      empty: 'No attendance records available for this date',
      footerText: 'Staff Attendance Report'
    });
  } else {
    // Monthly Summary table
    y = finBreakdown(doc, y, 'Monthly Attendance Overview', [
      ['Total Staff', String(list.length)],
      ['Month', month || 'Current']
    ]);

    finTable(doc, y - 2, {
      head: ['#', 'Emp ID', 'Staff Member', 'Role & Dept', 'Base Salary', 'Present', 'Half Days', 'Absent', 'Paid Leave', 'OT (Hrs)'],
      body: list.map((item, i) => [
        i + 1,
        item.member?.employeeId || '-',
        item.member?.name || '-',
        `${item.member?.role || '-'} (${item.member?.department || '-'})`,
        finRs(item.member?.baseSalary),
        String(item.present || 0),
        String(item.halfDay || 0),
        String(item.absent || 0),
        String(item.paidLeave || 0),
        item.totalOT ? `${item.totalOT} hrs` : '-'
      ]),
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 20 },
        4: { halign: 'right', cellWidth: 24 },
        5: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
        6: { halign: 'center', cellWidth: 16 },
        7: { halign: 'center', cellWidth: 16 },
        8: { halign: 'center', cellWidth: 18 },
        9: { halign: 'center', cellWidth: 16 }
      },
      empty: 'No attendance summary data for this month',
      footerText: 'Monthly Attendance Summary'
    });
  }

  const cleanName = (isMonthly ? `Monthly_Attendance_${month}` : `Staff_Attendance_${dateStr}`).replace(/[^\w-]/g, '_');
  doc.save(`${cleanName}.pdf`);
};

/**
 * 2. Staff Advance Report PDF (Member Balances or Full Advance History)
 */
export const generateStaffAdvanceReport = ({
  balances = [],
  summary = {},
  isHistory = false,
  advances = []
}) => {
  const doc = new jsPDF();
  const title = isHistory ? 'STAFF ADVANCE HISTORY' : 'STAFF ADVANCE STATEMENT';
  const period = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  teamHeader(doc, title, period);

  let y = 42;

  if (!isHistory) {
    const totalGiven = summary.totalGiven ?? balances.reduce((s, b) => s + (b.totalGiven || 0), 0);
    const totalDeducted = summary.totalDeducted ?? balances.reduce((s, b) => s + (b.totalDeducted || 0), 0);
    const pendingBalance = summary.pendingBalance ?? balances.reduce((s, b) => s + (b.pendingBalance || 0), 0);
    const staffWithPending = balances.filter(b => b.pendingBalance > 0).length;

    y = finBreakdown(doc, y, 'Advance Portfolio Summary', [
      ['Total Advances Given', finRs(totalGiven)],
      ['Settled in Salary', finRs(totalDeducted)],
      ['Pending Advance Balance', finRs(pendingBalance)],
      ['Staff with Pending Balance', `${staffWithPending} of ${balances.length}`]
    ]);

    finTable(doc, y - 2, {
      head: ['#', 'Emp ID', 'Staff Member', 'Role & Dept', 'Base Salary', 'Total Given', 'Deducted', 'Pending Balance', 'Status'],
      body: balances.map((b, i) => {
        const m = b.member || {};
        const isPending = (b.pendingBalance || 0) > 0;
        return [
          i + 1,
          m.employeeId || '-',
          m.name || '-',
          `${m.role || '-'} (${m.department || '-'})`,
          finRs(m.baseSalary),
          finRs(b.totalGiven),
          finRs(b.totalDeducted),
          finRs(b.pendingBalance),
          isPending ? 'Pending' : 'Clear'
        ];
      }),
      foot: [
        { content: 'Total', colSpan: 5, styles: { halign: 'right' } },
        finRs(totalGiven),
        finRs(totalDeducted),
        finRs(pendingBalance),
        ''
      ],
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 20 },
        4: { halign: 'right', cellWidth: 22 },
        5: { halign: 'right', cellWidth: 24 },
        6: { halign: 'right', cellWidth: 22 },
        7: { halign: 'right', cellWidth: 25, fontStyle: 'bold' },
        8: { halign: 'center', cellWidth: 18 }
      },
      empty: 'No staff advance balances found',
      footerText: 'Staff Advance Statement'
    });
  } else {
    // Advance History Transactions
    const totalAmount = advances.reduce((s, a) => s + (a.amount || 0), 0);
    const totalDeducted = advances.reduce((s, a) => s + (a.amountDeducted || 0), 0);
    const totalPending = totalAmount - totalDeducted;

    y = finBreakdown(doc, y, 'Advance Transactions Overview', [
      ['Total Given Amount', finRs(totalAmount)],
      ['Amount Deducted', finRs(totalDeducted)],
      ['Pending to Deduct', finRs(totalPending)],
      ['Total Entries', String(advances.length)]
    ]);

    finTable(doc, y - 2, {
      head: ['#', 'Date', 'Emp ID', 'Staff Member', 'Amount', 'Paid From', 'Mode', 'Purpose', 'Deducted', 'Status'],
      body: advances.map((a, i) => [
        i + 1,
        finShortDate(a.advanceDate || a.createdAt),
        a.member?.employeeId || '-',
        a.member?.name || '-',
        finRs(a.amount),
        a.paidFrom || 'Cash',
        a.paymentMode || 'Cash',
        a.reason || 'Advance',
        finRs(a.amountDeducted || 0),
        a.status || 'Pending'
      ]),
      foot: [
        { content: 'Total', colSpan: 4, styles: { halign: 'right' } },
        finRs(totalAmount),
        '',
        '',
        '',
        finRs(totalDeducted),
        ''
      ],
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 22 },
        2: { cellWidth: 18 },
        4: { halign: 'right', cellWidth: 22, fontStyle: 'bold' },
        8: { halign: 'right', cellWidth: 22 },
        9: { halign: 'center', cellWidth: 18 }
      },
      empty: 'No advance transactions recorded',
      footerText: 'Staff Advance Transaction History'
    });
  }

  const cleanName = (isHistory ? `Staff_Advance_History` : `Staff_Advance_Balances`).replace(/[^\w-]/g, '_');
  doc.save(`${cleanName}_${new Date().toISOString().slice(0, 10)}.pdf`);
};

/**
 * 3. Monthly Payroll Statement PDF (Landscape orientation with full breakdown)
 */
export const generateMonthlyPayrollReport = ({
  payrolls = [],
  month = '',
  summary = {}
}) => {
  const doc = new jsPDF('landscape');
  const monthTitle = month || 'Current Month';

  teamHeader(doc, 'MONTHLY PAYROLL STATEMENT', monthTitle);

  const totalGross = summary.totalGross ?? payrolls.reduce((s, p) => s + (p.grossEarned || 0), 0);
  const totalBonus = summary.totalBonus ?? payrolls.reduce((s, p) => s + (p.bonus || 0) + (p.overtimePay || 0), 0);
  const totalAdvDed = summary.totalAdvanceDeducted ?? payrolls.reduce((s, p) => s + (p.advanceDeducted || 0), 0);
  const totalNet = summary.totalNetPayable ?? payrolls.reduce((s, p) => s + (p.netPayable || 0), 0);
  const totalPaid = summary.totalPaid ?? payrolls.reduce((s, p) => s + (p.amountPaid || 0), 0);
  const totalBalDue = summary.totalBalanceDue ?? payrolls.reduce((s, p) => s + (p.balanceDue || 0), 0);

  let y = finBreakdown(doc, 40, 'Payroll Financial Summary', [
    ['Total Staff', String(payrolls.length)],
    ['Total Gross Salary', finRs(totalGross)],
    ['Advance Deducted', finRs(totalAdvDed)],
    ['Bonus & Overtime', finRs(totalBonus)],
    ['Total Net Payable', finRs(totalNet)],
    ['Total Salary Paid', finRs(totalPaid)],
    ['Remaining Balance Due', finRs(totalBalDue)]
  ]);

  finTable(doc, y - 2, {
    head: [
      '#',
      'Emp ID',
      'Staff Member',
      'Role & Dept',
      'Wage Structure',
      'Attendance',
      'Gross Salary',
      'Bonus / OT',
      'Adv. Deducted',
      'Other Ded.',
      'Net Payable',
      'Paid Amount',
      'Balance Due',
      'Status'
    ],
    body: payrolls.map((p, i) => {
      const m = p.member || {};
      const bonusOt = (p.bonus || 0) + (p.overtimePay || 0);
      return [
        i + 1,
        m.employeeId || '-',
        m.name || '-',
        `${m.role || '-'} (${m.department || '-'})`,
        `${finRs(p.baseSalary)} ${p.salaryType === 'Daily' ? '/d' : '/m'}`,
        `${p.presentDays || 0}/${p.totalDaysInMonth || 30}d`,
        finRs(p.grossEarned),
        bonusOt > 0 ? `+${finRs(bonusOt)}` : '-',
        p.advanceDeducted > 0 ? `-${finRs(p.advanceDeducted)}` : '-',
        p.otherDeductions > 0 ? `-${finRs(p.otherDeductions)}` : '-',
        finRs(p.netPayable),
        finRs(p.amountPaid || 0),
        finRs(p.balanceDue || 0),
        p.status || 'Unpaid'
      ];
    }),
    foot: [
      { content: 'Total', colSpan: 6, styles: { halign: 'right' } },
      finRs(totalGross),
      bonusOtTotal(payrolls) > 0 ? `+${finRs(bonusOtTotal(payrolls))}` : '-',
      totalAdvDed > 0 ? `-${finRs(totalAdvDed)}` : '-',
      '-',
      finRs(totalNet),
      finRs(totalPaid),
      finRs(totalBalDue),
      ''
    ],
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 18 },
      5: { halign: 'center', cellWidth: 18 },
      6: { halign: 'right', cellWidth: 23 },
      7: { halign: 'right', cellWidth: 20 },
      8: { halign: 'right', cellWidth: 22 },
      9: { halign: 'right', cellWidth: 20 },
      10: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
      11: { halign: 'right', cellWidth: 22 },
      12: { halign: 'right', cellWidth: 24, fontStyle: 'bold' },
      13: { halign: 'center', cellWidth: 18 }
    },
    empty: 'No payroll records generated for this month. Click "Generate / Recalculate Payroll".',
    footerText: 'Monthly Payroll Statement'
  });

  const cleanMonth = (month || 'month').replace(/[^\w-]/g, '_');
  doc.save(`Monthly_Payroll_${cleanMonth}.pdf`);
};

const bonusOtTotal = (payrolls) => payrolls.reduce((s, p) => s + (p.bonus || 0) + (p.overtimePay || 0), 0);

/**
 * 4. Single Member Monthly Attendance PDF Report
 */
export const generateSingleMemberAttendancePDF = ({
  member = {},
  month = '',
  records = {},
  summary = {}
}) => {
  const doc = new jsPDF();
  const monthTitle = month || 'Current Month';

  teamHeader(doc, 'STAFF ATTENDANCE REPORT', monthTitle);

  let y = finBreakdown(doc, 40, 'Staff Member Details', [
    ['Staff Member', member.name || '-'],
    ['Employee ID', member.employeeId || '-'],
    ['Role & Dept', `${member.role || '-'} (${member.department || '-'})`],
    ['Salary Structure', `${finRs(member.baseSalary)} ${member.salaryType === 'Daily' ? '/ Day' : '/ Month'}`],
    ['Phone', member.phone ? `+91 ${member.phone}` : '-']
  ]);

  y = finBreakdown(doc, y, 'Monthly Attendance Summary', [
    ['Present Days (P)', String(summary.present || 0)],
    ['Half Days (H)', String(summary.halfDay || 0)],
    ['Absent Days (A)', String(summary.absent || 0)],
    ['Paid Leaves (L)', String(summary.paidLeave || 0)],
    ['Total Days Counted', `${summary.totalDayValue || 0} days`],
    ['Total Overtime', `${summary.totalOT || 0} hrs`]
  ]);

  // Sort dates
  const dateKeys = Object.keys(records).sort();
  const dayRows = dateKeys.map(d => {
    const rec = records[d];
    const dayOfWeek = new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short' });
    return [
      finShortDate(d),
      dayOfWeek,
      rec?.status || 'Present',
      rec?.dayValue !== undefined ? `${rec.dayValue} day` : '1.0 day',
      rec?.overtimeHours > 0 ? `${rec.overtimeHours} hrs` : '-',
      rec?.notes || '-'
    ];
  });

  finTable(doc, y - 2, {
    head: ['Date', 'Day', 'Attendance Status', 'Day Value', 'Overtime (Hrs)', 'Notes'],
    body: dayRows,
    columnStyles: {
      0: { cellWidth: 26 },
      1: { cellWidth: 20 },
      2: { cellWidth: 32, fontStyle: 'bold' },
      3: { halign: 'center', cellWidth: 22 },
      4: { halign: 'center', cellWidth: 24 }
    },
    empty: 'No attendance records logged for this month',
    footerText: `Individual Attendance Report · ${member.name || 'Staff'}`
  });

  const cleanName = `${(member.name || 'Staff').replace(/[^\w-]/g, '_')}_Attendance_${month}`.replace(/[^\w-]/g, '_');
  doc.save(`${cleanName}.pdf`);
};

/**
 * 5. Single Member Advance Statement PDF
 */
export const generateSingleMemberAdvancePDF = ({
  member = {},
  totalGiven = 0,
  totalDeducted = 0,
  pendingBalance = 0,
  advances = []
}) => {
  const doc = new jsPDF();
  const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  teamHeader(doc, 'STAFF ADVANCE STATEMENT', dateStr);

  let y = finBreakdown(doc, 40, 'Staff Member Details', [
    ['Staff Member', member.name || '-'],
    ['Employee ID', member.employeeId || '-'],
    ['Role & Dept', `${member.role || '-'} (${member.department || '-'})`],
    ['Base Salary', finRs(member.baseSalary)],
    ['Phone', member.phone ? `+91 ${member.phone}` : '-']
  ]);

  y = finBreakdown(doc, y, 'Advance Balance Overview', [
    ['Total Advances Taken', finRs(totalGiven)],
    ['Deducted in Salary', finRs(totalDeducted)],
    ['Pending Advance Balance', finRs(pendingBalance)],
    ['Current Status', pendingBalance > 0 ? 'Pending Balance' : 'Fully Clear']
  ]);

  finTable(doc, y - 2, {
    head: ['#', 'Date', 'Amount', 'Paid From', 'Payment Mode', 'Purpose', 'Deducted', 'Status'],
    body: advances.map((a, i) => [
      i + 1,
      finShortDate(a.advanceDate || a.createdAt),
      finRs(a.amount),
      a.paidFrom || 'Cash',
      a.paymentMode || 'Cash',
      a.reason || 'Advance',
      finRs(a.amountDeducted || 0),
      a.status || 'Pending'
    ]),
    foot: [
      { content: 'Total', colSpan: 2, styles: { halign: 'right' } },
      finRs(totalGiven),
      '',
      '',
      '',
      finRs(totalDeducted),
      ''
    ],
    columnStyles: {
      0: { halign: 'center', cellWidth: 8 },
      1: { cellWidth: 24 },
      2: { halign: 'right', cellWidth: 25, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 24 },
      7: { halign: 'center', cellWidth: 20 }
    },
    empty: 'No advance entries recorded for this team member',
    footerText: `Individual Advance Statement · ${member.name || 'Staff'}`
  });

  const cleanName = `${(member.name || 'Staff').replace(/[^\w-]/g, '_')}_Advance_Statement`.replace(/[^\w-]/g, '_');
  doc.save(`${cleanName}.pdf`);
};

/**
 * 6. Single Member Payslip / Salary Slip PDF
 */
export const generateSingleMemberPayslipPDF = (payroll) => {
  if (!payroll) return;
  const doc = new jsPDF();
  const m = payroll.member || {};
  const monthTitle = payroll.monthLabel || payroll.month || 'Current Month';

  teamHeader(doc, 'SALARY SLIP / PAY VOUCHER', monthTitle);

  let y = finBreakdown(doc, 40, 'Employee & Wage Information', [
    ['Employee Name', m.name || '-'],
    ['Employee ID', m.employeeId || '-'],
    ['Role & Dept', `${m.role || '-'} (${m.department || '-'})`],
    ['Salary Structure', `${finRs(payroll.baseSalary)} ${payroll.salaryType === 'Daily' ? '/ Day' : '/ Month'}`],
    ['Bank / UPI Details', [m.bankName, m.accountNo && `A/C ${m.accountNo}`, m.upiId].filter(Boolean).join(' · ') || 'Cash']
  ]);

  y = finBreakdown(doc, y, 'Monthly Attendance Breakdown', [
    ['Total Days in Month', `${payroll.totalDaysInMonth || 30} days`],
    ['Present Days', `${payroll.presentDays || 0} days`],
    ['Half Days', `${payroll.halfDays || 0} half days`],
    ['Absent Days', `${payroll.absentDays || 0} days`],
    ['Paid Leaves', `${payroll.paidLeaveDays || 0} days`],
    ['Overtime Hours', `${payroll.overtimeHours || 0} hrs`]
  ]);

  const totalEarnings = (payroll.grossEarned || 0) + (payroll.bonus || 0) + (payroll.overtimePay || 0);
  const totalDeductions = (payroll.advanceDeducted || 0) + (payroll.otherDeductions || 0);

  // Earnings & Deductions Table
  finTable(doc, y - 2, {
    head: ['Earnings Component', 'Amount (Rs.)', 'Deduction Component', 'Amount (Rs.)'],
    body: [
      ['Gross Salary Earned', finRs(payroll.grossEarned), 'Advance Deducted', payroll.advanceDeducted > 0 ? `-${finRs(payroll.advanceDeducted)}` : '-'],
      ['Bonus / Allowance', payroll.bonus > 0 ? `+${finRs(payroll.bonus)}` : '-', 'Leave / Other Deductions', payroll.otherDeductions > 0 ? `-${finRs(payroll.otherDeductions)}` : '-'],
      ['Overtime Pay', payroll.overtimePay > 0 ? `+${finRs(payroll.overtimePay)}` : '-', '', '']
    ],
    foot: [
      'Total Earnings',
      finRs(totalEarnings),
      'Total Deductions',
      finRs(totalDeductions)
    ],
    columnStyles: {
      0: { cellWidth: 50 },
      1: { halign: 'right', cellWidth: 40, fontStyle: 'bold' },
      2: { cellWidth: 50 },
      3: { halign: 'right', cellWidth: 40, fontStyle: 'bold' }
    },
    empty: 'No salary details',
    footerText: `Monthly Salary Voucher · ${m.name || 'Employee'}`
  });

  const finalY = (doc.lastAutoTable?.finalY || y + 40) + 8;

  // Net Payable & Balance Due Highlight Box
  doc.setFillColor(...FIN_LIGHT);
  doc.rect(14, finalY, doc.internal.pageSize.width - 28, 22, 'F');
  doc.setFontSize(10);
  doc.setFont(undefined, 'bold');
  doc.setTextColor(...FIN_DARK);
  doc.text('Net Payable Salary:', 18, finalY + 8);
  doc.setTextColor(...FIN_RED);
  doc.text(finRs(payroll.netPayable), 55, finalY + 8);

  doc.setTextColor(...FIN_DARK);
  doc.text('Paid Amount:', 18, finalY + 16);
  doc.setTextColor(4, 120, 87);
  doc.text(finRs(payroll.amountPaid || 0), 45, finalY + 16);

  doc.setTextColor(...FIN_DARK);
  doc.text('Remaining Balance Due:', 110, finalY + 8);
  doc.setTextColor(payroll.balanceDue > 0 ? 180 : 4, payroll.balanceDue > 0 ? 83 : 120, payroll.balanceDue > 0 ? 9 : 87);
  doc.text(finRs(payroll.balanceDue || 0), 160, finalY + 8);

  doc.setTextColor(...FIN_DARK);
  doc.text('Payment Status:', 110, finalY + 16);
  doc.setFont(undefined, 'bold');
  doc.text(payroll.status || 'Unpaid', 145, finalY + 16);

  // Signature Block
  const sigY = finalY + 36;
  doc.setFontSize(8.5);
  doc.setFont(undefined, 'normal');
  doc.setTextColor(...FIN_DARK);
  doc.text('____________________________', 24, sigY);
  doc.text('Authorized Signatory', 28, sigY + 5);

  doc.text('____________________________', doc.internal.pageSize.width - 70, sigY);
  doc.text('Employee Signature', doc.internal.pageSize.width - 66, sigY + 5);

  const cleanName = `${(m.name || 'Employee').replace(/[^\w-]/g, '_')}_Salary_Slip_${payroll.month || 'month'}`.replace(/[^\w-]/g, '_');
  doc.save(`${cleanName}.pdf`);
};


