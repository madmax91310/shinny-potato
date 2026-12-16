// The UK institutional site may render the fund behind a terms dialog.
// A visible share selector alone does not establish access to the documents.
export async function checkPublicAccess(page) {
  if (await page.locator('#terms-and-conditions-modal').isVisible()) {
    throw new Error('HSBC · conditions d’accès à valider pour IE00B4K6B022. Aucun accord donné. Obtenir une source publique autorisée pour la VL EUR et les distributions brutes.')
  }
}
