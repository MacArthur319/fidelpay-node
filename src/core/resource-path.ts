/**
 * Validate opaque identifiers before inserting them
 * into an external financial resource path.
 */

export function resourceId(value: string): string {

  if (
    typeof value !== 'string' ||
    !/^[A-Za-z0-9_-]{1,200}$/.test(value)
  ) {
    throw new TypeError(
      'Invalid FidelPay resource identifier.'
    );
  }

  return value;
}
