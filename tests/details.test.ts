import { test } from "node:test";
import assert from "node:assert/strict";
import { getDocumentProxy } from "unpdf";
import { profileURI, resumePDF } from "../app/files";

test("links explícitos e perfil GitHub contextual", () => {
  for (const s of ["javascript:alert(1)", "data:text/plain,abc", "https://example.org", "x.invalid", "http://127.0.0.1", "https://fake@github.com", "@nome", "ftp://site.com", "http://localhost"])
    assert.equal(profileURI(s), undefined);
  assert.equal(profileURI("@nome", true), "https://github.com/nome");
  assert.equal(profileURI("linkedin.com/in/perfil"), "https://linkedin.com/in/perfil");
});

test("PDF curto e longo com links seguros e marca só no gratuito", async () => {
  for (const m of [0, 1]) for (const free of [true, false]) for (const n of [5, 80]) {
    const blob = await resumePDF({
      name: "Pessoa Ficticia", role: "", email: "", city: "", phone: "", objective: "",
      experience: Array.from({length:n}, (_,i) => "Cargo "+i+" — Empresa — 2020 a 2021\n• Atividade "+i).join("\n"),
      education: "Curso", courses: "", skills: "", languages: "Inglês — Básico",
      github: "@perfil-demo", links: "linkedin.com/in/perfil-demo\nhttps://www.w3.org/\njavascript:alert(1)\nhttps://example.org",
      linkedin: "linkedin.com/in/perfil-demo", portfolio: "https://www.w3.org/\ndata:text/plain,abc\nx.invalid"
    }, m, 0, free, "", 38, "center", {offsetX:0,offsetY:0,breakAfter:0});
    const pdf = await getDocumentProxy(new Uint8Array(await blob.arrayBuffer()));
    try {
      assert.equal(pdf.numPages > 1, n > 5);
      const links = new Set<string>();
      let all = "";
      for (let i=1; i<=pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const {width,height} = page.getViewport({scale:1});
        assert.ok(Math.abs(width-595)<1 && Math.abs(height-842)<1);
        const items = (await page.getTextContent()).items.filter(x=>"str" in x);
        all += items.map(x=>x.str).join(" ");
        assert.equal(items.some(x=>x.str.includes("PRONTODOC GRÁTIS") && Math.abs(x.transform[1]) > 1), free);
        if (!free) assert.ok(items.every(x=>!x.str.includes("PRONTODOC")));
        for (const a of await page.getAnnotations()) if (a.subtype === "Link") links.add(a.url);
      }
      assert.ok(all.includes("Atividade "+(n-1)));
      assert.deepEqual(links,new Set(["https://github.com/perfil-demo","https://linkedin.com/in/perfil-demo","https://www.w3.org/"]));
    } finally { await pdf.cleanup(); }
  }
});
