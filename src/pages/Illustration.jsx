const drawings = {
  news: <><path d="M27 67h46M34 67l16-48 16 48M42 43h16L38 57h24L42 43m-4 14 24 10M62 57 38 67M45 34h10"/><circle cx="50" cy="18" r="4" fill="currentColor"/><path d="M40 9q-9 10 0 19m20-19q9 10 0 19M33 5q-14 14 0 28M67 5q14 14 0 28M26 2Q7 19 26 37M74 2q19 17 0 35"/></>,
  learn: <><path d="M50 24Q35 12 13 16v44q20-4 37 6 17-10 37-6V16q-22-4-37 8v42M18 16v-5q17-1 32 10 15-11 32-10v45q-17-1-32 8-15-9-32-8V16"/>{[20,25,30,35,40,45,50].map(y=><path key={y} d={`M24 ${y}q11 0 20 5m12 0q9-5 20-5`}/>)}</>,
  chart: <><path d="M12 65h76M16 59V43h13v16zm26 0V31h13v28zm26 0V20h13v39zM14 34l22-16 13 3L77 5l-4 9m4-9H66"/>{[20,46,72].map((x,i)=><path key={x} d={`M${x} 59v-${16+i*11}m4 0v${16+i*11}`}/>)}</>,
  case: <><rect x="12" y="21" width="76" height="43" rx="5"/><path d="M38 21V10h24v11m-20 0v-7h16v7M12 29l4 14h28m12 0h28l4-14M17 25h66M17 60h66M23 21v43m5 0V21m44 0v43m5 0V21M44 38h12v11H44zM50 42v3"/></>,
  budget: <><path d="M18 39Q22 19 55 21l14-7-1 14 9 10h8v11h-8l-10 8v9h-9l-3-6H37l-4 6h-8v-9q-9-7-7-18c-12 1-10-12-5-8s-3 10-8 5M35 28q8-3 16-1M26 37l5-6m-6 12 8-9m-7 14 7-8m-4 11 5-6"/><circle cx="68" cy="37" r="1.5"/><circle cx="42" cy="10" r="8"/><path d="M44 6q-7 4 0 8m-7-5h6m-6 3h6"/></>,
  library: <>{[0,1,2].map(i=><g key={i} transform={`translate(${15+i*23} 10) rotate(${i===2?10:0} 10 55)`}><rect width="20" height="55" rx="2"/><path d="M4 5h12v19H4zM7 10h6m-6 4h6m-6 4h4M0 49h20M0 52h20"/><circle cx="10" cy="37" r="4"/></g>)}</>,
}

export default function Illustration({ id }) {
  return <svg className={`library-art art-${id}`} viewBox="0 0 100 76" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {drawings[id]}
    <path d="M10 69h80m-67 3h55" opacity=".55"/>
  </svg>
}
