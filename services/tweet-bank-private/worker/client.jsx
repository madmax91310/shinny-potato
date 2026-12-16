import Trial from './Trial.jsx'
import PrivateAccess from './PrivateAccess.jsx'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import App from '../../../src/pages/tweet-bank/App.jsx'
import './client.css'

const trial=location.origin==='https://recette-banque-1546.vvairat.chatgpt.site' && new URLSearchParams(location.search).get('recette')==='1'
createRoot(document.getElementById('bank')).render(<BrowserRouter><App PrivateAccess={trial?Trial:PrivateAccess} /></BrowserRouter>)
