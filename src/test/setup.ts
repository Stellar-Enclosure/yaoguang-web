import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'
import { resetTianquanSessionForTest } from '@stellar-enclosure/stellar-enclosure-web-shared'
import { afterEach } from 'vitest'
import { resetYaoguangI18nForTest } from '../i18n/tianshuI18n'

configure({ asyncUtilTimeout: 10000 })

afterEach(() => {
  resetTianquanSessionForTest()
  resetYaoguangI18nForTest()
})

// antd 的 Menu/Grid 等组件依赖 ResizeObserver，jsdom 未提供。
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
}

if (typeof URL.createObjectURL === 'undefined') {
  URL.createObjectURL = () => 'blob:mock-asset-url'
}

if (typeof URL.revokeObjectURL === 'undefined') {
  URL.revokeObjectURL = () => {}
}
