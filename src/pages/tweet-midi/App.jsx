import {useLevelClock, levelIssue} from './anniversaryClock.js'
import {LevelDetails} from './LevelDetails.jsx'
// Compatibility route: the mixed-format workspace intentionally loads all formats.
import Workspace from './Workspace.jsx'
import engine from './lib.js'
import CommonPowerControls from './CommonPowerControls.jsx'
import { ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS } from './data/marketHistory.js'
import { resolveAnniversaryLevel } from '../../data/anniversary-levels.js'
const runtime = { engine, ui: { useLevelClock, levelIssue, LevelDetails, AnnualControls: CommonPowerControls, ANNIVERSAIRE_ELIGIBLE_ASSETS, ANNIVERSAIRE_EXCLUDED_ASSETS, resolveAnniversaryLevel } }
export default function App(props) { return <Workspace {...props} runtime={runtime} /> }
