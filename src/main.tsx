import './index.css'
import { Settings } from './Settings'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { SharedPage } from './SharedPage'

const root = createRoot(document.getElementById('root')!)
function renderRoute() {
  root.render(
    <Settings>
      {location.hash.startsWith('#/shared/') ? <SharedPage /> : <App />}
    </Settings>,
  )
}
window.addEventListener('hashchange', renderRoute)
renderRoute()
