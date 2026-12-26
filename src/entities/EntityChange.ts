import type { PropertyValue } from "../properties/Property.js";
import type { Entity } from "./Entity.js";

export interface EntityPropChange {
  readonly propIndex: number;
  readonly table: string;
  /** Name of the prop, e.g. `"m_iAccount"`; `"000"`, `"001"`, ... for elements. */
  readonly name: string;
  /** Which copy of `table`, when the class embeds it more than once. */
  readonly tableIndex: number;
  readonly oldValue: PropertyValue | undefined;
  readonly newValue: PropertyValue;
}

/** Servers also resend values that did not change; those are left out. */
export function collectChanges(
  entity: Entity,
  oldValues: ReadonlyMap<number, PropertyValue | undefined>,
): EntityPropChange[] {
  const changes: EntityPropChange[] = [];
  for (const [propIndex, oldValue] of oldValues) {
    const newValue = entity.prop(propIndex);
    if (newValue === undefined || isSameValue(oldValue, newValue)) continue;
    const {
      prop,
      sourceTableName,
      sourceTableIndex = 0,
    } = entity.serverClass.flattenedProps[propIndex]!;
    changes.push({
      propIndex,
      table: sourceTableName,
      name: prop.varName,
      tableIndex: sourceTableIndex,
      oldValue,
      newValue,
    });
  }
  return changes;
}

function isSameValue(a: PropertyValue | undefined, b: PropertyValue): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => isSameValue(v, b[i]!));
  }
  if (Array.isArray(b)) return false;
  return a.x === b.x && a.y === b.y && ("z" in a ? a.z : 0) === ("z" in b ? b.z : 0);
}
