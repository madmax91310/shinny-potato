import Workspace from '../../Workspace.jsx'
import engine from '../../engines/pouvoir.js'
import AnnualControls from '../../AnnualControls.jsx'
const runtime = { engine, ui: { AnnualControls } }
export default function App(props) { return <Workspace {...props} initialFormat="pouvoir-achat" runtime={runtime} /> }
