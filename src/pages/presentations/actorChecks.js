// A saved draft can still contain an obsolete statement after the template changes.
export function actorCheck(record, text) {
  const { fields, id } = record.selectedOffer
  if (record.id === 'tudigo' && /accès ne sont pas encore ouverts/i.test(text))
    return {reason:'Accès Run Off déjà ouverts selon l’avis. Migration encore en cours.', source:record.activity}
  if (record.id === 'hectarea' && /8 à 12\s*% sur les fermages|montant non chiffré sur la page/i.test(text))
    return {reason:'Ancienne commission ou retrait non chiffré. Distinguer loyers, gain et retrait inférieur à 50 €.', source:fields.fees}
  if (record.id === 'france-valley' && id === 'gfi-patrimoine' &&
      fields.exit.checkedAt <= '2026-12-15' && /sortie|retrait|marché secondaire/i.test(text))
    return {reason:'Sortie du GFI Patrimoine. DIC du 20/04/2026 inaccessible au contrôle du 15/12/2026. Demander le DIC à jour.', source:fields.exit, url:fields.fees.sourceUrl}
  return null
}
