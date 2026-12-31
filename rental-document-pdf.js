const ink = "#202734";
const muted = "#526073";
const line = "#d1d8df";
const themes = {
  invoice: ["#204f95", "#e9f1fc"],
  receipt: ["#126048", "#e5f5ee"],
  act: ["#7c4820", "#f7efdf"],
  contract: ["#263854", "#edf1f7"]
};
let assets;
function loadAssets() {
  if (!assets) {
    const library = window.jspdf?.jsPDF ? Promise.resolve() : new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("./document-assets/jspdf-4.2.1.min.js", import.meta.url);
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error("PDF library unavailable"));
      };
      document.head.append(script);
    });
    const font = fetch(new URL("./document-assets/DejaVuSans.ttf", import.meta.url)).then(async response => {
      if (!response.ok) throw new Error("PDF font unavailable");
      const data = new Uint8Array(await response.arrayBuffer());
      let bytes = "";
      for (let offset = 0; offset < data.length; offset += 8192) {
        bytes += String.fromCharCode(...data.subarray(offset, offset + 8192));
      }
      return btoa(bytes);
    });
    assets = Promise.all([library, font]).catch(error => {
      assets = null;
      throw error;
    });
  }
  return assets;
}

export async function createRentalPdf(doc) {
  const receipt = doc.kind === "receipt";
  const act = doc.kind === "act";
  const contract = doc.kind === "contract" || doc.kind === "legal";
  const [accent,tint] = themes[doc.kind] || themes.contract;
  const left = receipt ? 80 : 44;
  const right = 595 - left;
  const width = right - left;
  const [, font] = await loadAssets();
  const pdf = new window.jspdf.jsPDF({unit:"pt",format:"a4",compress:true,putOnlyUsedFonts:true});
  pdf.addFileToVFS("DejaVuSans.ttf",font);
  pdf.addFont("DejaVuSans.ttf","DejaVu","normal");
  pdf.setFont("DejaVu","normal");
  pdf.setProperties({title:doc.title,author:"МосМесто",subject:"Демонстрационный образец"});
  const pageHeight = pdf.internal.pageSize.getHeight();
  const bottom = pageHeight - 55;
  let y;

  function useText(size, color) {
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  }
  function text(value, x, baseline, size, color, options) {
    useText(size,color);
    pdf.text(value,x,baseline,options);
  }
  function rule(baseline) {
    pdf.setDrawColor(line);
    pdf.setLineWidth(.55);
    pdf.line(left,baseline,right,baseline);
  }
  function header() {
    pdf.setFillColor(accent);
    if (contract) {
      pdf.rect(left,12,width,1,"F");
      pdf.rect(left,15,width,2,"F");
    } else {
      pdf.rect(left,0,width,5,"F");
    }
    text("МосМесто",left,36,16,accent);
    text("ДЕМОНСТРАЦИОННЫЙ ОБРАЗЕЦ",right,35,8,muted,{align:"right"});
    rule(46);
    y = 63;
  }
  function ensureSpace(height) {
    if (y + height > bottom) {
      pdf.addPage();
      header();
    }
  }
  function wrap(value, size, maxWidth) {
    pdf.setFontSize(size);
    return pdf.splitTextToSize(String(value || ""), maxWidth);
  }
  function paragraph(value, size, color) {
    for (const part of wrap(value,size,width)) {
      ensureSpace(size + 6);
      text(part,left,y + size,size,color);
      y += size + 5;
    }
  }
  function row(values, labelWidth, style = "") {
    const size = style === "total" ? 11 : 9.5;
    const step = act && !style ? 20 : size + 4;
    const inner = 7;
    const labels = wrap(values[0],size,labelWidth - 2*inner);
    const contents = wrap(values[1],size,width - labelWidth - 2*inner);
    const numeric = style === "amount" || style === "total" || style === "amount-head";
    let at = 0;
    const count = Math.max(labels.length,contents.length,1);
    // Keep ordinary rows together and allow unusually long fields to continue on a new page.
    if (count * step + 8 < bottom - 63) ensureSpace(count * step + 8);
    while (at < count) {
      ensureSpace(step + 8);
      const slots = Math.min(count - at,Math.floor((bottom - y - 8) / step));
      const height = slots * step + 8;
      if (style.endsWith("head") || style === "total") {
        pdf.setFillColor(tint);
        pdf.rect(left,y,width,height,"F");
      }
      if (act && style !== "field") {
        pdf.setDrawColor("#b7ac9a");
        pdf.rect(left,y,width,height);
        pdf.line(left+labelWidth,y,left+labelWidth,y+height);
      }
      for (let n = 0; n < slots; n++) {
        const baseline = y + size + 4 + n * step;
        if (labels[at+n]) text(labels[at+n],left + inner,baseline,size,style === "field" ? muted : ink);
        if (contents[at+n]) text(contents[at+n],numeric ? right - inner : left + labelWidth + inner,baseline,size,ink,
          numeric ? {align:"right"} : undefined);
      }
      y += height;
      rule(y);
      at += slots;
    }
  }

  header();
  if (contract || receipt) {
    for (const [value,size] of [[doc.title,21],[doc.meta,10]]) {
      for (const part of wrap(value,size,width)) {
        text(part,297.5,y+size,size,ink,{align:"center"});
        y += size + 6;
      }
    }
  } else {
    paragraph(doc.title,22,ink);
    paragraph(doc.meta,10,muted);
  }
  if (doc.summary) {
    y += 6;
    pdf.setFillColor(tint);
    pdf.rect(left,y,width,37,"F");
    text(receipt ? "Оплачено" : "К оплате",left+10,y+23,11,accent);
    text(doc.summary,right-10,y+25,19,accent,{align:"right"});
    y += 37;
  }
  y += 6;
  for (const block of doc.blocks) {
    ensureSpace(55);
    y += 9;
    paragraph(block.title,12,accent);
    if (block.fields) {
      for (const field of block.fields) row(field,130,"field");
    }
    if (block.table) {
      const total = block.table.total;
      const labelWidth = total ? width - 146 : 218;
      row(block.table.columns,labelWidth,total ? "amount-head" : "head");
      for (const values of block.table.rows) row(values,labelWidth,total ? "amount" : "");
      if (total) row(total,labelWidth,"total");
    }
    for (const note of block.notes || []) {
      y += 4;
      paragraph(note,9.5,ink);
    }
    for (let i=0; i<(block.lines || 0); i++) {
      ensureSpace(18);
      y += 18;
      rule(y);
    }
  }
  if (doc.notice) {
    y += 10;
    paragraph(doc.notice,10,accent);
  }
  if (doc.signatures) {
    ensureSpace(58);
    y += 37;
    const middle = left + width/2;
    pdf.setDrawColor(muted);
    pdf.line(left,y,middle-15,y);
    pdf.line(middle+15,y,right,y);
    text(doc.signatures[0],left,y+13,9,muted);
    text(doc.signatures[1],middle+15,y+13,9,muted);
  }
  const pages = pdf.getNumberOfPages();
  for (let page=1; page<=pages; page++) {
    pdf.setPage(page);
    rule(pageHeight-39);
    text("Образец для ознакомления",left,pageHeight-24,8,muted);
    text(page+" / "+pages,right,pageHeight-24,8,muted,{align:"right"});
  }
  return pdf.output("blob");
}
