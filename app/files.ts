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
type Alignment = "left" | "center" | "right";
type Row = {
  text: string;
  size: number;
  height: number;
  ink: string;
  bold: boolean;
  heading?: boolean;
  keep?: boolean;
};

export async function resumePDF(
  r: Resume,
  m: number,
  lang: number,
  free: boolean,
  photo: string,
  size: number,
  align: Alignment,
  layout: { offsetX: number; offsetY: number; breakAfter: number },
) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ format: "a4", unit: "mm", compress: true });
  const color = models[m][1],
    width = 174,
    left = 18;
  const lines = (
    value: string,
    pt: number,
    bold: boolean,
    w: number,
  ): string[] => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(pt);
    return value
      .split(/\r\n?|\n|\u2028|\u2029/)
      .flatMap((line) =>
        line.trim() ? doc.splitTextToSize(line.trim(), w) : [""],
      );
  };
  const headerWidth = photo ? 143 : width;
  let y = 21 + Math.max(-5, Math.min(11, layout.offsetY * 0.265));
  const dx = Math.max(-7, Math.min(7, layout.offsetX * 0.265));
  const parts = r.name.trim().split(/[ \t]+/);
  const name =
    layout.breakAfter > 0 && layout.breakAfter < parts.length
      ? parts.slice(0, layout.breakAfter).join(" ") +
        "\n" +
        parts.slice(layout.breakAfter).join(" ")
      : r.name;
  function header(
    value: string,
    pt: number,
    bold: boolean,
    ink: string,
    offset = 0,
  ) {
    if (!value.trim()) return;
    const w = headerWidth - Math.abs(offset);
    for (const line of lines(value, pt, bold, w)) {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      const origin = left + Math.max(0, offset);
      doc
        .setTextColor(ink)
        .text(
          line,
          origin + (align === "left" ? 0 : align === "center" ? w / 2 : w),
          y,
          { align },
        );
      y += pt * 0.44;
    }
  }
  if (photo) doc.addImage(photo, "JPEG", 168, 12, 23, 29);
  header(name, Math.min(29, size * 0.56), true, color, dx);
  header(r.role, 14, true, "#162e47");
  header(
    [r.email, r.phone, r.city].filter(Boolean).join("   |   "),
    10.5,
    false,
    "#42566a",
  );
  y = Math.max(y, photo ? 45 : 0);
  // Measure again after wrapping at each size. Never add a page just to fill space.
  const measure = (pt: number, leading: number, gap: number) => {
    const rows: Row[] = [];
    for (const key of sections(m)) {
      const value = r[key];
      if (!value.trim()) continue;
      rows.push({
        text: headings[key][lang],
        size: pt + 2,
        height: gap + 8,
        ink: color,
        bold: true,
        heading: true,
        keep: true,
      });
      let first = true;
      for (const paragraph of value.trim().split(/\r\n?|\n|\u2028|\u2029/)) {
        const t = paragraph.trim();
        const bullet = /^[•*–—-]\s*/.test(t);
        const period =
          key === "experience" &&
          !bullet &&
          /^(?:(?:período|de)\s*:?\s*)?(?:(?:[a-zA-ZçÇéÉ]{3,12}\.?\s+(?:de\s+)?)|(?:\d{1,2}[./-]))?(?:19|20)\d{2}\b/.test(
            t,
          );
        const job =
          key === "experience" &&
          !!t &&
          !bullet &&
          !period &&
          (first || /\s[–—|\-]\s/.test(t));
        const bold = job || period;
        const size = period ? pt - 1 : job ? pt + 0.5 : pt;
        for (const text of lines(t, size, bold, width)) {
          rows.push({
            text,
            size,
            height: text ? size * leading : pt * leading * 0.65,
            ink: period ? color : job ? "#172b40" : "#223048",
            bold,
            keep: bold,
          });
        }
        first = !t;
      }
    }
    return rows;
  };
  let rows: Row[] = [];
  for (const [pt, leading, gap] of [
    [13, 0.57, 11],
    [12.5, 0.54, 9],
    [12, 0.51, 7],
    [11.5, 0.48, 6],
    [11, 0.46, 5],
  ]) {
    rows = measure(pt, leading, gap);
    if (y + rows.reduce((sum, row) => sum + row.height, 0) <= 277) break;
  }
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let required = row.height;
    for (let j = i; rows[j]?.keep && rows[j + 1] && j < i + 3; j++)
      required += rows[j + 1].height;
    if (y + required > 277) {
      doc.addPage();
      y = 18;
    }
    if (row.heading) {
      y += row.height - 8;
      doc
        .setDrawColor(color)
        .setLineWidth(0.32)
        .line(left, y - 6, 192, y - 6);
    }
    doc
      .setFont("helvetica", row.bold ? "bold" : "normal")
      .setTextColor(row.ink)
      .setFontSize(row.size);
    if (row.text) doc.text(row.text, left, y);
    y += row.heading ? 8 : row.height;
  }
  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    doc.setFillColor(color).rect(0, 0, 210, 2, "F");
    doc.setDrawColor("#d6e0ea").setLineWidth(0.25).line(left, 282, 192, 282);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor("#63768a");
    if (free) doc.text("PRONTODOC GRÁTIS", left, 288);
    doc.text(page + " / " + count, 192, 288, { align: "right" });
  }
  return doc.output("blob");
}
