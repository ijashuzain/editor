// YAML to JSON and back, with js-yaml (MIT). YAML is read with the YAML 1.2 core
// schema plus merge keys (<<), so dates and words like "yes" stay text instead of
// turning into dates and booleans. YAML is written with js-yaml's default schema,
// which quotes any text that another YAML reader could take for a date, number
// or boolean.

import * as jsYaml from 'js-yaml';
import type { Type } from 'js-yaml';
import { parseJson } from './json';
import type { JsonError } from './json';

const { CORE_SCHEMA, YAMLException, dump, loadAll } = jsYaml;
// js-yaml exports its built-in types, but its type definitions leave them out.
const MERGE = (jsYaml as unknown as { types: { merge: Type } }).types.merge;
const READ_SCHEMA = CORE_SCHEMA.extend({ implicit: [MERGE] });

export type Converted = { ok: true; text: string; docs: number } | { ok: false; error: JsonError };

/** Turns YAML into JSON. Several documents (split by ---) become one JSON array. */
export function yamlToJson(text: string, indent: 2 | 4 = 2): Converted {
  try {
    const docs: unknown[] = [];
    loadAll(text, (d) => docs.push(d), { schema: READ_SCHEMA });
    const value = docs.length === 1 ? docs[0] : docs;
    return { ok: true, text: JSON.stringify(value ?? null, null, indent), docs: docs.length };
  } catch (e) {
    if (e instanceof YAMLException) {
      const mark = e.mark;
      return {
        ok: false,
        error: { message: sentence(e.reason || 'This is not valid YAML'), line: mark ? mark.line + 1 : undefined, column: mark ? mark.column + 1 : undefined },
      };
    }
    return { ok: false, error: { message: 'This is not valid YAML.' } };
  }
}

/** Turns JSON into YAML. Long text is never wrapped, and repeated objects are written out in full. */
export function jsonToYaml(text: string, indent: 2 | 4 = 2): Converted {
  const parsed = parseJson(text);
  if (!parsed.ok) return parsed;
  const out = parsed.value === undefined ? '' : dump(parsed.value, { indent, lineWidth: -1, noRefs: true });
  return { ok: true, text: out, docs: 1 };
}

const sentence = (s: string) => {
  const t = s.trim();
  return t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
};
