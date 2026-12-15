// SQL helpers. Formatting itself is done by the sql-formatter library (MIT),
// loaded only when the SQL formatter page opens. Minifying is done here: it
// squeezes spaces and line breaks outside strings, quoted names and comments.

export type SqlDialect =
  | 'sql'
  | 'postgresql'
  | 'mysql'
  | 'mariadb'
  | 'sqlite'
  | 'tsql'
  | 'plsql'
  | 'bigquery'
  | 'snowflake'
  | 'redshift'
  | 'spark'
  | 'trino'
  | 'db2';

export const DIALECTS: { id: SqlDialect; label: string }[] = [
  { id: 'sql', label: 'Standard SQL' },
  { id: 'postgresql', label: 'PostgreSQL' },
  { id: 'mysql', label: 'MySQL' },
  { id: 'mariadb', label: 'MariaDB' },
  { id: 'sqlite', label: 'SQLite' },
  { id: 'tsql', label: 'SQL Server (T-SQL)' },
  { id: 'plsql', label: 'Oracle (PL/SQL)' },
  { id: 'bigquery', label: 'BigQuery' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'redshift', label: 'Redshift' },
  { id: 'spark', label: 'Spark SQL' },
  { id: 'trino', label: 'Trino / Presto' },
  { id: 'db2', label: 'IBM Db2' },
];

export interface SqlFormatOptions {
  dialect: SqlDialect;
  indent: 2 | 4 | 'tab';
  keywordCase: 'upper' | 'lower' | 'preserve';
}

type FormatFn = (sql: string, o: Record<string, unknown>) => string;
let formatter: Promise<FormatFn> | null = null;

/** Loads sql-formatter once. */
export function loadFormatter(): Promise<FormatFn> {
  formatter ??= import('sql-formatter').then((m) => m.format as unknown as FormatFn);
  return formatter;
}

export async function formatSql(sql: string, o: SqlFormatOptions): Promise<string> {
  const format = await loadFormatter();
  return format(sql, {
    language: o.dialect,
    tabWidth: o.indent === 'tab' ? 2 : o.indent,
    useTabs: o.indent === 'tab',
    keywordCase: o.keywordCase,
    linesBetweenQueries: 1,
  });
}

/** One line of SQL. Comments are dropped unless `keepComments` (then /* *\/ stays
 * and -- comments become /* *\/ so the line still works). `hashComments` reads
 * # as a comment, as MySQL and MariaDB do. */
export function minifySql(sql: string, keepComments = false, hashComments = false): string {
  let out = '';
  let pendingSpace = false;
  const emit = (s: string) => {
    if (pendingSpace && out && !/[\s(,]$/.test(out) && !/^[),;]/.test(s)) out += ' ';
    pendingSpace = false;
    out += s;
  };
  for (let i = 0; i < sql.length; ) {
    const c = sql[i];
    const two = sql.slice(i, i + 2);
    if (c === "'" || c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c;
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === close) {
          if (close !== ']' && sql[j + 1] === close) j += 2;
          else break;
        } else if (sql[j] === '\\' && c !== '[' && c !== '"') j += 2;
        else j++;
      }
      emit(sql.slice(i, j + 1));
      i = j + 1;
    } else if (c === '$' && /^\$[A-Za-z_]*\$/.test(sql.slice(i))) {
      const tag = /^\$[A-Za-z_]*\$/.exec(sql.slice(i))![0];
      const end = sql.indexOf(tag, i + tag.length);
      const j = end < 0 ? sql.length : end + tag.length;
      emit(sql.slice(i, j));
      i = j;
    } else if (two === '--' || (hashComments && c === '#')) {
      const end = sql.indexOf('\n', i);
      const j = end < 0 ? sql.length : end;
      if (keepComments) emit(`/* ${sql.slice(i + (c === '#' ? 1 : 2), j).trim()} */`);
      pendingSpace = true;
      i = j;
    } else if (two === '/*') {
      const end = sql.indexOf('*/', i + 2);
      const j = end < 0 ? sql.length : end + 2;
      if (keepComments) emit(sql.slice(i, j));
      pendingSpace = true;
      i = j;
    } else if (/\s/.test(c)) {
      pendingSpace = true;
      i++;
    } else {
      let j = i + 1;
      while (j < sql.length && !/[\s'"`[$]/.test(sql[j]) && sql.slice(j, j + 2) !== '--' && sql.slice(j, j + 2) !== '/*') j++;
      emit(sql.slice(i, j));
      i = j;
    }
  }
  return out.replace(/\s+;/g, ';').trim();
}

export const SQL_SAMPLE =
  "select u.id, u.name, count(o.id) as orders, sum(o.total) as spent from users u left join orders o on o.user_id = u.id and o.status = 'paid' where u.created_at >= '2026-01-01' and u.country in ('IN', 'AE') group by u.id, u.name having count(o.id) > 2 order by spent desc limit 20;";
