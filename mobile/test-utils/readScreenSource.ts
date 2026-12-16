import fs from "fs";
import path from "path";

// Source-based legacy checks follow a route's feature entry and its local dependencies.
export function readScreenSource(filename: string, encoding: "utf8" | "utf-8") {
  const seen = new Set<string>();
  function visit(file: string): string {
    if (seen.has(file)) return "";
    seen.add(file);
    const source = fs.readFileSync(file, encoding);
    const entry = source.match(/^export \{ default \} from "@\/(features\/[^"]+)";/);
    if (entry) return visit(path.resolve(__dirname, "../src", entry[1] + ".tsx"));
    if (!file.includes("/src/features/") && !file.includes("/src/components/")) return source;
    const local = Array.from(source.matchAll(/from "\.\/([^"]+)"/g), match => {
      const base = path.join(path.dirname(file), match[1]);
      const dependency = [base + ".tsx", base + ".ts"].find(fs.existsSync);
      return dependency ? visit(dependency) : "";
    });
    return [source, ...local].join("\n");
  }
  return visit(filename);
}
