import html2pdf from 'html2pdf.js';

export async function exportToPDF(elementId: string, filename: string) {
  const element = document.getElementById(elementId);
  if (!element) return;

  const opt = {
    margin: [15, 12, 15, 12] as [number, number, number, number],
    filename: `${filename.trim().replace(/[^a-z0-9\u0980-\u09FF\s]/gi, '').replace(/\s+/g, '_')}.pdf`,
    image: { type: 'jpeg' as const, quality: 0.92 },
    html2canvas: { 
      scale: 2, 
      useCORS: true, 
      letterRendering: true,
      allowTaint: false,
      scrollX: 0,
       scrollY: 0,
      logging: false,
      backgroundColor: '#ffffff'
    },
    jsPDF: { 
      unit: 'mm' as const, 
      format: 'a4' as const, 
      orientation: 'portrait' as const,
      compress: true
    },
    pagebreak: { 
      mode: ['css', 'avoid-all', 'legacy'],
      avoid: ['h1', 'h2', 'h3', 'p', 'table', 'blockquote', 'li', '.keep-together']
    }
  };

  try {
    // Basic optimization: ensure the element is visible for the capture
    await html2pdf().set(opt).from(element).save();
  } catch (error) {
    console.error("PDF generation error:", error);
    throw error;
  }
}
