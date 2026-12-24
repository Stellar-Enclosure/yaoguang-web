import 'antd/dist/reset.css'
import {
  AdminThemeProvider,
  I18nProvider,
  initI18n,
  mountStellarConsole,
  readPlatformLocale,
} from '@stellar-enclosure/stellar-enclosure-web-shared'
import { App } from './app/App'
import { workspaceOAuth } from './auth/authTransport'

void initI18n({
  defaultNS: 'common',
  lng: readPlatformLocale(),
  resources: { 'zh-CN': {}, 'en-US': {} },
})

const handle = mountStellarConsole(() => (
  <I18nProvider>
    <AdminThemeProvider>
      <App />
    </AdminThemeProvider>
  </I18nProvider>
))

interface WujieUnmountWindow extends Window {
  __POWERED_BY_WUJIE__?: boolean
  __WUJIE_UNMOUNT?: () => void
}

const runtimeWindow = window as WujieUnmountWindow
if (runtimeWindow.__POWERED_BY_WUJIE__) {
  runtimeWindow.__WUJIE_UNMOUNT = () => {
    handle.unmount()
    workspaceOAuth.logout()
  }
}
