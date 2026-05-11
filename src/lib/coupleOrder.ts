/**
 * Canonical ordering for couple_relationships.person1_id / person2_id (DB CHECK: person1 < person2).
 */
export function orderedPersonPair(personAId: string, personBId: string): [string, string] {
  return personAId < personBId ? [personAId, personBId] : [personBId, personAId];
}
