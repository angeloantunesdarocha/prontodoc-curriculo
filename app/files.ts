import {
  licenseCategory,
  skillLabel,
  extraLabels,
  modelExtras,
  type Extra,
} from "../lib/templates";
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
export { interviewReportPDF } from "./interviewPDF";
// Only annotate explicit profile fields. Never fetch or resolve user input.
export function profileURI(raw: string, github = false) {
  const value = raw.trim();
  if (github && /^@?[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i.test(value))
    return "https://github.com/" + value.replace(/^@/, "");
  if (!/^(?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}(?:[/?#][^\s\\<>"']*)?$/i.test(value)
    || /[\u0000-\u001f\u007f]|%(?:0a|0d|00)|%(?![0-9a-f]{2})/i.test(value)) return;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    if (/(^|\.)(example\.(com|net|org)|localhost|invalid|test|example|local|internal|lan|onion)$/i.test(url.hostname)
      || /(^|\.)(xn--|exemplo\.|seusite\.|ficticio\.)/i.test(url.hostname)) return;
    return url.href;
  } catch { return; }
}

function profileParts(text: string, github: boolean) {
  const parts = text.split(/(\s+|\s*[|;]\s*)/);
  return parts.map((part, i) => {
    const previous = parts.slice(0, i).join("").trimEnd();
    const context = github || /(?:^|\s)github\s*[:·]$/i.test(previous);
    const url = profileURI(part, context && (github ? text === part : true));
    return { part, url };
  });
}

type Row = {
  urls?: { url: string; offset: number; width: number }[];
  text: string;
  size: number;
  h: number;
  bold?: boolean;
  ink?: string;
  title?: boolean;
  keep?: boolean;
  tags?: { text: string; x: number; w: number }[];
  serif?: boolean;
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
  const { jsPDF, GState } = await import("jspdf");
  const doc = new jsPDF({ format: "a4", unit: "mm", compress: true });
  const [classic, exec, modern, junior, ops, academic, ats, intl] = models.map(
    (_, i) => i === m,
  );
  const color = models[m][1],
    ink = ats ? "#141414" : "#23374b";
  const left = ops ? 22 : 18,
    right = 192;
  const bodyLeft = intl ? 58 : junior ? 26 : left;
  const maxWidth = right - bodyLeft;
  if (ats) photo = "";
  function font(pt: number, bold = false, serif = false) {
    return doc
      .setFont(serif ? "times" : "helvetica", bold ? "bold" : "normal")
      .setFontSize(pt);
  }
  function lines(
    value: string,
    pt: number,
    bold: boolean,
    w: number,
    serif = false,
  ): string[] {
    font(pt, bold, serif);
    return value
      .split(/\r\n?|\n|\u2028|\u2029/)
      .flatMap((line) =>
        line.trim() ? doc.splitTextToSize(line.trim(), w - 1) : [""],
      );
  }
  const dark = exec || modern;
  const headerWidth = right - left - (photo ? 31 : 0);
  const start = 21 + Math.max(-5, Math.min(11, layout.offsetY * 0.265));
  let y = start;
  const dx = Math.max(-7, Math.min(7, layout.offsetX * 0.265));
  const parts = r.name.trim().split(/[ \t]+/);
  const name =
    layout.breakAfter > 0 && layout.breakAfter < parts.length
      ? parts.slice(0, layout.breakAfter).join(" ") +
        "\n" +
        parts.slice(layout.breakAfter).join(" ")
      : r.name;
  const headers: {
    value: string;
    pt: number;
    bold: boolean;
    tint: string;
    offset: number;
    serif: boolean;
  }[] = [];
  function header(
    value: string,
    pt: number,
    bold: boolean,
    tint: string,
    offset = 0,
    serif = false,
  ) {
    if (!value.trim()) return;
    for (const line of lines(
      value,
      pt,
      bold,
      headerWidth - Math.abs(offset),
      serif,
    ))
      headers.push({ value: line, pt, bold, tint, offset, serif });
  }
  header(
    name,
    Math.min(29, size * (exec || academic ? 0.62 : 0.56)),
    true,
    dark ? "#ffffff" : color,
    dx,
    exec || academic,
  );
  header(
    r.role,
    ats ? 12 : 14,
    true,
    exec ? "#f4d6a1" : modern ? "#c8fff0" : ops ? color : ink,
  );
  header(
    [r.email, r.phone, r.city].filter(Boolean).join("   |   "),
    10.5,
    false,
    dark ? "#ffffff" : ink,
  );
  const end = Math.max(
    photo ? 44 : 0,
    start + headers.reduce((v, h) => v + h.pt * 0.46, 0),
  );
  const band = Math.min(275, end + 2);
  if (exec) {
    doc.setFillColor(color).rect(0, 0, 210, band, "F");
    doc.setFillColor("#c89d61").rect(0, band, 210, 1.1, "F");
  } else if (modern) {
    doc.setFillColor("#075953").roundedRect(8, 5, 194, band - 4, 5, 5, "F");
    doc
      .setFillColor("#6be1c6")
      .roundedRect(15, 11, 1.4, band - 16, 0.7, 0.7, "F");
  } else if (junior) {
    doc.setFillColor("#f2eeff").rect(0, 0, 210, band, "F");
    doc.setFillColor(color).roundedRect(90, band - 1, 30, 2, 1, 1, "F");
  } else if (ops) {
    doc.setFillColor("#fff2e6").rect(0, 0, 210, band, "F");
    doc.setFillColor(color).rect(0, 0, 9, band, "F");
  } else if (academic || intl) {
    doc
      .setDrawColor(color)
      .setLineWidth(academic ? 0.6 : 1)
      .line(left, band, right, band);
    if (academic) doc.setLineWidth(0.2).line(left, band + 1, right, band + 1);
  }
  if (photo) doc.addImage(photo, "JPEG", 169, 11, 23, 29);
  for (const h of headers) {
    if (y > 269) {
      doc.addPage();
      y = 20;
    }
    const w = headerWidth - Math.abs(h.offset);
    const x =
      left +
      Math.max(0, h.offset) +
      (align === "left" ? 0 : align === "center" ? w / 2 : w);
    font(h.pt, h.bold, h.serif)
      .setTextColor(doc.getNumberOfPages() > 1 ? ink : h.tint)
      .text(h.value, x, y, { align });
    y += h.pt * 0.46;
  }
  y = Math.max(y, photo ? 44 : 0) + (classic || ats ? 0 : 4);
  type Field = Extra | keyof typeof headings;
  const extras = modelExtras[m];
  const top: Extra[] = exec
    ? ["summary"]
    : ops
      ? ["license", "ear", "travel", "availability"]
      : [];
  const fields: Field[] = [...top, ...sections(m)];
  const insert = (key: Field, ...extra: Extra[]) =>
    fields.splice(fields.indexOf(key) + 1, 0, ...extra);
  if (academic)
    insert("education", "projects", "research", "publications", "tutoring");
  if (junior)
    insert("education", "school", "volunteer", "activities", "awards");
  if (exec) insert("experience", "results");
  if (modern) insert("skills", "projects");
  if (intl) insert("skills", "languages");
  fields.push(...extras.filter((k) => !fields.includes(k)));
  const labels = { ...headings, ...extraLabels };
  const profiles = ["github", "linkedin", "portfolio", "lattes"] as const;
  const combined = academic
    ? profiles
        .filter((k) => r[k]?.trim())
        .map((k) => extraLabels[k][lang] + " · " + r[k]?.trim())
        .join("\n")
    : "";
  if (combined) fields.push("links");
  function measure(pt: number, leading: number, gap: number) {
    const rows: Row[] = [];
    for (const key of fields) {
      if (combined && profiles.some((k) => k === key)) continue;
      const value = combined && key === "links" ? combined : r[key];
      if (typeof value !== "string" || !value.trim()) continue;
      const title =
        combined && key === "links"
          ? [
              "Perfis profissionais",
              "Professional profiles",
              "Perfiles profesionales",
            ][lang]
          : labels[key][lang];
      const badge = ops && top.includes(key as Extra);
      const titlePt = intl ? 10 : academic ? pt + 3 : ats ? pt + 1 : pt + 1.5;
      const label = exec || intl || ops ? title.toUpperCase() : title;
      if (badge) {
        const text =
          key === "license"
            ? title + " " + licenseCategory(value)
            : title + " · " + value.trim();
        for (const line of lines(text, pt, true, maxWidth - 10))
          rows.push({
            text: line,
            size: pt,
            h: pt * leading + 3,
            bold: true,
            ink: color,
          });
        continue;
      }
      const titles = intl ? lines(label, titlePt, true, 37) : [label];
      rows.push({
        text: titles.join("\n"),
        size: titlePt,
        h: gap + (intl ? 2 : 8),
        title: true,
        keep: true,
        ink: color,
        bold: true,
        serif: academic,
      });
      const from = rows.length;
      if ((modern || academic || exec) && key === "skills") {
        const tagPt = pt - 1;
        font(tagPt, true);
        let x = 0;
        for (const skill of value
          .split(/[,;\n\r]+/)
          .map((t) => skillLabel(t.trim()))
          .filter(Boolean)) {
          for (const t of lines(skill, tagPt, true, maxWidth - 8)) {
            const w = doc.getTextWidth(t) + 7;
            if (!x || x + w > maxWidth) {
              rows.push({
                text: "",
                tags: [],
                h: tagPt * 0.46 + 4,
                size: tagPt,
              });
              x = 0;
            }
            rows[rows.length - 1].tags!.push({ text: t, x, w });
            x += w + 2;
          }
        }
        if (rows.length === from) rows.pop();
        continue;
      }
      let first = true;
      const work = [
        "experience",
        "projects",
        "school",
        "research",
        "volunteer",
        "informal",
        "tutoring",
      ].includes(key);
      for (const para of value.trim().split(/\r\n?|\n|\u2028|\u2029/)) {
        const t = para.trim();
        const jobParts = key === "experience" && !/^[•*–—-]/.test(t)
          ? t.split(/\s+[—–|]\s+/) : [];
        if (jobParts.length > 1) {
          const [role, ...detail] = jobParts;
          for (const line of lines(role, pt + 0.4, true, maxWidth))
            rows.push({text: line, size: pt + 0.4, bold: true, h: (pt + 0.4) * leading, keep: true});
          for (const line of lines(detail.join(" — "), pt, false, maxWidth))
            rows.push({text: line, size: pt, h: pt * leading, ink: color});
          first = false;
          continue;
        }
        const bullet = /^[•*–—-]\s*/.test(t);
        const period =
          work &&
          !bullet &&
          /^(?:(?:período|de)\s*:?\s*)?(?:(?:[a-zA-ZçÇéÉ]{3,12}\.?\s+(?:de\s+)?)|(?:\d{1,2}[./-]))?(?:19|20)\d{2}\b/.test(
            t,
          );
        const study =
          (academic || junior) &&
          key === "education" &&
          !!t &&
          (first ||
            /^(bacharelado|licenciatura|técnico|graduação|ensino |mestrado|doutorado|bachelor|master|technical diploma)/i.test(
              t,
            ));
        const job =
          work && !!t && !bullet && !period && (key === "experience" || first || /\s[–—|\-]\s/.test(t));
        const bold = job || period || study;
        const size = period ? pt - 1 : job || study ? pt + 0.4 : pt;
        const profile = key === "links" || key === "linkedin" || key === "portfolio" || key === "github";
        const spans: { start: number; end: number; url: string }[] = [];
        if (profile) {
          let pos = 0;
          for (const { part, url } of profileParts(t, key === "github")) {
            if (url) spans.push({ start: pos, end: pos + part.length, url });
            pos += part.length;
          }
        }
        let cursor = 0;
        for (const line of lines(t, size, bold, maxWidth)) {
          const start = t.indexOf(line, cursor);
          const urls: NonNullable<Row["urls"]> = [];
          if (start >= 0) {
            cursor = start + line.length;
            for (const span of spans) {
              const a = Math.max(start, span.start), b = Math.min(cursor, span.end);
              if (b > a) urls.push({
                url: span.url,
                offset: doc.getTextWidth(t.slice(start, a)),
                width: doc.getTextWidth(t.slice(a, b)),
              });
            }
          }
          rows.push({
            text: line,
            urls,
            size,
            h: line ? size * leading : pt * leading * 0.72,
            bold,
            keep: bold && key !== "experience",
            ink: period || study ? color : ink,
          });
        }
        first = !t;
      }
      if (intl && rows.length > from)
        rows[rows.length - 1].h += Math.max(
          0,
          titles.length * 4.3 - rows.slice(from).reduce((s, v) => s + v.h, 0),
        );
    }
    return rows;
  }
  let rows: Row[] = [];
  let after = 8;
  for (const [pt, leading, gap] of [
    [13, 0.57, 11],
    [12.5, 0.54, 9],
    [12, 0.51, 7],
    [11.5, 0.48, 6],
    [11, 0.46, 5],
    [10.5, 0.44, 4.5],
    [10.5, 0.425, 3.7],
    [10.5, 0.415, 3.2],
  ]) {
    rows = measure(pt, leading, gap);
    after = 8;
    if (gap < 4.5 && !intl) {
      after = gap === 3.7 ? 6 : 5.6;
      for (const row of rows) if (row.title) row.h -= 8 - after;
    }
    const endY = y + rows.reduce((s, v) => s + v.h, 0);

    if (endY <= 277) {
      const headings = rows.filter((v) => v.title);
      const more = Math.min(
        junior ? 7 : 3,
        Math.max(0, 254 - endY) / Math.max(1, headings.length),
      );
      headings.forEach((v) => (v.h += more));
      break;
    }
  }
  // Keep full sections together when a second page is unavoidable.
  const height = (list: Row[]) => list.reduce((sum, row) => sum + row.h, 0);
  let split = -1;
  if (y + height(rows) > 277) {
    after = 8;
    rows = measure(11, 0.46, 5);
    const total = height(rows);
    let best = Infinity,
      used = 0;
    if (total + y <= 536)
      rows.forEach((row, i) => {
        const first = y + used,
          last = 18 + total - used;
        const score = Math.abs(first - last) + (row.title ? 0 : 42);
        if (
          i > 0 &&
          !rows[i - 1].keep &&
          first <= 277 &&
          last <= 277 &&
          score < best
        ) {
          split = i;
          best = score;
        }
        used += row.h;
      });
  }
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let need = row.h;
    for (let j = i; rows[j]?.keep && rows[j + 1] && j < i + 3; j++)
      need += rows[j + 1].h;
    if (i === split || y + need > 277) {
      doc.addPage();
      y = 18;
      if (!row.title && !row.tags && !row.text) continue;
    }
    let x = bodyLeft;
    if (row.title) {
      y += row.h - (intl ? 0 : after);
      doc.setDrawColor(color).setFillColor(color);
      if (classic) doc.setLineWidth(0.32).line(left, y - 6, right, y - 6);
      if (exec || academic) {
        const start =
          left + font(row.size, true, academic).getTextWidth(row.text) + 4;
        if (start < right)
          doc
            .setDrawColor(exec ? "#c89d61" : "#a8b9cb")
            .setLineWidth(0.35)
            .line(start, y - 1.5, right, y - 1.5);
      }
      if (modern) {
        doc.roundedRect(left, y - 4.6, 2, 5.5, 0.8, 0.8, "F");
        x += 5;
      }
      if (junior) {
        doc.circle(left + 1, y - 1.5, 1.65, "F");
        doc.setDrawColor("#ddcffb").line(left + 1, y + 2, left + 1, y + 6);
      }
      if (ops) {
        doc
          .setFillColor("#fcead9")
          .rect(left - 4, y - 5.4, maxWidth + 4, 7.2, "F");
        doc.setFillColor(color).rect(left - 4, y - 5.4, 1.5, 7.2, "F");
      }
      if (intl) {
        x = left;
        doc
          .setDrawColor("#d5dfed")
          .setLineWidth(0.25)
          .line(left, y - 5.5, right, y - 5.5);
      }
    }
    if (row.tags) {
      for (const tag of row.tags) {
        doc
          .setFillColor(modern ? "#def6f0" : exec ? "#f3eee6" : "#eaf0fa")
          .roundedRect(x + tag.x, y - 5.1, tag.w, row.h - 1.7, 1.7, 1.7, "F");
        font(row.size, true)
          .setTextColor(color)
          .text(tag.text, x + tag.x + 3.5, y);
      }
    } else if (row.text)
      font(row.size, row.bold, row.serif)
        .setTextColor(row.ink || ink)
        .text(row.text, x, y);
    for (const link of row.urls || [])
      doc.link(x + link.offset, y - row.size * 0.31, link.width, row.size * 0.39, { url: link.url });
    y += row.title ? (intl ? 0 : after) : row.h;
  }
  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    if (classic) doc.setFillColor(color).rect(0, 0, 210, 2, "F");
    if (ops) doc.setFillColor(color).rect(0, 0, 3, 297, "F");
    if (!ats)
      doc
        .setDrawColor("#d6e0ea")
        .setLineWidth(0.25)
        .line(left, 282, right, 282);
    if (free) {
      doc.saveGraphicsState();
      doc.setGState(new GState({ opacity: 0.085 }));
      font(40, true).setTextColor("#536680");
      const mark = "PRONTODOC GRÁTIS";
      const half = doc.getTextWidth(mark) / 2;
      doc.text(mark, 105 - half * Math.cos(Math.PI / 6) + 1.8, 148.5 + half / 2 + 3, { angle: 30 });
      doc.restoreGraphicsState();
    }
    font(9).setTextColor(ats ? "#333333" : "#63768a");
    if (free)
      doc.text(
        ["PRONTODOC GRÁTIS", "PRONTODOC FREE", "PRONTODOC GRATIS"][lang],
        left,
        288,
      );
    doc.text(page + " / " + count, right, 288, { align: "right" });
  }
  return doc.output("blob");
}
