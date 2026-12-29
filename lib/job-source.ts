import { lookup } from "node:dns/promises";
import { get } from "node:https";
import ipaddr from "ipaddr.js";
import { parse, type DefaultTreeAdapterMap } from "parse5";

const blocked = "Link indisponível ou fora dos portais aceitos.";
export function board(raw: string) {
  const u = new URL(raw);
  if (
    raw.length > 2048 ||
    !/^https?:\/\//i.test(raw) ||
    u.port ||
    u.username ||
    u.password ||
    !/^(?:[a-z0-9-]+\.gupy\.io\/jobs\/\d+|(?:job-)?boards\.greenhouse\.io\/[\w-]+\/jobs\/\d+|jobs\.(?:eu\.)?lever\.co\/[\w-]+\/[a-f0-9-]{32,36}|jobs\.ashbyhq\.com\/[\w-]+\/[a-f0-9-]{32,36})\/?$/i.test(
      u.hostname + u.pathname,
    )
  )
    throw Error(blocked);
  return new URL("https://" + u.hostname + u.pathname);
}
export function pin(addresses: string[]) {
  if (
    !addresses.length ||
    addresses.some(
      (a) =>
        !ipaddr.IPv4.isValid(a) ||
        ipaddr.parse(a).range() !== "unicast" ||
        /^192\.88\.99\./.test(a),
    )
  )
    throw Error(blocked);
  return addresses[0];
}
async function download(u: URL, signal: AbortSignal) {
  const address = pin(
    (await lookup(u.hostname, { family: 4, all: true })).map((a) => a.address),
  );
  signal.throwIfAborted();
  return new Promise<{ html?: string; redirect?: string }>(
    (resolve, reject) => {
      get(
        u,
        {
          agent: false,
          family: 4,
          signal,
          lookup: (_host, _opts, done) => done(null, address, 4),
          headers: {
            Accept: "text/html",
            "Accept-Encoding": "identity",
            "User-Agent": "ProntoDoc-JobReader/1.0",
          },
        },
        (res) => {
          const status = res.statusCode,
            location = res.headers.location;
          res.on("error", reject);
          if (location && [301, 302, 303, 307, 308].includes(status || 0)) {
            res.destroy();
            return resolve({ redirect: location });
          }
          if (
            status !== 200 ||
            !/^text\/html\b/i.test(res.headers["content-type"] || "") ||
            Number(res.headers["content-length"]) > 1200000
          ) {
            res.destroy();
            return reject(Error(blocked));
          }
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > 1200000) res.destroy(Error(blocked));
            else chunks.push(chunk);
          });
          res.on("end", () =>
            resolve({ html: Buffer.concat(chunks).toString() }),
          );
        },
      ).on("error", reject);
    },
  );
}
type Node = DefaultTreeAdapterMap["node"];
function read(html: string, structured: boolean) {
  const parts: string[] = [];
  let count = 0;
  const jobs: Record<string, unknown>[] = [];
  function visit(n: Node, depth: number) {
    if (depth > 80 || ++count > 40000) throw Error(blocked);
    if ("value" in n) {
      parts.push(n.value);
      return;
    }
    if (!("childNodes" in n)) return;
    const tag = n.nodeName;
    if ("attrs" in n) {
      const attrs = Object.fromEntries(n.attrs.map((a) => [a.name, a.value]));
      if (
        structured &&
        tag === "script" &&
        attrs.type === "application/ld+json"
      ) {
        try {
          const json = JSON.parse(
            n.childNodes.map((c) => ("value" in c ? c.value : "")).join(""),
          );
          for (const j of [json]
            .flat()
            .flatMap((x) => [
              x,
              ...(Array.isArray(x?.["@graph"]) ? x["@graph"] : []),
            ]))
            if (j?.["@type"] === "JobPosting") jobs.push(j);
        } catch {
          /* Ignore malformed metadata. */
        }
      }
      if (
        [
          "script",
          "style",
          "noscript",
          "iframe",
          "template",
          "nav",
          "footer",
          "form",
          "svg",
          "title",
        ].includes(tag) ||
        "hidden" in attrs ||
        attrs["aria-hidden"] === "true" ||
        /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.style || "")
      )
        return;
    }
    const block = /^(p|li|div|section|br|h[1-6])$/.test(tag);
    if (block) parts.push("\n");
    if (tag === "h1") parts.push("Cargo: ");
    for (const child of n.childNodes) visit(child, depth + 1);
    if (block) parts.push("\n");
  }
  visit(parse(html), 0);
  return {
    jobs,
    text: parts
      .join("")
      .replace(/[ \t]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .trim(),
  };
}
export function extract(html: string) {
  const { jobs, text } = read(html, true);
  if (
    jobs.length > 1 ||
    /vaga (?:encerrada|expirada)|job (?:has expired|is closed)|access denied|verify you are human|faça login para visualizar/i.test(
      text,
    )
  )
    throw Error(blocked);
  const j = jobs[0];
  if (
    j &&
    (j.isAccessibleForFree === false ||
      Date.parse(String(j.validThrough)) < Date.now())
  )
    throw Error(blocked);
  const value = j
    ? [
        ["Cargo", "title"],
        ["", "description"],
        ["Requisitos", "qualifications"],
        ["Responsabilidades", "responsibilities"],
        ["Diferenciais", "preferredQualifications"],
      ]
        .map(([label, key]) => {
          const v = j[key];
          return typeof v === "string"
            ? (label ? label + ": " : "") + read(v, false).text
            : "";
        })
        .filter(Boolean)
        .join("\n")
    : text;
  if (
    value.length < 80 ||
    value.length > 20000 ||
    !/requisitos|responsabil|qualifica|atribuiç|experi[eê]ncia|requirements|responsibil|skills/i.test(
      value,
    )
  )
    throw Error(blocked);
  return value
    .replace(/^What you['’]ll do\s*$/gim, "Responsabilidades:")
    .replace(/^What you['’]ll bring\s*$/gim, "Requisitos:")
    .replace(/^(Nice to have|Bonus points)\s*$/gim, "Diferenciais:");
}
export async function importJob(
  raw: string,
  signal: AbortSignal,
  fetchPage = download,
) {
  let url = board(raw);
  for (let i = 0; i <= 2; i++) {
    signal.throwIfAborted();
    const page = await fetchPage(url, signal);
    if (!page.redirect) return extract(page.html || "");
    const target=new URL(page.redirect,url);
    if(url.hostname.endsWith(".greenhouse.io") && target.origin===url.origin && target.searchParams.get("error")==="true") throw Error("board_unavailable");
    url = board(target.href);
  }
  throw Error(blocked);
}
