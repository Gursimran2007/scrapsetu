/** Human-friendly deal reference shown in UIs and notifications. */
export function dealRef(dealId: string): string {
  return `SS-${dealId.slice(0, 8).toUpperCase()}`;
}
