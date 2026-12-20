import {useLevelClock, levelIssue} from '../../anniversaryClock.js'
import {LevelDetails} from '../../LevelDetails.jsx'
import Workspace from '../../Workspace.jsx'
import engine from '../../engines/anniversaire.js'
import { ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS, anniversaryRecords } from '../../data/anniversaryHistory.js'
import { resolveAnniversaryLevel } from '../../../../data/anniversary-levels.js'
const runtime = { engine, records:anniversaryRecords, ui: { useLevelClock, levelIssue, LevelDetails, ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS, resolveAnniversaryLevel } }
export default function App(props) { return <Workspace {...props} initialFormat="anniversaire" runtime={runtime} /> }
