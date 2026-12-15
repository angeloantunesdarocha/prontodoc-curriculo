import { headings, models, sections, type Resume } from "../lib/career";
export async function readFile(file: File) {
  if (file.size > 5e6) throw Error("O limite é 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) {
    const { unzipSync, strFromU8 } = await import("fflate");
    const data = unzipSync(bytes, {
      filter: (f) => f.name === "word/document.xml" && f.originalSize < 6e6,
    })["word/document.xml"];
    if (!data) throw Error();
    const xml = new DOMParser().parseFromString(
      strFromU8(data),
      "application/xml",
    );
    return Array.from(
      xml.getElementsByTagNameNS("*", "p"),
      (p) => p.textContent,
    ).join("\n");
  }
  if (!/\.pdf$/i.test(file.name)) throw Error();
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  try {
    if (pdf.numPages > 20) throw Error();
    let raw = "";
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      for (const item of (await page.getTextContent()).items)
        if ("str" in item) raw += item.str + (item.hasEOL ? "\n" : " ");
      raw += "\n";
    }
    return raw.trim();
  } finally {
    await pdf.cleanup();
  }
}
export async function documentPDF(
  title: string,
  subtitle: string,
  groups: string[][],
  mark = false,
  color = "#174982",
  photo = "",
  font = 21,
  align: "left" | "center" | "right" = "left",
  layout = { offsetX: 0, offsetY: 0, breakAfter: 0 },
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  let y = 22 + Math.max(-7, Math.min(12, layout.offsetY * 0.265));
  function room(h: number) {
    if (y + h > 275) {
      doc.addPage();
      y = 22;
    }
  }
  function write(
    text: string,
    size: number,
    bold = false,
    ink = "#223048",
    alignment: "left" | "center" | "right" = "left",
  ) {
    doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(ink);
    const width = photo && y < 51 ? 143 : 170;
    for (const line of doc.splitTextToSize(text, width)) {
      room(size * 0.46);
      doc.text(
        line,
        20 +
          (text === title
            ? Math.max(-9, Math.min(9, layout.offsetX * 0.265))
            : 0) +
          (alignment === "left"
            ? 0
            : alignment === "center"
              ? width / 2
              : width),
        y,
        { align: alignment },
      );
      y += size * 0.46;
    }
  }
  if (photo) doc.addImage(photo, "JPEG", 167, 14, 23, 29);
  const parts = title.trim().split(/\s+/);
  if (layout.breakAfter > 0 && layout.breakAfter < parts.length)
    title =
      parts.slice(0, layout.breakAfter).join(" ") +
      "\n" +
      parts.slice(layout.breakAfter).join(" ");
  write(title, font, true, color, align);
  if (subtitle) write(subtitle, 10, false, "#314152", align);
  if (photo) y = Math.max(y, 47);
  for (const [label, value] of groups) {
    if (!value?.trim()) continue;
    room(22);
    y += 6;
    doc.setDrawColor(color).line(20, y - 5, 190, y - 5);
    write(label, 13, true, color);
    write(value, 11);
  }
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc
      .setTextColor("#727b89")
      .setFontSize(9)
      .text(
        (mark ? "PRONTODOC GRÁTIS    |    " : "") + i + " / " + total,
        190,
        287,
        { align: "right" },
      );
    if (mark)
      doc
        .setTextColor("#b3bac7")
        .setFontSize(14)
        .text("ProntoDoc • versão gratuita", 20, 287);
  }
  doc.save("ProntoDoc.pdf");
}
export function resumePDF(
  r: Resume,
  m: number,
  lang: number,
  free: boolean,
  photo: string,
  size: number,
  align: "left" | "center" | "right",
  layout: { offsetX: number; offsetY: number; breakAfter: number },
) {
  return documentPDF(
    r.name,
    [r.role, r.email, r.phone, r.city].filter(Boolean).join("  |  "),
    sections(m).map((k) => [headings[k][lang], r[k]]),
    free,
    models[m][1],
    photo,
    Math.min(29, size * 0.56),
    align,
    layout,
  );
}
