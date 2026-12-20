import {randomUUID} from 'node:crypto'
import {expect} from 'playwright/test'

// Start timing after the local encrypted save. Wait for the rendered text, not
// for the next polling interval in the assertion library.
export async function roundtrips(phone,desktop,prefix){
  const field=p=>p.getByLabel('Texte de la publication',{exact:true}).first()
  for(let n=1;n<=3;n++){
    for(const [from,to,label] of [[phone,desktop,'mobile → ordinateur'],[desktop,phone,'ordinateur → mobile']]){
      const text=prefix+randomUUID()
      const before=Date.now()
      await field(from).fill(text)
      await expect(from.getByText('Profil enregistré sur cet appareil',{exact:true})).toBeVisible()
      const saved=Date.now()
      await to.waitForFunction(value=>document.querySelector('[aria-label="Texte de la publication"]')?.value===value,text,{timeout:42000})
      const seen=Date.now()
      await expect(from.locator('.tb-sync strong').first()).toHaveText('À jour',{timeout:15000})
      console.log(label,n,'local → affichage',seen-saved,'ms · saisie → affichage',seen-before,'ms')
    }
  }
}
