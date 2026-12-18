// ISO 3166-1 keys, independent of the language of the issuer's table.
const key = s => s.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[. ’'-]/g,'')
const codes = new Map()
const french = new Intl.DisplayNames('fr',{type:'region'})
const regions='AD AE AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BM BN BO BR BS BW BY CA CD CH CI CL CM CN CO CR CY CZ DE DK DO DZ EC EE EG ES ET FI FR GA GB GE GG GH GI GR GT HK HN HR HU ID IE IL IM IN IS IT JE JM JO JP KE KG KH KR KW KY KZ LA LB LK LT LU LV MA MC MD ME MK MN MO MT MU MX MY NG NL NO NZ OM PA PE PH PK PL PR PT PY QA RO RS RU SA SE SG SI SK SN SR SV TH TN TR TT TW UA US UY UZ VE VN ZA ZM BJ'.split(' ')
for(const language of ['fr','en','de']){
 const names=new Intl.DisplayNames(language,{type:'region'})
 for(const code of regions)for(const label of [code,names.of(code)])codes.set(key(label),code)
}
for(const [code,labels] of Object.entries({
 // State Street, 2026-12-14, German and English tables (same ISIN and 0.139557%).
 MY:['Malysia'],TT:["Trinidad and Tobago"],US:['USA','United States of America'],GB:['Britain','Great Britain','UK','Großbritannien'],
 KR:['Korea','Korea (South)','Korea, Republic of','Republic of Korea'],CZ:['Czech Republic','République tchèque','Tschechische Republik'],
 KY:['Cayman Island'],CI:["Cote D'Ivoire (Ivory Coast)"],HR:['Croatia (Hrvatska)'],MO:['Macau','Macao'],HK:['Hong Kong'],
 TW:['Taiwan Region'],SK:['Slovak Republic'],RU:['Russian Federation'],AE:['VAE','UAE'],TR:['Turkey'],
}))for(const label of labels)codes.set(key(label),code)
export function countryCode(label){return codes.get(key(label))}
export function countryName(label){
 const code=countryCode(label)
 return code?({HK:'Hong Kong',MO:'Macao',TW:'Taïwan'}[code]||french.of(code)):null
}
