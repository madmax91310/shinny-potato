import ChoicePicker from '../../design-system/ChoicePicker.jsx'
import Button from '../../design-system/Button'

export default function BudgetFilters({ profiles, filters, setFilters }) {
  function filter(key, title, options) {
    return <label>{title}<ChoicePicker aria-label={title} value={filters[key]} onChange={e => setFilters({ ...filters, [key]: e.target.value })}><option value="">Tous</option>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</ChoicePicker></label>
  }
  return <>
    <div className="budget-filters">
      {filter('country', 'Pays de résidence', [...new Set(profiles.map(p => p.country).filter(Boolean))].sort().map(c => [c, c]).concat([['unknown', 'Non renseigné']]))}
      {filter('income', 'Ressources mensuelles par devise', ['EUR', 'CHF'].flatMap(c => [[0,1500],[1500,2500],[2500,4000],[4000,7000],[7000,Infinity]].map(([min,max]) => [`${c}:${min}:${max}`, `${min.toLocaleString('fr-FR')}${max === Infinity ? ' et plus' : ` à moins de ${max.toLocaleString('fr-FR')}`} ${c}`])))}
      {filter('family', 'Configuration du foyer', [['single','Personne seule'],['couple','Couple'],['other','Autre configuration'],['unknown','Non renseignée']])}
      {filter('children', 'Enfants au foyer', [['yes','Avec enfants'],['no','Sans enfants'],['unknown','Non renseigné']])}
      {filter('housing', 'Logement', [['tenant','Locataire'],['owner','Propriétaire'],['other','Autre situation'],['unknown','Non renseigné']])}
    </div><p className="dca-note">Les tranches EUR et CHF sont séparées, sans conversion. Une information absente reste non renseignée.</p><Button variant="secondary" onClick={() => setFilters({ country: '', income: '', family: '', children: '', housing: '' })}>Effacer les filtres</Button>
  </>
}
