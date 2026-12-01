// MUSICA's parse functions give back { mechanism, errors }. The mechanism is valid only when
// there are no errors. This gives the mechanism, or throws an Error with the parser messages.
export function mechanismOrThrow({ mechanism, errors }) {
  if (errors?.length) throw new Error(errors.map((error) => error.message).join('\n'))
  return mechanism
}
