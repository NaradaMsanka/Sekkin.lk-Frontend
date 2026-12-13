/** An availability response belongs only to the account that requested it. */
export function payzyAvailabilityForSession(session, result) {
  if (!session?.token || result?.token !== session.token || result.revision !== session.revision
      || result.available !== true || !['on', 'off'].includes(result.testMode)) {
    return { available: false, testMode: null };
  }
  return { available: true, testMode: result.testMode };
}
