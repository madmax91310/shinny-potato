import PrivateAccess from './PrivateAccess.jsx'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import App from '../../../src/pages/tweet-bank/App.jsx'
import './client.css'

createRoot(document.getElementById('bank')).render(<BrowserRouter><App PrivateAccess={PrivateAccess} /></BrowserRouter>)
