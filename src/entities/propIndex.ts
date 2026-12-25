/**
 * Exact flat-prop lookup by (SendTable, prop name, table occurrence).
 *
 * Built lazily once per ServerClass and shared by `Entity.get`,
 * `TempEntity.get` and the typed overlays, so a lookup is two map reads.
 */
import type { ServerClass } from "../datatables/ServerClass.js";

/** table name -> prop name -> flat index per table occurrence. */
type TableMap = Map<string, Map<string, number[]>>;

const cache = new WeakMap<ServerClass, TableMap>();

function tablesOf(serverClass: ServerClass): TableMap {
  let tables = cache.get(serverClass);
  if (tables === undefined) {
    tables = new Map();
    const props = serverClass.flattenedProps;
    for (let i = 0; i < props.length; i++) {
      const { prop, sourceTableName, sourceTableIndex = 0 } = props[i]!;
      let names = tables.get(sourceTableName);
      if (names === undefined) tables.set(sourceTableName, (names = new Map()));
      let indices = names.get(prop.varName);
      if (indices === undefined) names.set(prop.varName, (indices = []));
      indices[sourceTableIndex] ??= i;
    }
    cache.set(serverClass, tables);
  }
  return tables;
}

/** Flat index of a prop, or -1 when the class has no such prop. */
export function propIndex(
  serverClass: ServerClass,
  table: string,
  name: string,
  tableIndex = 0,
): number {
  return tablesOf(serverClass).get(table)?.get(name)?.[tableIndex] ?? -1;
}

/** Whether any prop of the class comes from `table`. */
export function hasTable(serverClass: ServerClass, table: string): boolean {
  return tablesOf(serverClass).has(table);
}

/** Every prop of `table` as `[prop name, flat index]`, first occurrence only. */
export function propsOfTable(serverClass: ServerClass, table: string): [string, number][] {
  const names = tablesOf(serverClass).get(table);
  if (names === undefined) return [];
  return [...names].flatMap(([name, [index]]) => (index === undefined ? [] : [[name, index]]));
}
